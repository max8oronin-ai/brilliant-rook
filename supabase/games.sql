-- Gra ze znajomym. Wklej w Supabase: SQL Editor → New query → Run (po setup.sql).
-- Tabela jest zamknięta dla graczy: wszystko idzie przez funkcje poniżej, które pilnują kolejki i zegarów.
-- Zasady szachów sprawdza gra u obu graczy (partie są towarzyskie, bez rankingu).
create table if not exists public.games (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  host uuid not null references auth.users (id) on delete cascade,
  guest uuid references auth.users (id) on delete cascade,
  host_name text not null,
  guest_name text,
  tc text not null,
  variant text not null,
  pos int,
  color text not null,              -- kolor zapraszającego: w | b | random (po starcie już w albo b)
  moves text[] not null default '{}', -- 'skąd.dokąd.promocja'
  clock_w int not null,
  clock_b int not null,
  last_ts timestamptz not null default now(),
  seen_host timestamptz not null default now(),
  seen_guest timestamptz not null default now(),
  draw_offer text,
  bare text not null default '',    -- kto ma samego króla: w, b, wb
  result text,                      -- w | b | draw | aborted | board (koniec na planszy, zwycięzca nieznany — stara wersja gry)
  reason text,
  ver int not null default 1,
  created timestamptz not null default now()
);
create index if not exists games_host on public.games (host);
create index if not exists games_guest on public.games (guest);
alter table public.games enable row level security;
revoke all on public.games from public, anon, authenticated;

-- Porządek nazwy gracza.
create or replace function public.game_name(p text) returns text
language sql immutable set search_path = '' as $$
  select coalesce(nullif(left(btrim(regexp_replace(coalesce(p, ''), '[[:cntrl:]]', '', 'g')), 20), ''), 'Player');
$$;

-- Koniec czasu, brak pierwszego ruchu, przeciwnik wyszedł. Wiersz musi być już zablokowany (for update).
create or replace function public.game_tick(g public.games, me uuid) returns public.games
language plpgsql security definer set search_path = '' as $$
declare
  t timestamptz := clock_timestamp();
  n int := cardinality(g.moves);
  turn text := case when n % 2 = 0 then 'w' else 'b' end;
  other text := case when n % 2 = 0 then 'b' else 'w' end;
  mine text := case when g.host = me then g.color when g.color = 'w' then 'b' else 'w' end;
  spent numeric := extract(epoch from t - g.last_ts) * 1000;
  opp_seen timestamptz := case when g.host = me then g.seen_guest else g.seen_host end;
begin
  if g.guest is null or g.result is not null then return g; end if;
  if n < 2 then
    if spent > 180000 then g.result := 'aborted'; g.reason := 'nomove'; end if;
  elsif spent >= (case turn when 'w' then g.clock_w else g.clock_b end) then
    if turn = 'w' then g.clock_w := 0; else g.clock_b := 0; end if;
    if position(other in g.bare) > 0 then g.result := 'draw'; g.reason := 'timebare';
    else g.result := other; g.reason := 'time'; end if;
  elsif t - opp_seen > interval '90 seconds' then
    g.result := mine; g.reason := 'left';
  end if;
  if g.result is not null then
    g.ver := g.ver + 1;
    update public.games set result = g.result, reason = g.reason, clock_w = g.clock_w, clock_b = g.clock_b, ver = g.ver where id = g.id;
  end if;
  return g;
end $$;

