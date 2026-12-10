// Generuje ikonę aplikacji i ekran startowy (PNG) z własnej wieży gry Brilliant Rook.
// Użycie: node scripts/make-icons.mjs  →  assets/icon.png, assets/adaptive-icon.png, assets/splash.png, assets/favicon.png
// Prosty rasteryzator: ścieżki SVG (M L C Q Z) → wielokąty → wypełnienie z wygładzaniem (4×4 próbki).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { PNG } = require('pngjs');
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const out = path.join(root, 'assets');
fs.mkdirSync(out, { recursive: true });

// --- ścieżki wieży (te same co w src/Pieces.js, układ 0..100) ---
const TOWER = 'M35 73 L38 45 L62 45 L65 73 Z';
const CROWN = 'M30 46 L31 19 L39.5 19 L39.5 26 L46 26 L46 19 L54 19 L54 26 L60.5 26 L60.5 19 L69 19 L70 46 Z';
// Znak „!!” (genialny ruch).
const BANG = (x) => [...flatten(`M${x - 3.1} 10 L${x + 3.1} 10 L${x + 1.9} 23 L${x - 1.9} 23 Z`), ...circle(x, 27.6, 2.6)];
const BASE1 = 'M24 89 Q23 81 31 80 L69 80 Q77 81 76 89 Z';
const BASE2 = 'M32 80 Q31 74 36 73 L64 73 Q69 74 68 80 Z';

function flatten(d) {
  const t = d.match(/[MLCQZ]|-?[\d.]+/g);
  const polys = [];
  let cur = null, x = 0, y = 0, i = 0;
  const num = () => parseFloat(t[i++]);
  while (i < t.length) {
    const c = t[i++];
    if (c === 'M') { x = num(); y = num(); cur = [[x, y]]; polys.push(cur); }
    else if (c === 'L') { x = num(); y = num(); cur.push([x, y]); }
    else if (c === 'C') {
      const [x1, y1, x2, y2, x3, y3] = [num(), num(), num(), num(), num(), num()];
      for (let k = 1; k <= 16; k++) {
        const s = k / 16, u = 1 - s;
        cur.push([u * u * u * x + 3 * u * u * s * x1 + 3 * u * s * s * x2 + s * s * s * x3, u * u * u * y + 3 * u * u * s * y1 + 3 * u * s * s * y2 + s * s * s * y3]);
      }
      x = x3; y = y3;
    } else if (c === 'Q') {
      const [x1, y1, x2, y2] = [num(), num(), num(), num()];
      for (let k = 1; k <= 12; k++) {
        const s = k / 12, u = 1 - s;
        cur.push([u * u * x + 2 * u * s * x1 + s * s * x2, u * u * y + 2 * u * s * y1 + s * s * y2]);
      }
      x = x2; y = y2;
    }
  }
  return polys;
}

const circle = (cx, cy, r) => [Array.from({ length: 48 }, (_, k) => [cx + r * Math.cos((k / 48) * 2 * Math.PI), cy + r * Math.sin((k / 48) * 2 * Math.PI)])];
// Gruba linia wzdłuż krzywej (kamień/akcent na skoczku).
function strokePoly(pts, w) {
  const L = [], R = [];
  pts.forEach((p, k) => {
    const a = pts[Math.max(0, k - 1)], b = pts[Math.min(pts.length - 1, k + 1)];
    const dx = b[0] - a[0], dy = b[1] - a[1], n = Math.hypot(dx, dy) || 1;
    L.push([p[0] - (dy / n) * w / 2, p[1] + (dx / n) * w / 2]);
    R.push([p[0] + (dy / n) * w / 2, p[1] - (dx / n) * w / 2]);
  });
  return [[...L, ...R.reverse()]];
}

// Pokrycie piksela (0..1) wielokątem — skanowanie po 4 podwierszach, rozdzielczość pozioma ×4.
function coverage(polys, W, H, tf) {
  const cov = new Float32Array(W * H);
  const SS = 4;
  const edges = [];
  for (const poly of polys) {
    const P = poly.map(tf);
    for (let k = 0; k < P.length; k++) {
      const a = P[k], b = P[(k + 1) % P.length];
      if (a[1] !== b[1]) edges.push(a[1] < b[1] ? [a[0], a[1], b[0], b[1], 1] : [b[0], b[1], a[0], a[1], -1]);
    }
  }
  for (let py = 0; py < H; py++) {
    for (let s = 0; s < SS; s++) {
      const y = py + (s + 0.5) / SS;
      const xs = [];
      for (const [x0, y0, x1, y1, w] of edges) if (y >= y0 && y < y1) xs.push([x0 + ((y - y0) / (y1 - y0)) * (x1 - x0), w]);
      xs.sort((p, q) => p[0] - q[0]);
      let wind = 0;
      for (let k = 0; k < xs.length - 1; k++) {
        wind += xs[k][1];
        if (!wind) continue;
        const xa = Math.max(0, xs[k][0]), xb = Math.min(W, xs[k + 1][0]);
        for (let px = Math.floor(xa); px < Math.ceil(xb); px++) {
          const c = Math.min(px + 1, xb) - Math.max(px, xa);
          if (c > 0) cov[py * W + px] += c / SS;
        }
      }
    }
  }
  return cov;
}

