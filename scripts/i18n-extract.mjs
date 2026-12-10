// Wyciąga teksty interfejsu (po polsku) z App.js i src/*.js do tłumaczenia.
// Kwestie postaci (lines, openingLines, OPENING_TRAINER_LINES) są pomijane — zostają po angielsku, jak nagrania.
// Użycie: node scripts/i18n-extract.mjs        → scripts/i18n-keys.json + lista brakujących tłumaczeń
import fs from 'fs';
import path from 'path';
import { parse } from '@babel/parser';
import traverseMod from '@babel/traverse';

const traverse = traverseMod.default || traverseMod;
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/(\w:)/, '$1')), '..');
const files = ['App.js', ...fs.readdirSync(path.join(root, 'src')).filter((f) => f.endsWith('.js')).map((f) => 'src/' + f)]
  .filter((f) => !/voiceClips|i18n-dict|TText|i18n\.js|noZoom/.test(f));

const SKIP_PROPS = new Set(['lines', 'openingLines', 'openings', 'moves', 'fen', 'id', 'key', 'best', 'played', 'bestSan', 'playedSan', 'uci', 'sq', 'color', 'icon', 'emoji', 'pieces', 'texture', 'cat', 'mode', 'kind', 'stars', 'type', 'flag', 'short']);
const SKIP_VARS = new Set(['OPENING_TRAINER_LINES', 'KEY', 'CAST']);
const SKIP_CALLS = /^(require|S\.play|setFlag|feel|console\.\w+|AsyncStorage\.\w+|RegExp|setScreen|speak|Net\.\w+|fetch|setStatus|setMode|setLevel|setBotSide|setBotOdds|onOpen|setVariant)$/;
const SKIP_ATTRS = new Set(['key', 'style', 'color', 'testID', 'name', 'pointerEvents', 'animationType', 'barStyle', 'autoCapitalize', 'keyboardShouldPersistTaps', 'resizeMode', 'mood', 'side', 'set', 'type']);

