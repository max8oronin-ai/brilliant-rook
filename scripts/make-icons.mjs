// Generuje ikonę aplikacji i ekran startowy (PNG) z własnego skoczka Roszady.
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

// --- ścieżki skoczka (te same co w src/Pieces.js, układ 0..100) ---
const KNIGHT = 'M31 73 C31 62 37 55 45 48 C41 50 35 52 30 50 C24 48 23 42 27 37 C32 31 37 25 42 21 L40 10 L49 16 C57 13 67 18 72 29 C77 40 74 56 68 65 C66 68 66 70 66 73 Z';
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

// Skoczek w kwadracie size×size, środek (cx, cy), skala s (px na jednostkę 0..100).
function drawKnight(cv, cx, cy, s) {
  const tf = ([x, y]) => [cx + (x - 50) * s, cy + (y - 52) * s];
  const grow = (k) => ([x, y]) => tf([50 + (x - 50) * k, 52 + (y - 52) * k]);
  const body = [...flatten(KNIGHT), ...flatten(BASE2), ...flatten(BASE1)];
  // Poświata pod skoczkiem.
  cv.fill(circle(50, 50, 42), hex('#9b6cf0'), tf, 0.18);
  cv.fill(circle(50, 50, 32), hex('#9b6cf0'), tf, 0.16);
  // Kontur: ciemna, nieco większa sylwetka pod spodem.
  cv.fill(body, hex('#141218'), grow(1.075));
  const top = hex('#fffdf7'), bot = hex('#e2d6c0');
  const grad = (x, y) => mix(top, bot, Math.max(0, Math.min(1, ((y - (cy - 45 * s)) / (90 * s)))));
  cv.fill(flatten(KNIGHT), grad, tf);
  cv.fill(flatten(BASE2), grad, tf);
  cv.fill(flatten(BASE1), grad, tf);
  // Szczegóły: oko, grzywa, złote linie.
  cv.fill(circle(45, 28, 3.4), hex('#141218'), tf);
  const mane = flatten('M58 19 C66 27 68 42 63 57')[0];
  cv.fill(strokePoly(mane, 2.8), hex('#141218'), tf);
  const gemLine = flatten('M46 57 Q55 60 64 56')[0];
  cv.fill(strokePoly(gemLine, 3.6), hex('#e0b44c'), tf);
  cv.fill(strokePoly([[33, 84.5], [67, 84.5]], 2), hex('#c9a23a'), tf);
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
drawKnight(cv, 512, 520, 8.2);
cv.save('icon.png');

// 2) adaptive-icon.png — pierwszy plan Androida (przezroczyste tło, skoczek w bezpiecznej strefie 66%)
cv = canvas(1024, 1024);
drawKnight(cv, 512, 520, 5.6);
cv.save('adaptive-icon.png');

// 3) splash.png — skoczek na przezroczystym tle (kolor tła ustawia app.json)
cv = canvas(1024, 1024);
drawKnight(cv, 512, 512, 6);
cv.save('splash.png');

// 4) favicon.png — 64 px
cv = canvas(64, 64);
background(cv, true);
drawKnight(cv, 32, 33, 0.52);
cv.save('favicon.png');
