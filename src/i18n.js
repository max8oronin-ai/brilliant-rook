// Języki interfejsu: polski (źródłowy), angielski, rosyjski.
// Teksty w kodzie są po polsku; tłumaczymy je dopiero przy wyświetlaniu (komponent TText),
// więc logika gry (np. porównania „Szach-mat”) działa bez zmian.
// Słownik: src/i18n/*.js — klucz to polski tekst, wartość [angielski, rosyjski].
// {0}, {1}… w kluczu to wstawki (liczby, nazwy, inne teksty — te też są tłumaczone).
// Kwestie postaci (po angielsku, z nagraniami) nie są tłumaczone.
import DICT from './i18n/index';

export const LANGS = [
  { id: 'pl', name: 'Polski', flag: '🇵🇱' },
  { id: 'en', name: 'English', flag: '🇬🇧' },
  { id: 'ru', name: 'Русский', flag: '🇷🇺' },
];

let lang = 'en'; // język startowy
const cache = new Map();
export const getLang = () => lang;
export function setLang(l) {
  const next = LANGS.some((x) => x.id === l) ? l : 'en';
  if (next !== lang) { lang = next; cache.clear(); }
}

const norm = (s) => s.replace(/\s+/g, ' ').trim();
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Słownik dokładny + wzorce z wstawkami (najdłuższy stały tekst najpierw).
const exact = new Map();
const patterns = [];
for (const [k, v] of Object.entries(DICT)) {
  const key = norm(k);
  if (/\{\d+\}/.test(key)) {
    const order = [];
    const src = key.split(/(\{\d+\})/).map((part) => {
      const m = /^\{(\d+)\}$/.exec(part);
      if (m) { order.push(Number(m[1])); return '([\\s\\S]*?)'; }
      return esc(part);
    }).join('');
    patterns.push({ re: new RegExp('^' + src + '$', 'u'), order, v, fixed: key.replace(/\{\d+\}/g, '').length });
  } else exact.set(key, v);
}
patterns.sort((a, b) => b.fixed - a.fixed);

// Brakujące tłumaczenia (podgląd w konsoli: window.__i18nMissing).
const missing = typeof window !== 'undefined' ? (window.__i18nMissing = window.__i18nMissing || new Set()) : new Set();

function lookup(core, idx) {
  const hit = exact.get(core);
  if (hit) return hit[idx];
  for (const p of patterns) {
    const m = p.re.exec(core);
    if (!m) continue;
    const vals = [];
    p.order.forEach((n, i) => { vals[n] = translate(m[i + 1], idx); });
    return p.v[idx].replace(/\{(\d+)\}/g, (_, n) => (vals[n] != null ? vals[n] : ''));
  }
  return null;
}

function translate(s, idx) {
  const lead = s.match(/^\s*/)[0];
  const trail = s.match(/\s*$/)[0];
  const core = norm(s);
  if (!/\p{L}{2,}/u.test(core)) return s;
  let out = lookup(core, idx);
  if (out == null) {
    // Ikonka/znaczki na początku lub końcu („♟️ Klasyczne”, „Grafit ✓”) — tłumaczymy sam tekst.
    const m = /^((?:[^\p{L}\p{N}„(]|\d️?⃣)*)([\s\S]*?)([^\p{L}\p{N}.!?…”)]*)$/u.exec(core);
    if (m && (m[1] || m[3]) && m[2]) {
      const inner = lookup(m[2], idx);
      if (inner != null) out = m[1] + inner + m[3];
    }
  }
  if (out == null) { if (missing.size < 2000) missing.add(core); return s; }
  return lead + out + trail;
}

// Tłumaczenie tekstu na bieżący język (polski = bez zmian).
export function tr(s) {
  if (lang === 'pl' || typeof s !== 'string' || !s) return s;
  const key = s;
  if (cache.has(key)) return cache.get(key);
  const out = translate(s, lang === 'en' ? 0 : 1);
  if (cache.size > 8000) cache.clear();
  cache.set(key, out);
  return out;
}

// Tłumaczenie dzieci komponentu <Text>: sam tekst, albo tekst z wstawkami {liczba} — wtedy w całości.
export function trChildren(children) {
  if (lang === 'pl') return children;
  if (typeof children === 'string') return tr(children);
  if (!Array.isArray(children)) return children;
  const prim = children.every((c) => c == null || typeof c === 'boolean' || typeof c === 'string' || typeof c === 'number');
  if (prim) {
    const joined = children.filter((c) => c != null && typeof c !== 'boolean').join('');
    const whole = tr(joined);
    if (whole !== joined) return whole;
  }
  return children.map((c) => (typeof c === 'string' ? tr(c) : c));
}