-- To, co widzi gracz.
create or replace function public.game_out(g public.games, me uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  t timestamptz := clock_timestamp();
  n int := cardinality(g.moves);
  spent int := case when g.guest is not null and g.result is null and n >= 2 then greatest(0, extract(epoch from t - g.last_ts) * 1000)::int else 0 end;
begin
  return jsonb_build_object(
    'id', g.id, 'code', g.code, 'ver', g.ver, 'started', g.guest is not null,
    'mine', case when g.host = me then g.color when g.color = 'w' then 'b' when g.color = 'b' then 'w' else 'random' end,
    'color', g.color, 'me', case when g.host = me then g.host_name else g.guest_name end,
    'opp', case when g.host = me then g.guest_name else g.host_name end,
    'tc', g.tc, 'variant', g.variant, 'pos', g.pos, 'moves', to_jsonb(g.moves),
    'clock_w', g.clock_w - case when n % 2 = 0 then spent else 0 end,
    'clock_b', g.clock_b - case when n % 2 = 1 then spent else 0 end,
    'draw', g.draw_offer, 'result', g.result, 'reason', g.reason,
    'away', g.guest is not null and t - (case when g.host = me then g.seen_guest else g.seen_host end) > interval '20 seconds');
end $$;

-- Trwająca partia gracza (najpierw rozlicza zegary).
create or replace function public.game_active(me uuid) returns public.games
language plpgsql security definer set search_path = '' as $$
declare g public.games;
begin
  for g in select * from public.games where (host = me or guest = me) and guest is not null and result is null for update loop
    g := public.game_tick(g, me);
    if g.result is null then return g; end if;
  end loop;
  return null;
end $$;

create or replace function public.game_create(p_name text, p_tc text, p_variant text, p_pos int, p_color text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  g public.games;
  ms int;
  c text;
begin
  if me is null then return jsonb_build_object('error', 'auth'); end if;
  if p_tc is null or p_tc not in ('1+0', '3+2', '5+0', '10+0') or p_variant is null or p_variant not in ('standard', 'chess960', 'koth', 'threecheck')
    or p_color is null or p_color not in ('w', 'b', 'random')
    or (p_variant = 'chess960' and (p_pos is null or p_pos not between 0 and 959)) then
    return jsonb_build_object('error', 'bad');
  end if;
  perform pg_advisory_xact_lock(hashtextextended(me::text, 0));
  g := public.game_active(me);
  if g.id is not null then return jsonb_build_object('error', 'busy'); end if;
  -- Skończone partie zostają (ranking znajomych), resztę sprzątamy.
  delete from public.games where (host = me and guest is null)
    or (created < now() - interval '2 days' and (result is null or result not in ('w', 'b', 'draw')))
    or created < now() - interval '2 years';
  ms := split_part(p_tc, '+', 1)::int * 60000;
  loop
    select string_agg(substr('ABCDEFGHJKLMNPQRSTUVWXYZ23456789', 1 + floor(random() * 32)::int, 1), '') into c from generate_series(1, 5);
    insert into public.games (code, host, host_name, tc, variant, pos, color, clock_w, clock_b)
      values (c, me, public.game_name(p_name), p_tc, p_variant, case when p_variant = 'chess960' then p_pos end, p_color, ms, ms)
      on conflict (code) do nothing returning * into g;
    exit when g.id is not null;
  end loop;
  return public.game_out(g, me);
end $$;

create or replace function public.game_info(p_code text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare g public.games;
begin
  select * into g from public.games where code = upper(p_code) and guest is null and created > now() - interval '30 minutes';
  if g.id is null then return jsonb_build_object('error', 'gone'); end if;
  return jsonb_build_object('host', g.host_name, 'tc', g.tc, 'variant', g.variant, 'color', g.color);
end $$;

create or replace function public.game_join(p_code text, p_name text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  g public.games;
  a public.games;
begin
  if me is null then return jsonb_build_object('error', 'auth'); end if;
  perform pg_advisory_xact_lock(hashtextextended(me::text, 0));
  a := public.game_active(me);
  if a.id is not null then
    if a.code = upper(p_code) then return public.game_out(a, me); end if; -- drugie kliknięcie
    return jsonb_build_object('error', 'busy');
  end if;
  select * into g from public.games where code = upper(p_code) and guest is null and created > now() - interval '30 minutes' for update;
  if g.id is null then return jsonb_build_object('error', 'gone'); end if;
  if g.host = me then return jsonb_build_object('error', 'own'); end if;
  delete from public.games where host = me and guest is null;
  update public.games set guest = me, guest_name = public.game_name(p_name),
    color = case when g.color = 'random' then (case when random() < 0.5 then 'w' else 'b' end) else g.color end,
    last_ts = clock_timestamp(), seen_host = clock_timestamp(), seen_guest = clock_timestamp(), ver = ver + 1
    where id = g.id returning * into g;
  return public.game_out(g, me);
end $$;

-- Stan partii. Bez p_id: trwająca partia albo czekające zaproszenie. Gdy nic się nie zmieniło — krótka odpowiedź.
create or replace function public.game_state(p_id uuid default null, p_ver int default 0) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  g public.games;
  o jsonb;
begin
  if me is null then return jsonb_build_object('error', 'auth'); end if;
  if p_id is null then
    select * into g from public.games where (host = me or guest = me) and result is null
      and (guest is not null or created > now() - interval '30 minutes') order by (guest is not null) desc, created desc limit 1 for update;
  else
    select * into g from public.games where id = p_id and (host = me or guest = me) for update;
  end if;
  if g.id is null then return jsonb_build_object('error', 'gone'); end if;
  if g.host = me and g.seen_host < clock_timestamp() - interval '5 seconds' then
    update public.games set seen_host = clock_timestamp() where id = g.id;
  elsif g.guest = me and g.seen_guest < clock_timestamp() - interval '5 seconds' then
    update public.games set seen_guest = clock_timestamp() where id = g.id;
  end if;
  g := public.game_tick(g, me);
  o := public.game_out(g, me);
  if g.ver = p_ver then return jsonb_build_object('same', true, 'id', g.id, 'ver', g.ver, 'away', o -> 'away'); end if;
  return o;
end $$;

-- Ruch. p_ply = ile ruchów było przed nim (powtórzone wysłanie nic nie psuje).
-- p_over: partia skończyła się tym ruchem; p_win: wygrał ruszający (false = remis).
create or replace function public.game_move(p_id uuid, p_ply int, p_move text, p_over boolean, p_bare text, p_win boolean) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  g public.games;
  n int;
  mine text;
  spent int;
  add_ms int;
begin
  select * into g from public.games where id = p_id and (host = me or guest = me) and guest is not null for update;
  if g.id is null then return jsonb_build_object('error', 'gone'); end if;
  g := public.game_tick(g, me);
  n := cardinality(g.moves);
  mine := case when g.host = me then g.color when g.color = 'w' then 'b' else 'w' end;
  if g.result is not null or p_ply is distinct from n or mine <> (case when n % 2 = 0 then 'w' else 'b' end) or n >= 1000
    or p_move is null or p_move !~ '^[0-9]{1,2}\.[0-9]{1,2}\.[QRBN]?$' then
    return public.game_out(g, me);
  end if;
  -- Zegar rusza, gdy obaj zrobili pierwszy ruch.
  if n >= 2 then
    spent := greatest(0, extract(epoch from clock_timestamp() - g.last_ts) * 1000)::int;
    add_ms := split_part(g.tc, '+', 2)::int * 1000;
    if mine = 'w' then g.clock_w := greatest(1, g.clock_w - spent) + add_ms; else g.clock_b := greatest(1, g.clock_b - spent) + add_ms; end if;
  end if;
  update public.games set moves = moves || p_move, clock_w = g.clock_w, clock_b = g.clock_b, last_ts = clock_timestamp(), draw_offer = null,
    bare = case when p_bare in ('w', 'b', 'wb') then p_bare else '' end,
    result = case when p_over then (case when p_win is null then 'board' when p_win then mine else 'draw' end) end, ver = ver + 1,
    seen_host = case when host = me then clock_timestamp() else seen_host end,
    seen_guest = case when guest = me then clock_timestamp() else seen_guest end
    where id = g.id returning * into g;
  return public.game_out(g, me);
end $$;

-- Dla starszej wersji gry, która nie podaje zwycięzcy.
create or replace function public.game_move(p_id uuid, p_ply int, p_move text, p_over boolean, p_bare text) returns jsonb
language sql security definer set search_path = '' as $$
  select public.game_move(p_id, p_ply, p_move, p_over, p_bare, null);
$$;

-- Ranking znajomych: Ty i każdy, z kim grałeś. Punkty (wygrana 1, remis ½) ze wszystkich ich partii ze znajomymi,
-- do tego Twój bilans z każdym z nich. Nazwa z ostatniej partii.
create or replace function public.friends_ranking() returns jsonb
language sql stable security definer set search_path = '' as $$
  with done as (
    select host, guest, host_name, guest_name, created,
      case when result = 'draw' then 0.5 when result = color then 1 else 0 end as host_pts
    from public.games where guest is not null and result in ('w', 'b', 'draw')
  ), seats as (
    select host as uid, guest as opp, host_name as name, host_pts as pts, created from done
    union all
    select guest, host, guest_name, 1 - host_pts, created from done
  ), people as (
    select auth.uid() as uid
    union
    select opp from seats where uid = auth.uid()
  )
  select coalesce(jsonb_agg(row order by (row ->> 'pts')::numeric desc, (row ->> 'games')::int desc), '[]'::jsonb) from (
    select jsonb_build_object(
      'me', p.uid = auth.uid(),
      'name', (array_agg(s.name order by s.created desc))[1],
      'pts', coalesce(sum(s.pts), 0), 'games', count(s.uid),
      'w', count(*) filter (where s.pts = 1), 'd', count(*) filter (where s.pts = 0.5), 'l', count(*) filter (where s.pts = 0),
      -- Twój bilans z tą osobą: wygrane, remisy, przegrane
      'vs', case when p.uid <> auth.uid() then jsonb_build_array(
        count(*) filter (where s.opp = auth.uid() and s.pts = 0), count(*) filter (where s.opp = auth.uid() and s.pts = 0.5),
        count(*) filter (where s.opp = auth.uid() and s.pts = 1)) end) as row
    from people p left join seats s on s.uid = p.uid
    where p.uid is not null
    group by p.uid
  ) t;
$$;

-- resign | draw (propozycja albo zgoda) | decline | cancel (zaproszenie)
create or replace function public.game_act(p_id uuid, p_act text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  g public.games;
  mine text;
  other text;
begin
  select * into g from public.games where id = p_id and (host = me or guest = me) for update;
  if g.id is null then return jsonb_build_object('error', 'gone'); end if;
  if g.guest is null then
    if p_act = 'cancel' then delete from public.games where id = g.id; return jsonb_build_object('error', 'gone'); end if;
    return public.game_out(g, me);
  end if;
  g := public.game_tick(g, me);
  if g.result is not null then return public.game_out(g, me); end if;
  mine := case when g.host = me then g.color when g.color = 'w' then 'b' else 'w' end;
  other := case mine when 'w' then 'b' else 'w' end;
  if p_act = 'resign' then
    if cardinality(g.moves) < 2 then g.result := 'aborted'; g.reason := 'aborted'; else g.result := other; g.reason := 'resign'; end if;
  elsif p_act = 'draw' then
    if g.draw_offer = other then g.result := 'draw'; g.reason := 'agreed'; else g.draw_offer := mine; end if;
  elsif p_act = 'decline' and g.draw_offer = other then
    g.draw_offer := null;
  else
    return public.game_out(g, me);
  end if;
  update public.games set result = g.result, reason = g.reason, draw_offer = g.draw_offer, ver = ver + 1 where id = g.id returning * into g;
  return public.game_out(g, me);
end $$;

-- Funkcje pomocnicze tylko dla bazy, reszta tylko dla zalogowanych.
revoke all on function public.game_name(text), public.game_tick(public.games, uuid), public.game_out(public.games, uuid), public.game_active(uuid) from public, anon, authenticated;
revoke all on function public.game_create(text, text, text, int, text), public.game_info(text), public.game_join(text, text), public.game_state(uuid, int),
  public.game_move(uuid, int, text, boolean, text), public.game_move(uuid, int, text, boolean, text, boolean), public.game_act(uuid, text), public.friends_ranking() from public, anon;
grant execute on function public.game_create(text, text, text, int, text), public.game_info(text), public.game_join(text, text), public.game_state(uuid, int),
  public.game_move(uuid, int, text, boolean, text), public.game_move(uuid, int, text, boolean, text, boolean), public.game_act(uuid, text), public.friends_ranking() to authenticated;
