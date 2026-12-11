// Gra ze znajomym przez Supabase (supabase/games.sql), bez własnego serwera.
// Udaje gniazdo starego serwera (on / off / emit), więc ekrany Friend i OnlineGame działają bez zmian.
// Stan partii trzyma baza. Przez Realtime leci tylko sygnał „coś się zmieniło”, a na wypadek
// jego braku gra i tak co chwilę pyta bazę.
import { CLOUD_URL, CLOUD_KEY } from './cloudConfig';
import { rpc, loadNick } from './cloud';
import * as C from './chess';

const ERRORS = {
  busy: 'Któryś z graczy ma już trwającą partię',
  gone: 'Nie ma takiego zaproszenia (albo już wygasło)',
  own: 'To Twoje zaproszenie — wyślij link znajomemu',
  auth: 'Zaloguj się ponownie.',
  bad: 'Coś poszło nie tak. Spróbuj ponownie.',
};
const EMOTES = ['👏', '😮', '😂', '🤔', '🔥', '😭', 'GG'];
const CATS = { '1+0': 'bullet', '3+2': 'blitz', '5+0': 'blitz', '10+0': 'rapid' };
const INVITE_MS = 31 * 60000;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const side = (col) => (col === 'w' ? 'Białe' : 'Czarne');

// Odtworzenie partii z zapisanych ruchów: notacja, pozycja i koniec na planszy (mat, pat, remis).
export function replay(o, prev) {
  let r = prev && prev.id === o.id && prev.n <= o.moves.length && !prev.bad ? prev : null;
  if (!r) {
    const state = C.initialState(o.variant, o.pos);
    r = { id: o.id, n: 0, state, keys: [C.positionKey(state)], moves: [], status: null, bad: false };
  }
  r = { ...r, keys: [...r.keys], moves: [...r.moves] };
  while (r.n < o.moves.length) {
    const [from, to, promo] = o.moves[r.n].split('.');
    const m = r.status ? null : C.legalMoves(r.state, +from).find((x) => x.to === +to && (x.promo || '') === promo);
    if (!m) { r.bad = true; break; }
    r.moves.push({ from: m.from, to: m.to, promo: m.promo || null, san: C.toSAN(r.state, m) });
    r.state = C.applyMove(r.state, m);
    const key = C.positionKey(r.state);
    r.keys.push(key);
    r.status = C.gameStatus(r.state, r.keys.filter((k) => k === key).length);
    r.n++;
  }
  return r;
}

function resultOf(o, r) {
  if (r.bad) return { result: 'aborted', reason: 'Przeciwnik wykonał niedozwolony ruch' };
  if (r.status) return r.status;
  if (!o.result) return null;
  if (o.result === 'aborted' || o.result === 'board') return { result: 'aborted', reason: o.reason === 'nomove' ? 'Partia anulowana — brak pierwszego ruchu' : 'Partia anulowana' };
  const result = { w: '1-0', b: '0-1', draw: '½-½' }[o.result];
  const loser = C.opp(o.result);
  const reason = { time: 'Koniec czasu', timebare: 'Koniec czasu, brak materiału do mata', agreed: 'Remis za zgodą', resign: side(loser) + ' poddały się', left: side(loser) + ' opuściły partię' }[o.reason];
  return { result, reason: reason || '' };
}

const bareSides = (board) => ['w', 'b'].filter((c) => !board.some((p) => p && p.c === c && p.t !== 'K')).join('');

let current = null;
export const getFriend = () => current;

export function startFriend() {
  stopFriend();
  current = makeSocket();
  return current;
}
export function stopFriend() {
  if (current) current.disconnect();
  current = null;
}