function canvas(W, H) {
  const px = new Float32Array(W * H * 4); // rgba 0..1, przedmnożone przez alfa
  return {
    W, H, px,
    fill(polys, color, tf, alpha = 1) {
      const cov = coverage(polys, W, H, tf);
      for (let i = 0; i < W * H; i++) {
        const a = Math.min(1, cov[i]) * alpha;
        if (!a) continue;
        const [r, g, b] = typeof color === 'function' ? color(i % W, Math.floor(i / W)) : color;
        px[i * 4] = r * a + px[i * 4] * (1 - a);
        px[i * 4 + 1] = g * a + px[i * 4 + 1] * (1 - a);
        px[i * 4 + 2] = b * a + px[i * 4 + 2] * (1 - a);
        px[i * 4 + 3] = a + px[i * 4 + 3] * (1 - a);
      }
    },
    save(file) {
      const png = new PNG({ width: W, height: H });
      for (let i = 0; i < W * H; i++) {
        const a = px[i * 4 + 3];
        png.data[i * 4 + 3] = Math.round(a * 255);
        for (let c = 0; c < 3; c++) png.data[i * 4 + c] = a ? Math.round(Math.min(1, px[i * 4 + c] / a) * 255) : 0;
      }
      fs.writeFileSync(path.join(out, file), PNG.sync.write(png));
      console.log('zapisano', file);
    },
  };
}

const hex = (h) => [1, 3, 5].map((k) => parseInt(h.slice(k, k + 2), 16) / 255);
const mix = (a, b, t) => a.map((v, k) => v + (b[k] - v) * t);

// Wieża, środek (cx, cy), skala s (px na jednostkę 0..100).
function drawRook(cv, cx, cy, s) {
  const tf = ([x, y]) => [cx + (x - 50) * s, cy + (y - 52) * s];
  const parts = [TOWER, CROWN, BASE2, BASE1].map(flatten);
  cv.fill(circle(50, 50, 42), hex('#1fc7b6'), tf, 0.16);
  cv.fill(circle(50, 50, 32), hex('#1fc7b6'), tf, 0.16);
  // Kontur: gruba ciemna linia wokół każdej części, z okrągłymi narożnikami.
  const dark = hex('#141218');
  for (const polys of parts) for (const p of polys) p.forEach((q, k) => {
    cv.fill(strokePoly([q, p[(k + 1) % p.length]], 4.4), dark, tf);
    cv.fill(circle(q[0], q[1], 2.2), dark, tf);
  });
  const top = hex('#fffdf7'), bot = hex('#e2d6c0');
  const grad = (x, y) => mix(top, bot, Math.max(0, Math.min(1, ((y - (cy - 45 * s)) / (90 * s)))));
  for (const polys of parts) cv.fill(polys, grad, tf);
  cv.fill(strokePoly([[34, 37], [66, 37]], 2.4), dark, tf);
  cv.fill(strokePoly([[38, 46.5], [62, 46.5]], 2), dark, tf, 0.6);
  cv.fill(strokePoly([[33, 84.5], [67, 84.5]], 2), hex('#c9a23a'), tf);
  // Odznaka „!!”.
  cv.fill(circle(74, 19, 17), dark, tf);
  cv.fill(circle(74, 19, 14.8), hex('#1fc7b6'), tf);
  cv.fill(BANG(69.2), [1, 1, 1], tf);
  cv.fill(BANG(78.8), [1, 1, 1], tf);
}

function background(cv, rounded) {
  const { W, H } = cv;
  const r = rounded ? W * 0.22 : 0;
  const rect = [[]];
  const corner = (cx, cy, a0) => { for (let k = 0; k <= 10; k++) { const a = a0 + (k / 10) * (Math.PI / 2); rect[0].push([cx + r * Math.cos(a), cy + r * Math.sin(a)]); } };
  if (r) { corner(W - r, r, -Math.PI / 2); corner(W - r, H - r, 0); corner(r, H - r, Math.PI / 2); corner(r, r, Math.PI); }
  else rect[0].push([0, 0], [W, 0], [W, H], [0, H]);
  const a = hex('#2b2140'), b = hex('#0f1115');
  cv.fill(rect, (x, y) => mix(a, b, y / H), (p) => p);
  // Delikatna szachownica w tle.
  const sq = W / 8;
  const cells = [];
  for (let i = 0; i < 64; i++) if (((i >> 3) + (i & 7)) % 2) {
    const x = (i & 7) * sq, y = (i >> 3) * sq;
    cells.push([[x, y], [x + sq, y], [x + sq, y + sq], [x, y + sq]]);
  }
  const clip = r ? 0.05 : 0.05;
  cv.fill(cells, [1, 1, 1], (p) => p, clip);
}

// 1) icon.png — 1024, zaokrąglony kwadrat (iOS/web/Android stara ikona)
let cv = canvas(1024, 1024);
background(cv, false);
drawRook(cv, 512, 520, 8.2);
cv.save('icon.png');

// 2) adaptive-icon.png — pierwszy plan Androida (przezroczyste tło, wieża w bezpiecznej strefie 66%)
cv = canvas(1024, 1024);
drawRook(cv, 512, 520, 5.6);
cv.save('adaptive-icon.png');

// 3) splash.png — wieża na przezroczystym tle (kolor tła ustawia app.json)
cv = canvas(1024, 1024);
drawRook(cv, 512, 512, 6);
cv.save('splash.png');

// 4) favicon.png — 64 px
cv = canvas(64, 64);
background(cv, true);
drawRook(cv, 32, 33, 0.52);
cv.save('favicon.png');
