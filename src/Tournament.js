// Turniej z postaciami: Ty + 5 postaci, każdy z każdym (5 rund). Twoje partie grasz naprawdę,
// partie między postaciami rozstrzygają się według ich rankingu (z odrobiną losu). Zwycięzca dostaje puchar.
import React, { useEffect, useState } from 'react';
import { View, Pressable } from 'react-native';
import Text from './TText';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { COACHES, coachById, pick } from './coaches';
import { Avatar } from './CoachesScreen';
import { Page, CoachSays, Btn, styles as T } from './TaskKit';
import { setFlag } from './progress';
import { UI } from './theme';

const KEY = 'roszada.tournament';
const CAST = ['puchacz', 'kosmo', 'blysk', 'kasjan', 'borzymir']; // od najsłabszego do najsilniejszego
export const LEVELS = [
  { id: 'easy', name: 'Łatwy', range: [600, 1300] },
  { id: 'mid', name: 'Średni', range: [1100, 1900] },
  { id: 'hard', name: 'Trudny', range: [1600, 2400] },
  { id: 'real', name: 'Mistrzowski', range: null }, // prawdziwe Elo postaci
];

// Kojarzenie „każdy z każdym” dla 6 graczy (metoda karuzeli): 5 rund po 3 partie.
function schedule(ids) {
  const rounds = [];
  const arr = [...ids];
  for (let r = 0; r < arr.length - 1; r++) {
    const pairs = [];
    for (let i = 0; i < arr.length / 2; i++) {
      const a = arr[i], b = arr[arr.length - 1 - i];
      pairs.push(r % 2 ? [b, a] : [a, b]); // [białe, czarne]
    }
    rounds.push(pairs);
    arr.splice(1, 0, arr.pop());
  }
  return rounds;
}

export function newTournament(levelId) {
  const lvl = LEVELS.find((l) => l.id === levelId) || LEVELS[1];
  const elo = {};
  CAST.forEach((id, i) => {
    elo[id] = lvl.range ? Math.round(lvl.range[0] + ((lvl.range[1] - lvl.range[0]) * i) / (CAST.length - 1)) : coachById(id).elo;
  });
  return { level: lvl.id, elo, rounds: schedule(['me', ...CAST]), results: [], round: 0, news: 'Witaj w turnieju! Pierwsza runda czeka.', newsBy: null, finished: false };
}

export const loadTournament = async () => { try { return JSON.parse((await AsyncStorage.getItem(KEY)) || 'null'); } catch { return null; } };
const saveT = (t) => AsyncStorage.setItem(KEY, JSON.stringify(t)).catch(() => {});

// Partia między postaciami: wynik z oczekiwanego wyniku Elo, z szansą na remis.
function simulate(eloW, eloB) {
  const exp = 1 / (1 + 10 ** ((eloB - eloW) / 400));
  const draw = 0.18 + 0.15 * Math.min(1, (eloW + eloB) / 5600);
  const r = Math.random();
  const winW = exp * (1 - draw);
  return r < winW ? '1-0' : r < winW + draw ? '½-½' : '0-1';
}

export function myMatch(t) {
  if (!t || t.finished) return null;
  const pair = t.rounds[t.round].find((p) => p.includes('me'));
  const opp = pair[0] === 'me' ? pair[1] : pair[0];
  return { coach: coachById(opp), elo: t.elo[opp], myColor: pair[0] === 'me' ? 'w' : 'b', round: t.round + 1 };
}

