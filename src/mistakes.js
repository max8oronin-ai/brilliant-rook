// Twoje błędy z analizowanych partii — zapisywane jako zadania „znajdź lepszy ruch”.
// Wpis: { id, fen, best, bestSan, played, playedSan, lost, color, coachId, opponent, date, tries, solved }
import AsyncStorage from '@react-native-async-storage/async-storage';

const KEY = 'roszada.mistakes';
const MAX = 150;

export async function loadMistakes() {
  try { return JSON.parse((await AsyncStorage.getItem(KEY)) || '[]'); } catch { return []; }
}
const save = (list) => AsyncStorage.setItem(KEY, JSON.stringify(list.slice(0, MAX))).catch(() => {});

// Dodaje nowe błędy (bez duplikatów — ta sama pozycja z tej samej partii).
export async function addMistakes(items) {
  if (!items.length) return 0;
  const list = await loadMistakes();
  const have = new Set(list.map((m) => m.id));
  const fresh = items.filter((m) => !have.has(m.id)).map((m) => ({ tries: 0, solved: 0, ...m }));
  if (fresh.length) await save([...fresh, ...list]);
  return fresh.length;
}

// Wynik próby: rozwiązane dwa razy z rzędu = opanowane (znika z listy do powtórki).
export async function recordMistake(id, ok) {
  const list = await loadMistakes();
  const m = list.find((x) => x.id === id);
  if (!m) return;
  m.tries++;
  m.solved = ok ? m.solved + 1 : 0;
  await save(list);
}
export const mastered = (m) => m.solved >= 2;

export async function clearMastered() {
  await save((await loadMistakes()).filter((m) => !mastered(m)));
}
