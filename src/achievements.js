// Osiągnięcia: liczone z tego, co już jest zapisane na urządzeniu (historia partii, kampania, zadanie dnia…),
// więc nie trzeba ich „zgłaszać” w wielu miejscach. Nowe odblokowania wykrywa checkNewAchievements().
import AsyncStorage from '@react-native-async-storage/async-storage';
import { loadHistory } from './history';
import { COACHES } from './coaches';
import { ONLINE } from './net';
import { loadCampaign, loadDaily, loadFlags, STAGES } from './progress';

const SEEN_KEY = 'roszada.achSeen';
const won = (g) => g.outcome === 'win';
const vs = (g) => g.mode !== 'local'; // wygrana z kimś / czymś, nie sam ze sobą

const ALL = [
  { id: 'first_game', icon: '♟️', name: 'Pierwszy ruch', desc: 'Rozegraj pierwszą partię.', test: (d) => d.games.length >= 1 },
  { id: 'first_win', icon: '🏆', name: 'Pierwsza wygrana', desc: 'Wygraj partię z komputerem, postacią albo człowiekiem.', test: (d) => d.games.some((g) => won(g) && vs(g)) },
  { id: 'mate', icon: '♚', name: 'Szach-mat!', desc: 'Wygraj partię matem.', test: (d) => d.games.some((g) => won(g) && vs(g) && g.reason === 'Szach-mat') },
  { id: 'fast_win', icon: '⚡', name: 'Błyskawica', desc: 'Wygraj w 20 ruchach albo szybciej.', test: (d) => d.games.some((g) => won(g) && vs(g) && g.moves.length <= 40) },
  { id: 'games_25', icon: '📅', name: 'Bywalec', desc: 'Rozegraj 25 partii.', progress: (d) => [d.games.length, 25] },
  { id: 'games_100', icon: '🔥', name: 'Szachowy maniak', desc: 'Rozegraj 100 partii.', progress: (d) => [d.games.length, 100] },
  { id: 'online_win', icon: '🌍', name: 'Lew salonowy', desc: 'Wygraj rankingową partię online.', test: (d) => d.games.some((g) => won(g) && g.mode === 'online') },
  { id: 'friend', icon: '🤝', name: 'Towarzysko', desc: 'Zagraj partię ze znajomym z zaproszenia.', test: (d) => d.games.some((g) => g.mode === 'friend') },
  { id: 'v_960', icon: '🎲', name: 'Chaos kontrolowany', desc: 'Wygraj partię w Chess960.', test: (d) => d.games.some((g) => won(g) && vs(g) && g.variant === 'chess960') },
  { id: 'v_koth', icon: '⛰️', name: 'Król góry', desc: 'Wygraj partię w Królu Wzgórza.', test: (d) => d.games.some((g) => won(g) && vs(g) && g.variant === 'koth') },
  { id: 'v_3check', icon: '3️⃣', name: 'Do trzech razy sztuka', desc: 'Wygraj partię w Trzech szachach.', test: (d) => d.games.some((g) => won(g) && vs(g) && g.variant === 'threecheck') },
  ...COACHES.map((c) => ({
    id: 'beat_' + c.id,
    icon: c.emoji,
    name: `Pokonaj: ${c.name}`,
    desc: `Wygraj z postacią ${c.name} na jej prawdziwym Elo (${c.elo}) — jako bot albo w kampanii.`,
    test: (d) => d.games.some((g) => won(g) && (g.mode === 'coach' || g.mode === 'campaign') && g.coachId === c.id && (g.opponentElo || 0) >= c.elo),
  })),
  { id: 'camp_6', icon: '🏰', name: 'Połowa drogi', desc: 'Przejdź akt I kampanii (6 etapów).', progress: (d) => [d.campaign.cleared.length, 6] },
  { id: 'camp_all', icon: '👑', name: 'Pogromca legend', desc: 'Przejdź całą kampanię.', progress: (d) => [d.campaign.cleared.length, STAGES.length] },
  { id: 'daily_3', icon: '🧩', name: 'Nawyk', desc: 'Rozwiąż zadanie dnia 3 dni z rzędu.', progress: (d) => [d.daily.best, 3] },
  { id: 'daily_7', icon: '🗓️', name: 'Tydzień z szachami', desc: 'Rozwiąż zadanie dnia 7 dni z rzędu.', progress: (d) => [d.daily.best, 7] },
  { id: 'rush_15', icon: '🚀', name: 'Turbo', desc: 'Rozwiąż 15 zadań w jednym Puzzle Rush.', progress: (d) => [d.rushBest, 15] },
  { id: 'openings_5', icon: '📚', name: 'Teoretyk', desc: 'Opanuj 5 linii w treningu debiutów.', progress: (d) => [d.openings, 5] },
  { id: 'famous', icon: '📜', name: 'Historyk', desc: 'Przejdź do końca słynną partię w „Zgadnij ruch”.', test: (d) => !!d.flags.famousDone },
  { id: 'tournament', icon: '🏆', name: 'Mistrz turnieju', desc: 'Wygraj turniej z postaciami.', test: (d) => !!d.flags.tournamentWon },
  { id: 'lessons', icon: '🎓', name: 'Uczeń smoka', desc: 'Ukończ wszystkie lekcje z Redragonem.', test: (d) => !!d.flags.lessonsDone },
  { id: 'duel', icon: '🍿', name: 'Widz', desc: 'Obejrzyj do końca pojedynek dwóch postaci.', test: (d) => !!d.flags.duelWatched },
];
// Bez serwera nie da się zdobyć osiągnięć za grę online.
export const ACHIEVEMENTS = ALL.filter((a) => ONLINE || !['online_win', 'friend'].includes(a.id));

const isDone = (a, d) => (a.test ? a.test(d) : a.progress(d)[0] >= a.progress(d)[1]);

export async function loadAchievementData() {
  const [games, campaign, daily, flags, rush, openings] = await Promise.all([
    loadHistory(),
    loadCampaign(),
    loadDaily(),
    loadFlags(),
    AsyncStorage.getItem('roszada.rushBest'),
    AsyncStorage.getItem('roszada.openingProgress'),
  ]);
  let learned = 0;
  try { learned = Object.values(JSON.parse(openings || '{}')).filter(Boolean).length; } catch {}
  return { games, campaign, daily, flags, rushBest: Number(rush) || 0, openings: learned };
}

// Lista osiągnięć ze stanem: { ...a, done, cur, max }
export async function achievementStatus() {
  const d = await loadAchievementData();
  return ACHIEVEMENTS.map((a) => {
    const [cur, max] = a.progress ? a.progress(d) : [null, null];
    return { ...a, done: isDone(a, d), cur: cur == null ? null : Math.min(cur, max), max };
  });
}

// Zwraca osiągnięcia odblokowane od ostatniego sprawdzenia (i zapamiętuje je jako już pokazane).
export async function checkNewAchievements() {
  const list = await achievementStatus();
  let seen = [];
  try { seen = JSON.parse((await AsyncStorage.getItem(SEEN_KEY)) || '[]'); } catch {}
  const fresh = list.filter((a) => a.done && !seen.includes(a.id));
  if (fresh.length) await AsyncStorage.setItem(SEEN_KEY, JSON.stringify([...seen, ...fresh.map((a) => a.id)]));
  return fresh;
}