function makeSocket() {
  const subs = {};
  let cur = null; // ostatnia odpowiedź bazy
  let rep = null; // odtworzona partia
  let at = 0; // kiedy przyszła (do zegarów)
  let alive = true;
  let timer = null;
  let polling = false;
  let again = false;
  let since = 0;
  let emoteAt = { me: 0, opp: 0 };

  const fire = (ev, data) => [...(subs[ev] || [])].forEach((f) => f(data));
  const over = () => !!cur && cur.started && !!resultOf(cur, rep);

  // Partia w takim kształcie, jaki wysyłał stary serwer.
  function view(extra) {
    const n = rep.moves.length;
    const turn = n % 2 ? 'b' : 'w';
    const result = resultOf(cur, rep);
    const running = !result && n >= 2;
    const clocks = { w: cur.clock_w, b: cur.clock_b };
    if (running) clocks[turn] -= Date.now() - at;
    const players = { [cur.mine]: { id: 'me', username: cur.me }, [C.opp(cur.mine)]: { id: 'opp', username: cur.opp } };
    return {
      id: cur.id, tc: { label: cur.tc, cat: CATS[cur.tc] }, white: players.w, black: players.b, moves: rep.moves, clocks, turn, running,
      drawOffer: cur.draw, away: { [cur.mine]: false, [C.opp(cur.mine)]: !result && cur.away }, result, variant: cur.variant, pos: cur.pos, casual: true, ...extra,
    };
  }

  function apply(o, extra) {
    if (!alive || !o || o.error) return;
    if (o.same) {
      if (cur && cur.id === o.id && cur.started && cur.away !== o.away) { cur = { ...cur, away: o.away }; fire('game:state', view()); }
      return;
    }
    if (cur && cur.id === o.id && o.ver < cur.ver) return; // spóźniona odpowiedź
    const fresh = !cur || cur.id !== o.id || cur.ver !== o.ver;
    if (!cur || cur.id !== o.id) { rep = null; since = Date.now(); }
    cur = o; at = Date.now(); rep = replay(o, rep);
    listen(o.id);
    // Koniec, o którym baza nie wie (oszukany ruch): zamykamy partię, żeby nie blokowała następnej.
    if (o.started && !o.result && over()) rpc('game_act', { p_id: o.id, p_act: 'resign' }).catch(() => {});
    if (o.started && (fresh || extra)) fire('game:state', view(extra));
    schedule();
  }

  function forget() {
    const g = cur;
    cur = null; rep = null;
    clearTimeout(timer);
    setTimeout(() => { if (!cur) hangUp(); }, 3000); // ostatni sygnał musi zdążyć wyjść
    return g;
  }

  function schedule() {
    clearTimeout(timer);
    if (!alive || !cur || over() || (!cur.started && Date.now() - since > INVITE_MS)) return;
    timer = setTimeout(poll, joined ? 2500 : 1000);
  }
  async function poll() {
    if (!alive || !cur) return;
    if (polling) { again = true; return; }
    polling = true;
    const id = cur.id;
    try {
      const o = await rpc('game_state', { p_id: id, p_ver: cur.ver });
      if (o.error === 'gone' && cur && cur.id === id && cur.started && !over()) {
        // Przeciwnik usunął konto razem z partią.
        cur = { ...cur, result: 'aborted', reason: 'aborted', ver: cur.ver + 1 };
        fire('game:state', view());
      } else if (cur && cur.id === id) apply(o);
    } catch {}
    polling = false;
    if (again) { again = false; poll(); } else schedule();
  }

  /* ---- sygnał przez Realtime ---- */
  let ws = null, topic = null, joined = false, beat = null, ref = 1;
  const put = (t, event, payload) => { if (ws && ws.readyState === 1) ws.send(JSON.stringify({ topic: t, event, payload, ref: String(++ref), join_ref: '1' })); };
  const ping = (payload = {}) => joined && put(topic, 'broadcast', { type: 'broadcast', event: 'x', payload });
  function hangUp() {
    clearInterval(beat);
    joined = false; topic = null;
    if (ws) { ws.onclose = null; ws.close(); }
    ws = null;
  }
  function listen(id) {
    const t = 'realtime:g-' + id;
    if (topic === t || typeof WebSocket === 'undefined') return;
    hangUp();
    topic = t;
    const w = new WebSocket(CLOUD_URL.replace(/^http/, 'ws').replace(/\/+$/, '') + '/realtime/v1/websocket?vsn=1.0.0&apikey=' + encodeURIComponent(CLOUD_KEY));
    ws = w;
    w.onopen = () => {
      w.send(JSON.stringify({ topic: t, event: 'phx_join', ref: '1', join_ref: '1', payload: { config: { broadcast: { self: false, ack: false }, presence: { key: '' }, postgres_changes: [], private: false } } }));
      beat = setInterval(() => put('phoenix', 'heartbeat', {}), 25000);
    };
    w.onmessage = (e) => {
      let m;
      try { m = JSON.parse(e.data); } catch { return; }
      if (m.topic !== topic) return;
      if (m.event === 'phx_reply' && m.ref === '1') { joined = m.payload.status === 'ok'; if (joined) { ping(); poll(); } }
      if (m.event !== 'broadcast') return;
      const emote = m.payload && m.payload.payload && m.payload.payload.emote;
      if (!emote) poll();
      else if (cur && cur.started && EMOTES.includes(emote) && Date.now() - emoteAt.opp > 1000) {
        emoteAt.opp = Date.now();
        fire('game:emote', { id: cur.id, color: C.opp(cur.mine), emote });
      }
    };
    w.onclose = () => {
      clearInterval(beat);
      joined = false; ws = null; topic = null;
      setTimeout(() => { if (alive && cur && !over() && !ws) listen(cur.id); }, 3000);
    };
  }

  /* ---- akcje ---- */
  // Ruch wysyłamy do skutku: słaby internet nie może go zgubić.
  async function move({ id, from, to, promo }) {
    if (!cur || cur.id !== id || over()) return;
    const ply = rep.moves.length;
    const text = `${from}.${to}.${promo || ''}`;
    const next = replay({ ...cur, moves: [...cur.moves, text] }, rep);
    if (next.bad) { fire('game:state', view({ reset: true })); return; }
    const body = { p_id: id, p_ply: ply, p_move: text, p_over: !!next.status, p_win: next.status ? next.status.result !== '½-½' : null, p_bare: bareSides(next.state.board) };
    while (alive && cur && cur.id === id) {
      try {
        const o = await rpc('game_move', body);
        if (o.error) { poll(); return; }
        ping();
        apply(o, o.moves.length <= ply ? { reset: true } : undefined);
        return;
      } catch (e) {
        if (e.status >= 400 && e.status < 500 && e.status !== 429) { fire('game:state', view({ reset: true })); return; }
        await sleep(1200);
      }
    }
  }
  async function act(p_act) {
    const id = cur && cur.id;
    if (!id) return;
    try { const o = await rpc('game_act', { p_id: id, p_act }); ping(); if (cur && cur.id === id) apply(o); } catch { poll(); }
  }
  async function ask(ack, fn) {
    try { const o = await fn(); ack(o.error ? { error: ERRORS[o.error] || ERRORS.bad } : o); } catch (e) { ack({ error: e.message }); }
  }
  const inviteOf = (o) => ({ code: o.code, tc: o.tc, variant: o.variant, color: o.color });

  const actions = {
    'queue:join': async () => {
      if (cur && cur.started && !over()) { fire('game:state', view()); return; }
      try { apply(await rpc('game_state', {})); } catch (e) { fire('game:error', e.message); return; }
      if (!cur || !cur.started) fire('game:error', 'Nie ma trwającej partii.');
    },
    'invite:create': ({ tc, variant, color }, ack) => ask(ack, async () => {
      const o = await rpc('game_create', { p_name: await loadNick(), p_tc: tc, p_variant: variant, p_pos: variant === 'chess960' ? C.random960() : null, p_color: color });
      if (o.error) return o;
      apply(o);
      return { invite: inviteOf(o) };
    }),
    'invite:cancel': async () => {
      if (!cur || cur.started) return;
      const { id } = forget();
      // Znajomy mógł dołączyć w tej samej chwili — wtedy baza oddaje rozpoczętą partię.
      try { const o = await rpc('game_act', { p_id: id, p_act: 'cancel' }); if (o.started && !cur) apply(o); } catch {}
    },
    'invite:info': ({ code }, ack) => ask(ack, async () => { const o = await rpc('game_info', { p_code: code }); return o.error ? o : { invite: o }; }),
    'invite:join': ({ code }, ack) => ask(ack, async () => {
      const o = await rpc('game_join', { p_code: code, p_name: await loadNick() });
      if (o.error) return o;
      apply(o);
      return { ok: true };
    }),
    'game:move': move,
    'game:resign': () => act('resign'),
    'game:draw': () => act('draw'),
    'game:drawDecline': () => act('decline'),
    'game:emote': ({ emote }) => {
      if (!cur || !cur.started || !EMOTES.includes(emote) || Date.now() - emoteAt.me < 1500) return;
      emoteAt.me = Date.now();
      ping({ emote });
      fire('game:emote', { id: cur.id, color: cur.mine, emote });
    },
  };

  const onShow = () => { if (document.visibilityState === 'visible' && cur && !over()) poll(); };
  if (typeof document !== 'undefined') document.addEventListener('visibilitychange', onShow);

  return {
    on: (ev, f) => { (subs[ev] ||= new Set()).add(f); },
    off: (ev, f) => { if (subs[ev]) subs[ev].delete(f); },
    emit: (ev, data, ack) => { if (actions[ev]) actions[ev](data || {}, ack || (() => {})); },
    // Czekające zaproszenie (także po odświeżeniu strony).
    invite: () => (cur && !cur.started ? inviteOf(cur) : null),
    // Po starcie gry: trwająca partia sama się otworzy; zwraca true, gdy czeka zaproszenie.
    resume: async () => { try { apply(await rpc('game_state', {})); } catch {} return !!cur && !cur.started; },
    disconnect: () => {
      alive = false;
      clearTimeout(timer);
      hangUp();
      if (typeof document !== 'undefined') document.removeEventListener('visibilitychange', onShow);
    },
  };
}