const norm = (s) => s.replace(/\s+/g, ' ').trim();
const hasWords = (s) => /\p{L}{2,}/u.test(s);
function looksLikeText(s) {
  const t = norm(s);
  if (!hasWords(t)) return false;
  if (/^(#|rgba?\(|https?:|\/|\.\/)/.test(t)) return false;
  if (/^[a-z0-9_\-.:\/#@{}$]+$/.test(t)) return false; // klucze, identyfikatory, nazwy plików
  if (/^[\w\/]+ [wb] /.test(t)) return false; // FEN
  if (/^([a-h][1-8]){2}/.test(t)) return false; // UCI
  if (/^(?:[KQRBNO]?[a-h1-8x=+#\-O]+ ){3,}/.test(t)) return false; // zapis SAN
  if (/^[a-z]+[A-Z]\w*$/.test(t)) return false; // camelCase
  return true;
}

const keys = new Map(); // klucz → Set plików
const JUNK = /px sans-serif|^go |^GIF89a|^NETSCAPE|^en-US|^game:|&theme|^setoption|^position fen|^rotate\(|^translate\(|^url\(|^roszada\.|^[KQRBNP]+$|^RQ$|^BQ$|^GRAD$|^mateIn|^deflection|^Zły FEN$|^(Profesor Puchacz|Kosmo|Borzymir|Błysk|Kasjan|Jeżynka|Zgrzyt)$/; // imiona postaci zostają bez zmian
const add = (k, file) => { k = norm(k); if (JUNK.test(k)) return; if (!looksLikeText(k.replace(/\{\d+\}/g, ''))) return; if (!keys.has(k)) keys.set(k, new Set()); keys.get(k).add(file); };

function skipped(p) {
  for (let q = p.parentPath; q; q = q.parentPath) {
    const n = q.node;
    if (n.type === 'ObjectProperty' && n.key && SKIP_PROPS.has(n.key.name || n.key.value) && q.get('value') && (q.get('value').node === p.node || p.findParent((x) => x === q.get('value')))) return true;
    if (n.type === 'VariableDeclarator' && n.id && SKIP_VARS.has(n.id.name)) return true;
    if (n.type === 'CallExpression') {
      const c = n.callee;
      const name = c.type === 'Identifier' ? c.name : c.type === 'MemberExpression' ? `${c.object.name || (c.object.property && c.object.property.name)}.${c.property.name}` : '';
      if (SKIP_CALLS.test(name) && p.findParent((x) => x.node === n)) return true;
    }
    if (n.type === 'NewExpression' && n.callee.name === 'RegExp') return true;
    if (n.type === 'JSXAttribute' && SKIP_ATTRS.has(n.name.name)) return true;
    if (n.type === 'BinaryExpression' && /^(===|!==|==|!=)$/.test(n.operator)) return true;
    if (n.type === 'SwitchCase') return true;
    if (n.type === 'ImportDeclaration' || n.type === 'ExportAllDeclaration') return true;
    if (n.type === 'MemberExpression' && n.computed && q.get('property').node === p.node) return true;
  }
  return false;
}

// a + 'tekst' + b → „{0}tekst{1}”
function flattenPlus(n, parts) {
  if (n.type === 'BinaryExpression' && n.operator === '+') { flattenPlus(n.left, parts); flattenPlus(n.right, parts); }
  else if (n.type === 'StringLiteral') parts.push({ s: n.value });
  else if (n.type === 'TemplateLiteral') n.quasis.forEach((q, i) => { parts.push({ s: q.value.cooked }); if (i < n.expressions.length) parts.push({ hole: true }); });
  else parts.push({ hole: true });
  return parts;
}
const partsKey = (parts) => { let i = 0; return parts.map((p) => (p.hole ? `{${i++}}` : p.s)).join(''); };

for (const f of files) {
  const code = fs.readFileSync(path.join(root, f), 'utf8');
  const ast = parse(code, { sourceType: 'module', plugins: ['jsx'] });
  traverse(ast, {
    StringLiteral(p) {
      if (p.parent.type === 'ImportDeclaration' || p.parent.type === 'ObjectProperty' && p.parent.key === p.node) return;
      if (!skipped(p)) add(p.node.value, f);
    },
    TemplateLiteral(p) {
      if (skipped(p)) return;
      const parts = [];
      p.node.quasis.forEach((q, i) => { parts.push({ s: q.value.cooked }); if (i < p.node.expressions.length) parts.push({ hole: true }); });
      if (hasWords(parts.filter((x) => !x.hole).map((x) => x.s).join(' '))) add(partsKey(parts), f);
    },
    BinaryExpression(p) {
      if (p.node.operator !== '+' || (p.parent.type === 'BinaryExpression' && p.parent.operator === '+') || skipped(p)) return;
      const parts = flattenPlus(p.node, []);
      if (parts.some((x) => !x.hole && hasWords(x.s)) && parts.some((x) => x.hole)) add(partsKey(parts), f);
    },
    JSXText(p) { if (hasWords(p.node.value)) add(p.node.value, f); },
    JSXElement(p) {
      // Tekst z wstawkami {…} w jednym elemencie → jeden wzorzec (tłumaczony w całości).
      const ch = p.node.children.filter((c) => !(c.type === 'JSXText' && !c.value.trim()));
      if (ch.length < 2 || ch.some((c) => c.type === 'JSXElement' || c.type === 'JSXFragment')) return;
      if (!ch.some((c) => c.type === 'JSXText' && hasWords(c.value))) return;
      const parts = ch.map((c) => (c.type === 'JSXText' ? { s: c.value.replace(/\s*\n\s*/g, ' ') } : c.expression.type === 'StringLiteral' ? { s: c.expression.value } : { hole: true }));
      add(partsKey(parts), f);
    },
  });
}

const list = [...keys.entries()].map(([k, fs_]) => ({ k, files: [...fs_] })).sort((a, b) => a.k.localeCompare(b.k, 'pl'));
fs.writeFileSync(path.join(root, 'scripts/i18n-keys.json'), JSON.stringify(list, null, 1));
let dict = {};
try { dict = (await import('file:///' + path.join(root, 'src/i18n/index.js').replace(/\\/g, '/') + '?t=' + Date.now())).default; } catch (e) { /* brak słownika */ }
const missing = list.filter((x) => !dict[x.k]);
console.log(`Tekstów: ${list.length}, bez tłumaczenia: ${missing.length}`);
if (process.argv.includes('--missing')) for (const m of missing) console.log(JSON.stringify(m.k), '  ←', m.files.join(','));
