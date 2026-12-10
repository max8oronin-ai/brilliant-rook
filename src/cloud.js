// Konto gracza: logowanie kodem z e-maila i zapis postępów w chmurze (Supabase przez zwykłe fetch).
import AsyncStorage from '@react-native-async-storage/async-storage';
import { CLOUD_URL, CLOUD_KEY } from './cloudConfig';

export const ENABLED = !!(CLOUD_URL && CLOUD_KEY);
const SESSION = 'roszada.cloudSession'; // { access, refresh, expires, id, email }
const BASE = 'roszada.cloudBase'; // { id, data } — stan po ostatniej synchronizacji
const PENDING = 'roszada.pendingMail'; // kod wysłany, gracz poszedł po niego do poczty
const LOCAL_ONLY = new Set([SESSION, BASE, PENDING, 'roszada.token']);

let session = null;
export const account = () => session;

class CloudError extends Error {
  constructor(message, status) { super(message); this.status = status; }
}

async function call(path, { method = 'GET', body, token, headers } = {}) {
  let r;
  try {
    r = await fetch(CLOUD_URL.replace(/\/+$/, '') + path, {
      method,
      headers: { apikey: CLOUD_KEY, 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}), ...headers },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new CloudError('Brak połączenia z internetem. Spróbuj ponownie.', 0);
  }
  const text = await r.text();
  let j = null;
  try { j = text ? JSON.parse(text) : null; } catch {}
  if (!r.ok) throw new CloudError(r.status === 429 ? 'Za dużo prób. Odczekaj chwilę i spróbuj ponownie.' : 'Coś poszło nie tak. Spróbuj ponownie.', r.status);
  return j;
}

async function keep(j) {
  session = { access: j.access_token, refresh: j.refresh_token, expires: Date.now() + (j.expires_in || 3600) * 1000, id: j.user.id, email: j.user.email };
  await AsyncStorage.setItem(SESSION, JSON.stringify(session));
}

export async function sendCode(email) {
  await call('/auth/v1/otp', { method: 'POST', body: { email, create_user: true } });
  await AsyncStorage.setItem(PENDING, JSON.stringify({ email, at: Date.now() }));
}
// Telefon potrafi przeładować stronę, gdy gracz zagląda do poczty — wtedy wracamy do wpisywania kodu.
export async function pendingMail() {
  try { const p = JSON.parse((await AsyncStorage.getItem(PENDING)) || 'null'); return p && Date.now() - p.at < 50 * 60000 ? p.email : null; } catch { return null; }
}
export const clearPending = () => AsyncStorage.removeItem(PENDING);

export async function verifyCode(email, code) {
  try {
    await keep(await call('/auth/v1/verify', { method: 'POST', body: { type: 'email', email, token: code } }));
    await clearPending();
  } catch (e) {
    if (e.status >= 400 && e.status < 500 && e.status !== 429) throw new Error('Kod jest zły albo wygasł.');
    throw e;
  }
}

// Zapisana sesja z poprzedniej wizyty (bez pytania serwera, żeby dało się grać także bez internetu).
export async function restore() {
  try { session = JSON.parse((await AsyncStorage.getItem(SESSION)) || 'null'); } catch { session = null; }
  return session;
}

let refreshing = null;
async function token() {
  if (!session) throw new CloudError('Zaloguj się ponownie.', 401);
  if (session.expires - Date.now() > 60000) return session.access;
  refreshing ||= (async () => {
    // Inna karta mogła już odświeżyć sesję — wtedy bierzemy nowszą.
    const stored = JSON.parse((await AsyncStorage.getItem(SESSION)) || 'null');
    if (stored && stored.id === session.id && stored.expires - Date.now() > 60000) { session = stored; return; }
    await keep(await call('/auth/v1/token?grant_type=refresh_token', { method: 'POST', body: { refresh_token: session.refresh } }));
  })().finally(() => { refreshing = null; });
  try {
    await refreshing;
  } catch (e) {
    if (e.status >= 400 && e.status < 500 && e.status !== 429) { await AsyncStorage.removeItem(SESSION); session = null; throw new CloudError('Zaloguj się ponownie.', 401); }
    throw e;
  }
  return session.access;
}

