// Eksport partii do animowanego GIF-a (tylko web/desktop/APK — wszędzie tam działa <canvas>).
// Plansza i bierki rysowane są na canvasie z tych samych kształtów co w grze (pieceDrawList),
// a klatki kodowane własnym, małym koderem GIF (LZW, wspólna paleta 256 kolorów).
import { Platform } from 'react-native';
import * as C from './chess';
import { pieceDrawList } from './Pieces';
import { tr } from './i18n';

export const gifSupported = () => Platform.OS === 'web' && typeof document !== 'undefined';

/* ------------------------------ rysowanie ------------------------------ */

const FILES = 'abcdefgh';

function drawPiece(ctx, type, color, x, y, s) {
  const { colors, items } = pieceDrawList(type, color);
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s / 100, s / 100);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  // cień pod bierką
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath();
  ctx.ellipse(50, 92, 27, 3.5, 0, 0, Math.PI * 2);
  ctx.fill();
  const grad = ctx.createLinearGradient(0, 0, 60, 100);
  grad.addColorStop(0, colors.top);
  grad.addColorStop(1, colors.bottom);
  // Połysk (jak w SVG): światło z lewej, cień z prawej.
  const sheen = ctx.createLinearGradient(25, 0, 75, 0);
  sheen.addColorStop(0, 'rgba(255,255,255,0.08)');
  sheen.addColorStop(0.24, color === 'w' ? 'rgba(255,255,255,0.55)' : 'rgba(255,255,255,0.32)');
  sheen.addColorStop(0.5, 'rgba(255,255,255,0)');
  sheen.addColorStop(1, color === 'w' ? 'rgba(0,0,0,0.22)' : 'rgba(0,0,0,0.35)');
  for (const { kind, props: p } of items) {
    let path;
    if (kind === 'path') path = new Path2D(p.d);
    else {
      path = new Path2D();
      const rx = kind === 'circle' ? +p.r : +p.rx;
      const ry = kind === 'circle' ? +p.r : +p.ry;
      path.ellipse(+p.cx, +p.cy, rx, ry, 0, 0, Math.PI * 2);
    }
    const fill = p.fill === 'GRAD' ? grad : p.fill === 'SHEEN' ? sheen : p.fill;
    if (fill && fill !== 'none') { ctx.fillStyle = fill; ctx.fill(path); }
    if (p.stroke && p.stroke !== 'none') {
      ctx.strokeStyle = p.stroke;
      ctx.lineWidth = +p.strokeWidth || 1;
      ctx.stroke(path);
    }
  }
  ctx.restore();
}

