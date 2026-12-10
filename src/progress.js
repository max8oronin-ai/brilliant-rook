// Postępy gracza zapisywane na urządzeniu: kampania, zadanie dnia (seria), drobne flagi (np. obejrzany pojedynek).
import AsyncStorage from '@react-native-async-storage/async-storage';

const read = async (key, def) => {
  try {
    const v = await AsyncStorage.getItem(key);
    return v ? { ...def, ...JSON.parse(v) } : def;
  } catch {
    return def;
  }
};
const write = (key, v) => AsyncStorage.setItem(key, JSON.stringify(v)).catch(() => {});

/* ------------------------------- KAMPANIA ------------------------------- */
// Drabinka postaci: akt I — rozgrzewka na rosnącym Elo, akt II — każda postać na swoim prawdziwym Elo.
// reward: motyw planszy odblokowany za wygraną w tym etapie.
export const STAGES = [
  { id: 1, act: 1, coach: 'jezynka', elo: 500, title: 'Herbatka u Jeżynki' },
  { id: 2, act: 1, coach: 'kosmo', elo: 800, title: 'Pierwsza pułapka' },
  { id: 3, act: 1, coach: 'puchacz', elo: 1100, title: 'Lekcja w dziupli' },
  { id: 4, act: 1, coach: 'kasjan', elo: 1400, title: 'Kruk na rozgrzewce' },
  { id: 5, act: 1, coach: 'blysk', elo: 1700, title: 'Wyścig z zającem' },
  { id: 6, act: 1, coach: 'borzymir', elo: 2000, title: 'Żubr jeszcze drzemie', reward: 'zloty' },
  { id: 7, act: 2, coach: 'kosmo', elo: 2200, title: 'Inwazja gambitów' },
  { id: 8, act: 2, coach: 'puchacz', elo: 2400, title: 'Egzamin u profesora' },
  { id: 9, act: 2, coach: 'kasjan', elo: 2750, title: 'Wieża kruka' },
  { id: 10, act: 2, coach: 'blysk', elo: 2800, title: 'Szybszy niż zegar' },
  { id: 11, act: 2, coach: 'borzymir', elo: 2850, title: 'Władca puszczy' },
  { id: 12, act: 2, coach: 'jezynka', elo: 3000, title: 'Jeżynka już się nie uśmiecha', reward: 'kosmos' },
];
const CAMP_KEY = 'roszada.campaign';
// { cleared: [id], tries: { id: liczba prób } }
export const loadCampaign = () => read(CAMP_KEY, { cleared: [], tries: {} });
export async function recordStage(id, outcome) {
  const c = await loadCampaign();
  c.tries = { ...c.tries, [id]: (c.tries[id] || 0) + 1 };
  if (outcome === 'win' && !c.cleared.includes(id)) c.cleared = [...c.cleared, id];
  await write(CAMP_KEY, c);
  return c;
}
// Etap jest dostępny, jeśli poprzedni został wygrany.
export const stageOpen = (c, id) => id === 1 || c.cleared.includes(id - 1);
// Motywy planszy z kampanii: id motywu → etap, który go odblokowuje.
export const THEME_UNLOCKS = Object.fromEntries(STAGES.filter((s) => s.reward).map((s) => [s.reward, s.id]));
export const unlockedThemes = (c) => new Set(STAGES.filter((s) => s.reward && c.cleared.includes(s.id)).map((s) => s.reward));

/* ----------------------------- ZADANIE DNIA ----------------------------- */
const DAILY_KEY = 'roszada.daily';
const pad = (n) => String(n).padStart(2, '0');
export const dayStr = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const yesterday = () => { const d = new Date(); d.setDate(d.getDate() - 1); return dayStr(d); };
// { days: { 'RRRR-MM-DD': 'solved' | 'failed' }, streak, best, last }
export async function loadDaily() {
  const d = await read(DAILY_KEY, { days: {}, streak: 0, best: 0, last: null });
  // Seria trwa, jeśli ostatnio rozwiązane było dziś albo wczoraj.
  const alive = d.last === dayStr() || d.last === yesterday();
  return { ...d, streak: alive ? d.streak : 0, today: d.days[dayStr()] || null };
}
export async function recordDaily(date, solved) {
  const d = await read(DAILY_KEY, { days: {}, streak: 0, best: 0, last: null });
  if (d.days[date]) return loadDaily(); // liczy się tylko pierwsza próba danego dnia
  d.days = { ...d.days, [date]: solved ? 'solved' : 'failed' };
  if (solved) {
    d.streak = d.last === yesterday() || d.last === date ? d.streak + (d.last === date ? 0 : 1) : 1;
    d.last = date;
    d.best = Math.max(d.best, d.streak);
  }
  await write(DAILY_KEY, d);
  return loadDaily();
}

/* -------------------------------- FLAGI -------------------------------- */
const FLAGS_KEY = 'roszada.flags';
export const loadFlags = () => read(FLAGS_KEY, {});
export async function setFlag(name, value = true) {
  const f = await loadFlags();
  if (f[name] === value) return;
  await write(FLAGS_KEY, { ...f, [name]: value });
}
