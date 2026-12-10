// Generuje dźwięki gry (pliki WAV) do assets/sounds. Uruchom: node scripts/make-sounds.js
const fs = require('fs');
const path = require('path');

const RATE = 44100;
const out = path.join(__dirname, '..', 'assets', 'sounds');
fs.mkdirSync(out, { recursive: true });

// Deterministyczny szum, żeby pliki zawsze wychodziły takie same.
let seed = 12345;
const rnd = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff) * 2 - 1;

// "Stuknięcie" drewnianej bierki o planszę: opadający ton + krótki szum.
function knock(len, freq, decay, noiseAmt, gain) {
  const n = Math.floor(RATE * len), buf = new Float32Array(n);
  let phase = 0, lp = 0;
  for (let i = 0; i < n; i++) {
    const t = i / RATE;
    const f = freq * (1 + 0.6 * Math.exp(-t * 60));
    phase += (2 * Math.PI * f) / RATE;
    lp += 0.35 * (rnd() - lp);
    const env = Math.exp(-t * decay);
    const noiseEnv = Math.exp(-t * decay * 4);
    buf[i] = gain * (Math.sin(phase) * env + Math.sin(phase * 2.7) * env * 0.25 + lp * noiseAmt * noiseEnv);
  }
  return buf;
}

function tone(len, freq, gain) {
  const n = Math.floor(RATE * len), buf = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const t = i / RATE;
    const env = Math.min(1, t * 200) * Math.exp(-t * 9);
    buf[i] = gain * env * (Math.sin(2 * Math.PI * freq * t) + 0.3 * Math.sin(2 * Math.PI * freq * 2 * t));
  }
  return buf;
}

function mix(parts) {
  // parts: [[buffer, startSeconds], ...]
  const n = Math.max(...parts.map(([b, s]) => b.length + Math.floor(s * RATE)));
  const buf = new Float32Array(n);
  for (const [b, s] of parts) {
    const o = Math.floor(s * RATE);
    for (let i = 0; i < b.length; i++) buf[o + i] += b[i];
  }
  return buf;
}

function writeWav(name, buf) {
  const data = Buffer.alloc(buf.length * 2);
  for (let i = 0; i < buf.length; i++) data.writeInt16LE(Math.round(Math.max(-1, Math.min(1, buf[i])) * 32767), i * 2);
  const h = Buffer.alloc(44);
  h.write('RIFF', 0); h.writeUInt32LE(36 + data.length, 4); h.write('WAVE', 8);
  h.write('fmt ', 12); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22);
  h.writeUInt32LE(RATE, 24); h.writeUInt32LE(RATE * 2, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34);
  h.write('data', 36); h.writeUInt32LE(data.length, 40);
  fs.writeFileSync(path.join(out, name + '.wav'), Buffer.concat([h, data]));
}

writeWav('move', knock(0.12, 420, 45, 0.9, 0.55));
writeWav('capture', mix([[knock(0.16, 300, 32, 1.4, 0.6), 0], [knock(0.1, 520, 55, 0.8, 0.35), 0.035]]));
writeWav('castle', mix([[knock(0.1, 420, 50, 0.9, 0.5), 0], [knock(0.12, 380, 45, 0.9, 0.5), 0.09]]));
writeWav('check', mix([[knock(0.1, 420, 45, 0.9, 0.45), 0], [tone(0.25, 880, 0.18), 0.02], [tone(0.25, 1320, 0.14), 0.1]]));
writeWav('end', mix([[tone(0.5, 523.25, 0.2), 0], [tone(0.5, 659.25, 0.2), 0.12], [tone(0.7, 783.99, 0.2), 0.24]]));
console.log('Dźwięki zapisane w', out);