// Wynik Twojej partii (outcome: win | loss | draw) → rozegranie reszty rundy.
export async function recordTournamentGame(outcome) {
  const t = await loadTournament();
  if (!t || t.finished) return;
  const pairs = t.rounds[t.round];
  for (const [w, b] of pairs) {
    let res;
    if (w === 'me') res = outcome === 'win' ? '1-0' : outcome === 'loss' ? '0-1' : '½-½';
    else if (b === 'me') res = outcome === 'win' ? '0-1' : outcome === 'loss' ? '1-0' : '½-½';
    else res = simulate(t.elo[w], t.elo[b]);
    t.results.push({ round: t.round + 1, w, b, res });
  }
  // Komentarz rundy: ktoś, kto wygrał z postacią, albo pokonany przez Ciebie.
  const other = t.results.filter((r) => r.round === t.round + 1 && r.w !== 'me' && r.b !== 'me' && r.res !== '½-½');
  const mine = t.results.find((r) => r.round === t.round + 1 && (r.w === 'me' || r.b === 'me'));
  const myOpp = mine.w === 'me' ? mine.b : mine.w;
  if (outcome === 'win') { t.newsBy = myOpp; t.newsLine = 'lose'; }
  else if (other.length) { const g = other[0]; t.newsBy = g.res === '1-0' ? g.w : g.b; t.newsLine = 'win'; }
  else { t.newsBy = myOpp; t.newsLine = outcome === 'loss' ? 'win' : 'draw'; }
  const nc = coachById(t.newsBy);
  t.newsText = nc ? pick(nc.lines[t.newsLine] || nc.lines.greet) : '';
  t.round++;
  if (t.round >= t.rounds.length) {
    t.finished = true;
    const top = standings(t)[0];
    if (top.id === 'me') setFlag('tournamentWon');
  }
  await saveT(t);
}

export function standings(t) {
  const rows = Object.fromEntries(['me', ...CAST].map((id) => [id, { id, pts: 0, w: 0, d: 0, l: 0 }]));
  for (const r of t.results) {
    const [a, b] = [rows[r.w], rows[r.b]];
    if (r.res === '1-0') { a.pts += 1; a.w++; b.l++; }
    else if (r.res === '0-1') { b.pts += 1; b.w++; a.l++; }
    else { a.pts += 0.5; b.pts += 0.5; a.d++; b.d++; }
  }
  return Object.values(rows).sort((x, y) => y.pts - x.pts || y.w - x.w || (x.id === 'me' ? -1 : 1));
}

const fmt = (p) => (p % 1 ? `${Math.floor(p) || ''}½` : String(p));