function drawFrame(ctx, size, state, last, theme, flip, banner) {
  const sq = size / 8;
  for (let i = 0; i < 64; i++) {
    const r = Math.floor(i / 8), c = i % 8;
    const vr = flip ? 7 - r : r, vc = flip ? 7 - c : c;
    const x = vc * sq, y = vr * sq;
    ctx.fillStyle = (r + c) % 2 ? theme.dark : theme.light;
    ctx.fillRect(x, y, sq, sq);
    if (last && (i === last.from || i === last.to)) {
      ctx.fillStyle = theme.last || 'rgba(255,214,90,0.45)';
      ctx.fillRect(x, y, sq, sq);
    }
  }
  // szach: czerwona poświata pod królem
  if (C.inCheck(state)) {
    const k = C.kingSq(state.board, state.turn);
    if (k >= 0) {
      const r = Math.floor(k / 8), c = k % 8;
      const cx = ((flip ? 7 - c : c) + 0.5) * sq, cy = ((flip ? 7 - r : r) + 0.5) * sq;
      const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, sq * 0.6);
      g.addColorStop(0, 'rgba(255,40,40,0.95)');
      g.addColorStop(1, 'rgba(255,40,40,0)');
      ctx.fillStyle = g;
      ctx.fillRect(cx - sq / 2, cy - sq / 2, sq, sq);
    }
  }
  // współrzędne
  ctx.font = `bold ${Math.round(sq * 0.2)}px sans-serif`;
  for (let k = 0; k < 8; k++) {
    const fileIdx = flip ? 7 - k : k;
    const rankIdx = flip ? k : 7 - k; // wiersz k od góry → numer linii
    ctx.fillStyle = (7 + k) % 2 ? theme.light : theme.dark;
    ctx.fillText(FILES[fileIdx], k * sq + sq - sq * 0.18, size - sq * 0.06);
    ctx.fillStyle = k % 2 ? theme.light : theme.dark;
    ctx.fillText(String(rankIdx + 1), sq * 0.05, k * sq + sq * 0.22);
  }
  for (let i = 0; i < 64; i++) {
    const p = state.board[i];
    if (!p) continue;
    const r = Math.floor(i / 8), c = i % 8;
    drawPiece(ctx, p.t, p.c, (flip ? 7 - c : c) * sq, (flip ? 7 - r : r) * sq, sq);
  }
  if (banner) {
    const h = sq * 0.95;
    ctx.fillStyle = 'rgba(15,10,25,0.78)';
    ctx.fillRect(0, size / 2 - h / 2, size, h);
    ctx.fillStyle = '#ffd34d';
    ctx.font = `900 ${Math.round(sq * 0.5)}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(banner, size / 2, size / 2 + 1);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
  }
}

/* ------------------------------ koder GIF ------------------------------ */

// Paleta: najczęstsze kolory (4 bity na kanał) z kilku klatek + zapamiętane najbliższe dopasowania.
function buildPalette(samples) {
  const hist = new Map();
  for (const data of samples) {
    for (let i = 0; i < data.length; i += 4) {
      const key = ((data[i] >> 4) << 8) | ((data[i + 1] >> 4) << 4) | (data[i + 2] >> 4);
      hist.set(key, (hist.get(key) || 0) + 1);
    }
  }
  const top = [...hist.entries()].sort((a, b) => b[1] - a[1]).slice(0, 256).map(([k]) => [
    ((k >> 8) & 15) * 17, ((k >> 4) & 15) * 17, (k & 15) * 17,
  ]);
  while (top.length < 256) top.push([0, 0, 0]);
  return top;
}

function makeIndexer(pal) {
  const cache = new Map();
  return (r, g, b) => {
    const key = ((r >> 3) << 10) | ((g >> 3) << 5) | (b >> 3);
    let v = cache.get(key);
    if (v !== undefined) return v;
    let best = 0, bd = Infinity;
    for (let i = 0; i < pal.length; i++) {
      const p = pal[i];
      const d = (p[0] - r) ** 2 * 3 + (p[1] - g) ** 2 * 4 + (p[2] - b) ** 2 * 2;
      if (d < bd) { bd = d; best = i; }
    }
    cache.set(key, best);
    return best;
  };
}

class Bytes {
  constructor() { this.a = []; }
  byte(b) { this.a.push(b & 255); }
  word(w) { this.byte(w); this.byte(w >> 8); }
  str(s) { for (const ch of s) this.byte(ch.charCodeAt(0)); }
}

function lzw(out, pixels, minCode = 8) {
  out.byte(minCode);
  const clear = 1 << minCode, eoi = clear + 1;
  let codeSize = minCode + 1, next = eoi + 1;
  let dict = new Map();
  let buf = 0, bits = 0;
  const block = [];
  const flushBlock = () => { if (block.length) { out.byte(block.length); for (const b of block) out.byte(b); block.length = 0; } };
  const emit = (code) => {
    buf |= code << bits;
    bits += codeSize;
    while (bits >= 8) { block.push(buf & 255); buf >>= 8; bits -= 8; if (block.length === 255) flushBlock(); }
  };
  emit(clear);
  let prefix = pixels[0];
  for (let i = 1; i < pixels.length; i++) {
    const k = pixels[i];
    const key = prefix * 4096 + k;
    const hit = dict.get(key);
    if (hit !== undefined) { prefix = hit; continue; }
    emit(prefix);
    if (next < 4096) {
      dict.set(key, next++);
      if (next > 1 << codeSize && codeSize < 12) codeSize++;
    } else {
      emit(clear);
      dict = new Map();
      codeSize = minCode + 1;
      next = eoi + 1;
    }
    prefix = k;
  }
  emit(prefix);
  emit(eoi);
  if (bits > 0) block.push(buf & 255);
  flushBlock();
  out.byte(0);
}

function encodeGif(w, h, frames, pal) {
  const out = new Bytes();
  out.str('GIF89a');
  out.word(w); out.word(h);
  out.byte(0xf7); out.byte(0); out.byte(0); // globalna paleta 256 kolorów
  for (const [r, g, b] of pal) { out.byte(r); out.byte(g); out.byte(b); }
  out.byte(0x21); out.byte(0xff); out.byte(11); out.str('NETSCAPE2.0'); out.byte(3); out.byte(1); out.word(0); out.byte(0); // zapętlenie
  for (const f of frames) {
    out.byte(0x21); out.byte(0xf9); out.byte(4); out.byte(0x04); out.word(f.delay); out.byte(0); out.byte(0);
    out.byte(0x2c); out.word(f.x); out.word(f.y); out.word(f.w); out.word(f.h); out.byte(0);
    lzw(out, f.pixels);
  }
  out.byte(0x3b);
  return new Uint8Array(out.a);
}

/* ------------------------------ partia → GIF ------------------------------ */

// moves: ruchy partii; start: { variant, pos, odds }; color: strona na dole; result: { result, reason }.
export async function makeGameGif({ moves, start, theme, color = 'w', result, size = 320 }) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  const flip = color === 'b';
  let s = C.startState(start);
  const states = [{ s, last: null }];
  for (const m of moves) { s = C.applyMove(s, m); states.push({ s, last: m }); }
  const mate = result && /mat/i.test(result.reason || '');
  const banner = result ? (mate ? tr('SZACH-MAT!') : result.result) : null;

  const images = [];
  states.forEach((st, i) => {
    drawFrame(ctx, size, st.s, st.last, theme, flip, null);
    images.push(ctx.getImageData(0, 0, size, size).data);
    if (i === states.length - 1 && banner) {
      drawFrame(ctx, size, st.s, st.last, theme, flip, banner);
      images.push(ctx.getImageData(0, 0, size, size).data);
    }
  });
  const pal = buildPalette([images[0], images[Math.floor(images.length / 2)], images[images.length - 1]]);
  const idx = makeIndexer(pal);

  const frames = [];
  let prev = null;
  for (let n = 0; n < images.length; n++) {
    await new Promise((r) => setTimeout(r, 0)); // nie blokujemy interfejsu
    const data = images[n];
    const full = new Uint8Array(size * size);
    for (let p = 0, q = 0; p < full.length; p++, q += 4) full[p] = idx(data[q], data[q + 1], data[q + 2]);
    // Tylko zmieniony prostokąt (mniejszy plik).
    let x0 = 0, y0 = 0, x1 = size - 1, y1 = size - 1;
    if (prev) {
      x0 = size; y0 = size; x1 = -1; y1 = -1;
      for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
        const p = y * size + x;
        if (full[p] !== prev[p]) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
      }
      if (x1 < 0) { x0 = y0 = x1 = y1 = 0; }
    }
    const w = x1 - x0 + 1, h = y1 - y0 + 1;
    const pixels = new Uint8Array(w * h);
    for (let y = 0; y < h; y++) pixels.set(full.subarray((y0 + y) * size + x0, (y0 + y) * size + x0 + w), y * w);
    const isLast = n === images.length - 1;
    const isFinalPos = n === states.length - 1;
    frames.push({ x: x0, y: y0, w, h, pixels, delay: n === 0 ? 120 : isLast ? 400 : isFinalPos && banner ? 150 : 70 });
    prev = full;
  }
  return new Blob([encodeGif(size, size, frames, pal)], { type: 'image/gif' });
}

// Zapis/udostępnienie pliku. Zwraca opis dla użytkownika.
export async function saveGif(blob, name = 'brilliant-rook.gif') {
  const file = typeof File !== 'undefined' ? new File([blob], name, { type: 'image/gif' }) : null;
  const native = typeof window !== 'undefined' && window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform();
  if (native) {
    // Aplikacja na telefon: zapis w pamięci podręcznej i systemowe „Udostępnij” (np. WhatsApp, Galeria).
    const { Filesystem, Directory } = await import('@capacitor/filesystem');
    const { Share } = await import('@capacitor/share');
    const b64 = await new Promise((res) => { const r = new FileReader(); r.onload = () => res(String(r.result).split(',')[1]); r.readAsDataURL(blob); });
    const w = await Filesystem.writeFile({ path: name, data: b64, directory: Directory.Cache });
    await Share.share({ title: 'Partia z Brilliant Rook', files: [w.uri] });
    return tr('Wybierz, gdzie zapisać lub wysłać GIF-a.');
  }
  if (file && navigator.canShare && navigator.canShare({ files: [file] }) && /Android|iPhone|iPad/i.test(navigator.userAgent)) {
    await navigator.share({ files: [file], title: 'Partia z Brilliant Rook' });
    return 'Udostępniono!';
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
  return 'GIF zapisany w folderze Pobrane.';
}
