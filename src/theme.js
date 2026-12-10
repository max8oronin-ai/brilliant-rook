export const UI = {
  bg: '#0f1115',
  card: '#181b22',
  card2: '#222631',
  border: '#2c3140',
  text: '#f2f4f8',
  muted: '#8b93a7',
  accent: '#7cd67a',
  accentDark: '#1f3a22',
  blue: '#5cc8ff',
  gold: '#f5c451',
  danger: '#ff6b6b',
};

// Motywy planszy. Wszystkie mają ramkę ze współrzędnymi na zewnątrz (outer).
//  pieces  — pasujący zestaw bierek (używany, gdy w ustawieniach bierki = „pasujące do planszy”)
//  texture — delikatny wzór na polach: wood | frost | magic | parchment | storm
//  glow    — kolor poświaty wokół ramki
export const THEMES = [
  { id: 'grafit', deco: 'diamond', decoColor: '#e0b44c', name: 'Grafit', icon: '💎', light: '#dcd8d5', dark: '#2d2d32', last: 'rgba(155, 108, 240, 0.38)', sel: 'rgba(155, 108, 240, 0.55)', frame: '#1b1b1f', coord: '#a7a7b1', sheen: true, pieces: 'grafit' },
  { id: 'klasyczny', deco: 'crown', decoColor: '#e3b24a', name: 'Klasyczny', icon: '👑', light: '#f1d6a6', dark: '#b5733c', last: 'rgba(255, 214, 90, 0.45)', sel: 'rgba(255, 214, 90, 0.65)', frame: '#4e2a12', coord: '#e8c99a', sheen: true, texture: 'wood', pieces: 'klasyczny' },
  { id: 'mrozny', deco: 'snow', decoColor: '#e6f8ff', name: 'Mroźny', icon: '❄️', light: '#e9f4fc', dark: '#7aa3c8', last: 'rgba(110, 215, 255, 0.45)', sel: 'rgba(110, 215, 255, 0.65)', frame: '#132538', coord: '#a9d2f0', glow: '#6fc8ff', sheen: true, texture: 'frost', pieces: 'mrozny' },
  { id: 'magia', deco: 'star', decoColor: '#e9a8ff', name: 'Ciemna Magia', icon: '🔮', light: '#6d4a96', dark: '#2c1b43', last: 'rgba(255, 95, 210, 0.35)', sel: 'rgba(255, 95, 210, 0.5)', frame: '#120a1c', coord: '#c9a4f5', glow: '#9b4dff', texture: 'magic', pieces: 'magia' },
  { id: 'sredniowieczny', deco: 'shield', decoColor: '#c8322a', name: 'Średniowieczny', icon: '🛡️', light: '#efd5a4', dark: '#a8473a', last: 'rgba(255, 200, 80, 0.45)', sel: 'rgba(255, 200, 80, 0.65)', frame: '#3a180e', coord: '#e8c08a', sheen: true, texture: 'parchment', pieces: 'sredniowieczny' },
  { id: 'sztorm', deco: 'bolt', decoColor: '#ffe14d', name: 'Sztormowy', icon: '⚡', light: '#7f9fbd', dark: '#324d6a', last: 'rgba(120, 225, 255, 0.4)', sel: 'rgba(120, 225, 255, 0.6)', frame: '#0b1622', coord: '#9fd0f0', glow: '#3aa8ff', texture: 'storm', pieces: 'sztorm' },
  { id: 'minimal', name: 'Minimalistyczny', icon: '◻️', light: '#ececec', dark: '#a6a6a6', last: 'rgba(100, 160, 255, 0.35)', sel: 'rgba(100, 160, 255, 0.5)', frame: '#1c1c1c', coord: '#bdbdbd', pieces: 'minimal' },
  { id: 'szmaragd', deco: 'leaf', decoColor: '#8fd47a', name: 'Szmaragd', icon: '🌿', light: '#e9eed9', dark: '#6a9a5f', last: 'rgba(255, 221, 70, 0.42)', sel: 'rgba(255, 221, 70, 0.6)', frame: '#1d2a1b', coord: '#b9cfaa', sheen: true, pieces: 'klasyczny' },
  // Nagrody z kampanii (reward: true — w ustawieniach zablokowane, dopóki nie wygrasz etapu).
  { id: 'zloty', deco: 'crown', decoColor: '#ffd24a', name: 'Złota Korona', icon: '🥇', light: '#f8e9b8', dark: '#c99a2e', last: 'rgba(255, 255, 255, 0.35)', sel: 'rgba(255, 255, 255, 0.55)', frame: '#3a2805', coord: '#f3d98a', glow: '#f5c451', sheen: true, texture: 'parchment', pieces: 'klasyczny', reward: true },
  { id: 'kosmos', deco: 'star', decoColor: '#fff3a8', name: 'Kosmos', icon: '🌌', light: '#7d74c9', dark: '#1b1640', last: 'rgba(90, 230, 255, 0.38)', sel: 'rgba(90, 230, 255, 0.55)', frame: '#05030f', coord: '#b7aef5', glow: '#7a5cff', texture: 'magic', pieces: 'magia', reward: true },
].map((t) => ({ ...t, outer: true }));