export default function Tournament({ onBack, onPlay }) {
  const [t, setT] = useState(undefined);
  const [level, setLevel] = useState('mid');
  useEffect(() => { loadTournament().then(setT); }, []);
  const start = async () => { const nt = newTournament(level); await saveT(nt); setT(nt); };

  if (t === undefined) return <Page title="🏆 Turniej" onBack={onBack}><Text style={T.muted}>Ładuję…</Text></Page>;

  if (!t) {
    return (
      <Page title="🏆 Turniej" onBack={onBack}>
        <Text style={T.hero}>Turniej z postaciami</Text>
        <Text style={T.sub}>Ty i pięć postaci, każdy z każdym — 5 rund. W każdej rundzie grasz jedną partię, a postacie rozgrywają swoje mecze między sobą. Kto zbierze najwięcej punktów, zdobywa puchar.</Text>
        <Text style={[T.cardTitle, { marginTop: 6 }]}>Poziom turnieju</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {LEVELS.map((l) => (
            <Pressable key={l.id} onPress={() => setLevel(l.id)} style={[T.card, { flexGrow: 1, minWidth: 130, alignItems: 'center' }, level === l.id && { borderColor: UI.accent, backgroundColor: UI.accentDark }]}>
              <Text style={T.cardTitle}>{l.name}</Text>
              <Text style={T.muted}>{l.range ? `Elo ${l.range[0]}–${l.range[1]}` : 'prawdziwe Elo'}</Text>
            </Pressable>
          ))}
        </View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, justifyContent: 'center', marginVertical: 6 }}>
          {CAST.map((id) => <Avatar key={id} coach={coachById(id)} size={48} />)}
        </View>
        <Btn primary label="🏁 Zacznij turniej" onPress={start} />
      </Page>
    );
  }

  const table = standings(t);
  const m = myMatch(t);
  const champ = t.finished ? table[0] : null;
  const newsCoach = t.newsBy ? coachById(t.newsBy) : null;
  const lvl = LEVELS.find((l) => l.id === t.level);
  return (
    <Page title={`🏆 Turniej · ${lvl ? lvl.name : ''}`} onBack={onBack}>
      {champ ? (
        <View style={[T.card, { alignItems: 'center', borderColor: UI.gold }]}>
          <Text style={{ fontSize: 56 }}>{champ.id === 'me' ? '🏆' : '🥈'}</Text>
          <Text style={[T.hero, { fontSize: 22, textAlign: 'center' }]}>{champ.id === 'me' ? 'Wygrałeś turniej!' : `Turniej wygrywa: ${coachById(champ.id).name}`}</Text>
          <Text style={T.muted}>Twoje miejsce: {table.findIndex((r) => r.id === 'me') + 1} z 6</Text>
        </View>
      ) : (
        <View style={T.card}>
          <Text style={T.cardTitle}>Runda {m.round} z 5</Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 6 }}>
            <Avatar coach={m.coach} size={52} />
            <View style={{ flex: 1 }}>
              <Text style={T.text}>Twój przeciwnik: <Text style={{ fontWeight: '900' }}>{m.coach.name}</Text> ({m.elo})</Text>
              <Text style={T.muted}>Grasz {m.myColor === 'w' ? 'białymi' : 'czarnymi'}</Text>
            </View>
          </View>
          <Btn primary label="▶ Graj partię" onPress={() => onPlay(m)} style={{ marginTop: 10, flex: 0 }} />
        </View>
      )}

      {newsCoach && t.results.length > 0 && <CoachSays coach={newsCoach} text={t.newsText} />}

      <View style={T.card}>
        <Text style={T.cardTitle}>Tabela</Text>
        {table.map((r, i) => {
          const c = r.id === 'me' ? null : coachById(r.id);
          return (
            <View key={r.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 5, borderTopWidth: i ? 1 : 0, borderTopColor: UI.border }}>
              <Text style={[T.text, { width: 22, fontWeight: '900', color: i === 0 ? UI.gold : UI.text }]}>{i + 1}.</Text>
              {c ? <Avatar coach={c} size={28} /> : <Text style={{ fontSize: 22, width: 28, textAlign: 'center' }}>🙂</Text>}
              <Text style={[T.text, { flex: 1, fontWeight: r.id === 'me' ? '900' : '600' }]}>{c ? `${c.name} (${t.elo[r.id]})` : 'Ty'}</Text>
              <Text style={T.muted}>{r.w}-{r.d}-{r.l}</Text>
              <Text style={[T.text, { width: 34, textAlign: 'right', fontWeight: '900' }]}>{fmt(r.pts) || '0'}</Text>
            </View>
          );
        })}
      </View>

      {t.results.length > 0 && (
        <View style={T.card}>
          <Text style={T.cardTitle}>Wyniki</Text>
          {[...new Set(t.results.map((r) => r.round))].reverse().map((rd) => (
            <View key={rd} style={{ marginTop: 4 }}>
              <Text style={T.muted}>Runda {rd}</Text>
              {t.results.filter((r) => r.round === rd).map((r, i) => (
                <Text key={i} style={T.text}>
                  {r.w === 'me' ? 'Ty' : coachById(r.w).name} — {r.b === 'me' ? 'Ty' : coachById(r.b).name}: <Text style={{ fontWeight: '900' }}>{r.res}</Text>
                </Text>
              ))}
            </View>
          ))}
        </View>
      )}
      <Btn label={t.finished ? '🔁 Nowy turniej' : '🗑 Porzuć turniej'} onPress={() => { saveT(null); AsyncStorage.removeItem(KEY); setT(null); }} />
    </Page>
  );
}