// Funkcje bazy (gra ze znajomym).
export const rpc = async (name, body) => call('/rest/v1/rpc/' + name, { method: 'POST', token: await token(), body });

/* ------------------------------- zapis postępów ------------------------------- */
async function readLocal() {
  const keys = (await AsyncStorage.getAllKeys()).filter((k) => k.startsWith('roszada.') && !LOCAL_ONLY.has(k)).sort();
  const out = {};
  for (const k of keys) { const v = await AsyncStorage.getItem(k); if (v != null) out[k] = v; }
  return out;
}
const same = (a, b) => { const ka = Object.keys(a); return ka.length === Object.keys(b).length && ka.every((k) => a[k] === b[k]); };
const getBase = async () => { try { return JSON.parse((await AsyncStorage.getItem(BASE)) || 'null'); } catch { return null; } };
async function clearLocal() {
  for (const k of Object.keys(await readLocal())) await AsyncStorage.removeItem(k);
  await AsyncStorage.removeItem(BASE);
}

// Łączenie klucz po kluczu: wygrywa strona, która się zmieniła od ostatniej synchronizacji.
// Zmieniły się obie (dwa urządzenia) → bogatszy zapis, żeby nie zgubić postępów.
export function merge(base, local, remote) {
  const out = {};
  for (const k of new Set([...Object.keys(local), ...Object.keys(remote)])) {
    const b = base[k], l = local[k], r = remote[k];
    const v = l === r ? l : l === b ? r : r === b ? l : (l || '').length > (r || '').length ? l : r;
    if (v != null) out[k] = v;
  }
  return out;
}

let running = null;
// full = sprawdź też, czy coś zmieniło się na innym urządzeniu (przy starcie gry).
export function sync(full = false) {
  if (running) return running.then(() => (full ? sync(true) : undefined));
  running = doSync(full).finally(() => { running = null; });
  return running;
}
async function doSync(full) {
  if (!ENABLED || !session) return;
  const id = session.id;
  let base = await getBase();
  if (base && base.id !== id) { await clearLocal(); base = null; } // zapis innego gracza z tej przeglądarki
  const known = base ? base.data : {};
  if (!full && base && same(await readLocal(), known)) return;
  const t = await token();
  const rows = await call('/rest/v1/saves?select=data', { token: t });
  const remote = (rows && rows[0] && rows[0].data) || {};
  const local = await readLocal();
  const merged = merge(known, local, remote);
  if (!same(merged, remote)) {
    await call('/rest/v1/saves?on_conflict=user_id', {
      method: 'POST', token: t, headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
      body: { user_id: id, data: merged, updated_at: new Date().toISOString() },
    });
  }
  // Nie nadpisuj tego, co gracz zmienił w trakcie wysyłania.
  const now = await readLocal();
  for (const k of new Set([...Object.keys(local), ...Object.keys(merged)])) {
    if (now[k] !== local[k] || merged[k] === local[k]) continue;
    if (merged[k] == null) await AsyncStorage.removeItem(k);
    else await AsyncStorage.setItem(k, merged[k]);
  }
  await AsyncStorage.setItem(BASE, JSON.stringify({ id, data: merged }));
}

// Nazwa gracza: zwykły wpis w zapisie gry, więc sama trafia na konto.
const NICK = 'roszada.nick';
export const NICK_MAX = 20;
export const cleanNick = (t) => t.replace(/[\u0000-\u001f\u007f\u200b-\u200f\u2028-\u202e\u2060-\u2069]/g, '').replace(/\s+/g, ' ').trim().slice(0, NICK_MAX).trim();
export const loadNick = async () => (await AsyncStorage.getItem(NICK)) || '';
export const saveNick = (n) => AsyncStorage.setItem(NICK, n);

// Wylogowanie: najpierw zapis w chmurze, potem czyszczenie tej przeglądarki.
export async function signOut() {
  await sync();
  await sync();
  const t = session && session.access;
  await clearLocal();
  await AsyncStorage.removeItem(SESSION);
  session = null;
  if (t) call('/auth/v1/logout?scope=local', { method: 'POST', token: t }).catch(() => {});
}

export async function deleteAccount() {
  await call('/rest/v1/rpc/delete_account', { method: 'POST', token: await token(), body: {} });
  await clearLocal();
  await AsyncStorage.removeItem(SESSION);
  session = null;
}
