// Głosy postaci.
// 1) Nagrania (assets/voices/, lista w src/voiceClips.js — patrz scripts/make-voices.mjs):
//    kwestia jest rozpoznawana po tekście i odtwarzany jest pasujący plik. Postać, która ma choć
//    jedno nagranie, mówi tylko nagraniami (bez mieszania z syntezatorem).
// 2) Bez nagrań: syntezator mowy przeglądarki (angielski), każda postać z inną wysokością i tempem.
import { Platform } from 'react-native';
import { createAudioPlayer } from 'expo-audio';
import CLIPS from './voiceClips';
import { COACHES, openingLinesFor } from './coaches';

// f = głos kobiecy, n = który z dostępnych głosów danej płci (żeby postacie brzmiały różnie).
const VOICES = {
  puchacz: { pitch: 1, rate: 1.05, n: 0 },
  kosmo: { pitch: 1.1, rate: 1.05, n: 1 },
  borzymir: { pitch: 0.7, rate: 0.9, n: 1 },
  blysk: { pitch: 1.05, rate: 1.25, f: true, n: 0 },
  kasjan: { pitch: 0.8, rate: 0.88, n: 2 },
  jezynka: { pitch: 0.95, rate: 0.92, f: true, n: 1 },
  zgrzyt: { pitch: 1.1, rate: 1.15, n: 3 },
};

let enabled = true;
export const setVoiceEnabled = (on) => {
  enabled = on;
  if (!on) stop();
};

const web = Platform.OS === 'web' && typeof window !== 'undefined' && 'speechSynthesis' in window;

const FEMALE = /female|zira|aria|jenny|hazel|susan|libby|sonia|michelle|\bana\b|emma|ava|samantha|karen|moira|tessa|catherine|linda|heera|natasha|clara/i;
const MALE = /\bmale|david|mark|guy|ryan|daniel|george|james|christopher|eric|roger|steffan|brian|andrew|thomas|william|liam|fred|alex|richard|ravi/i;
function englishVoice({ f, n = 0 }) {
  const en = window.speechSynthesis.getVoices().filter((v) => /^en/i.test(v.lang));
  const same = en.filter((v) => (f ? FEMALE.test(v.name) : MALE.test(v.name) && !FEMALE.test(v.name)));
  return same.length ? same[n % same.length] : en[0] || null;
}

// Usuwa emotki i znaczki, których syntezator nie przeczyta sensownie.
const clean = (text) => String(text)
  .replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}\u{200D}]/gu, '')
  .replace(/[★✓]/g, '')
  .replace(/~(?=\s)/g, ',')
  .replace(/~/g, '')
  .replace(/\s+/g, ' ')
  .trim();

// --- nagrania ---
// Porównanie bez wielkości liter i interpunkcji; {name}/{best} pasują do dowolnego tekstu.
const norm = (t) => clean(t).toLowerCase().replace(/[^\p{L}\p{N}{}\s]/gu, ' ').replace(/\s+/g, ' ').trim();
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const openingKey = (k) => 'opening' + k[0].toUpperCase() + k.slice(1);
const matchers = {};
function matchersFor(coachId) {
  if (matchers[coachId]) return matchers[coachId];
  const coach = COACHES.find((c) => c.id === coachId);
  const groups = { ...(coach ? coach.lines : {}) };
  for (const [k, v] of Object.entries(openingLinesFor(coach))) groups[openingKey(k)] = v;
  const list = [];
  for (const [key, arr] of Object.entries(groups)) {
    arr.forEach((tpl, i) => {
      const parts = norm(tpl).split(/\s*\{\w+\}\s*/);
      list.push({ key, n: i + 1, fixed: parts.join('').length, holes: parts.length - 1, re: new RegExp('^' + parts.map(esc).join('\\s*.*?\\s*') + '$', 'u') });
    });
  }
  // Najbardziej konkretny szablon wygrywa („Check meow” to nie „{name} meow”).
  list.sort((a, b) => b.fixed - a.fixed || a.holes - b.holes);
  return (matchers[coachId] = list);
}

export function findClip(coachId, text) {
  const clips = CLIPS[coachId];
  if (!clips) return null;
  const t = norm(text);
  // Wszystkie równie dokładne dopasowania (ta sama kwestia bywa w dwóch sytuacjach, np. „Exactly.”).
  const hits = [];
  for (const m of matchersFor(coachId)) {
    if (hits.length && (m.fixed !== hits[0].fixed || m.holes !== hits[0].holes)) break;
    if (m.re.test(t)) hits.push(m);
  }
  // Najpierw nagranie dokładnie tej kwestii, inaczej dowolne z tej sytuacji.
  for (const m of hits) if (clips[m.key] && clips[m.key][m.n]) return clips[m.key][m.n];
  for (const m of hits) {
    const all = Object.values(clips[m.key] || {});
    if (all.length) return all[Math.floor(Math.random() * all.length)];
  }
  return null;
}

export const hasClips = (coachId) => !!CLIPS[coachId];
export const clipCount = (coachId) => Object.values(CLIPS[coachId] || {}).reduce((s, g) => s + Object.keys(g).length, 0);
export const lineCount = (coachId) => matchersFor(coachId).length;

let player = null;
function playClip(source) {
  try {
    if (player) { player.pause(); player.remove(); }
    player = createAudioPlayer(source);
    player.play();
  } catch (e) {
    player = null;
  }
}

export function speak(coachId, text) {
  if (!enabled || !text) return;
  if (hasClips(coachId)) {
    stopTts();
    const clip = findClip(coachId, text);
    if (clip) playClip(clip);
    else stopClip();
    return;
  }
  if (!web || isSilent(coachId)) return;
  const t = clean(text);
  if (!t) return;
  stopClip();
  const v = VOICES[coachId] || { pitch: 1, rate: 1 };
  const u = new window.SpeechSynthesisUtterance(t);
  u.lang = 'en-US';
  const ev = englishVoice(v);
  if (ev) u.voice = ev;
  u.pitch = v.pitch;
  u.rate = v.rate;
  window.speechSynthesis.cancel();
  window.speechSynthesis.speak(u);
}

function stopTts() { if (web) window.speechSynthesis.cancel(); }
function stopClip() { if (player) { try { player.pause(); } catch (e) {} } }

export function stop() {
  stopTts();
  stopClip();
}

// Czy postać może mówić na tym urządzeniu (syntezator w przeglądarce albo własne nagrania).
// Postać bez nagrań oznaczona silent nie używa syntezatora (tylko dymki z tekstem).
export const isSilent = (coachId) => !hasClips(coachId) && !!(VOICES[coachId] && VOICES[coachId].silent);
export const canSpeak = (coachId) => !isSilent(coachId) && (web || hasClips(coachId));
export const voiceSupported = web || Object.keys(CLIPS).length > 0;