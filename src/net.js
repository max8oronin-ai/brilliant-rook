// Połączenie z serwerem gry: logowanie, ranking, socket do partii online.
import { Platform } from 'react-native';
import Constants from 'expo-constants';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { io } from 'socket.io-client';
import * as Local from './local';
import { ENABLED } from './cloud';
import { getFriend, startFriend, stopFriend } from './friendNet';

function serverUrl() {
  if (process.env.EXPO_PUBLIC_SERVER_URL) return process.env.EXPO_PUBLIC_SERVER_URL;
  // Wersja web (npm run build:web): strona i serwer gry są pod tym samym adresem.
  if (process.env.EXPO_PUBLIC_SAME_ORIGIN === '1' && Platform.OS === 'web' && typeof window !== 'undefined') return window.location.origin;
  if (Platform.OS === 'web' && typeof window !== 'undefined') return `${window.location.protocol}//${window.location.hostname}:3000`;
  // Na telefonie: ten sam komputer, z którego Expo serwuje aplikację.
  const host = ((Constants.expoConfig && Constants.expoConfig.hostUri) || 'localhost:8081').split(':')[0];
  return `http://${host}:3000`;
}

// Konta, ranking i gra online istnieją tylko, gdy podczas budowania podano adres serwera.
export const ONLINE = !!process.env.EXPO_PUBLIC_SERVER_URL;

// Gra ze znajomym działa też bez serwera: przez konta w chmurze (src/friendNet.js).
export const FRIEND = !ONLINE && ENABLED;
export { startFriend, stopFriend };

export let API = serverUrl();
// Adres serwera wpisany w ustawieniach (np. w zainstalowanej aplikacji na telefonie).
export const setServerUrl = (url) => {
  const u = String(url || '').trim().replace(/\/+$/, '');
  API = u ? (/^https?:\/\//.test(u) ? u : 'http://' + u) : serverUrl();
};
const TOKEN_KEY = 'roszada.token';

let currentToken = null;
export const setToken = (t) => { currentToken = t; };

async function req(path, body, token = currentToken) {
  let r;
  try {
    r = await fetch(API + path, {
      method: body ? 'POST' : 'GET',
      headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new Error('Brak połączenia z serwerem');
  }
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || 'Błąd serwera');
  return j;
}

export const register = (username, password) => req('/api/register', { username, password });
export const login = (username, password) => req('/api/login', { username, password });
export const fetchMe = (token) => req('/api/me', null, token);
export const leaderboard = (cat) => req('/api/leaderboard?cat=' + cat);

// Silnik, zadania i debiuty liczą się w samej grze (src/local.js), gdy się da — wtedy serwer jest
// potrzebny tylko do kont i gry online. Gdyby lokalnie coś nie zadziałało, pytamy serwer.
const viaLocal = (fn, remote) => (...a) => (!ONLINE ? fn(...a) : Local.available ? fn(...a).catch(() => remote(...a)) : remote(...a));

// Silnik (komputer i trener).
// opts: { level } (poziomy 1–8) albo { elo } (konkretny ranking)
export const engineMove = viaLocal(Local.engineMove, (fen, opts) => req('/api/engine/move', { fen, ...opts }).then((r) => r.move));
export const analyze = viaLocal(Local.analyze, (fens, depth) => req('/api/engine/analyze', { fens, depth }).then((r) => r.results));

// Zadania.
export const puzzleNext = viaLocal(Local.puzzleNext, (rating, theme) => req('/api/puzzles/next?rating=' + Math.round(rating) + (theme ? '&theme=' + encodeURIComponent(theme) : '')));
export const puzzleRush = viaLocal(Local.puzzleRush, () => req('/api/puzzles/rush').then((r) => r.puzzles));
export const openingOf = viaLocal(Local.openingOf, (moves) => req('/api/opening', { moves })); // { name, ply }
export const puzzleDaily = viaLocal(Local.puzzleDaily, (date) => req('/api/puzzles/daily?date=' + encodeURIComponent(date)));
export const puzzleResult =(id, solved) => req('/api/puzzles/result', { id, solved });

export const BOT_LEVELS = [
  { level: 1, name: 'Pionek', elo: 400 },
  { level: 2, name: 'Nowicjusz', elo: 700 },
  { level: 3, name: 'Amator', elo: 1000 },
  { level: 4, name: 'Klubowicz', elo: 1300 },
  { level: 5, name: 'Zaawansowany', elo: 1600 },
  { level: 6, name: 'Ekspert', elo: 1900 },
  { level: 7, name: 'Mistrz', elo: 2200 },
  { level: 8, name: 'Arcymistrz', elo: 2800 },
];

export const saveToken = (t) => AsyncStorage.setItem(TOKEN_KEY, t);
export const loadToken = () => AsyncStorage.getItem(TOKEN_KEY);
export const clearToken = () => AsyncStorage.removeItem(TOKEN_KEY);

let socket = null;
export function connect(token) {
  currentToken = token;
  if (socket) socket.disconnect();
  socket = io(API, { auth: { token }, transports: ['websocket'] });
  return socket;
}
export function disconnect() {
  currentToken = null;
  if (socket) socket.disconnect();
  socket = null;
}
export const getSocket = () => (FRIEND ? getFriend() : socket);
