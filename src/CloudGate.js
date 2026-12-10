// Bramka logowania: e-mail → kod z wiadomości → gra. Bez ustawionej chmury (cloudConfig.js) przepuszcza od razu.
import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import { View, Image, Pressable, TextInput, ActivityIndicator, StyleSheet, ScrollView } from 'react-native';
import Text from './TText';
import { UI } from './theme';
import { LANGS, setLang, tr } from './i18n';
import { loadSettings, saveSettings } from './prefs';
import * as Cloud from './cloud';

const Ctx = createContext(null);
export const useAccount = () => useContext(Ctx); // { email, nick, rename, signOut, deleteAccount } albo null

export default function CloudGate({ children }) {
  const [phase, setPhase] = useState(Cloud.ENABLED ? 'load' : 'play'); // load | login | name | play
  const [nick, setNick] = useState('');
  const enter = async () => {
    setPhase('load');
    // Bez internetu też można grać: postępy wyślą się później. Wygasła sesja → logowanie.
    await Cloud.sync(true).catch(() => {});
    const n = await Cloud.loadNick();
    setNick(n);
    setPhase(!Cloud.account() ? 'login' : n ? 'play' : 'name');
  };
  const rename = async (n) => { await Cloud.saveNick(n); setNick(n); Cloud.sync().catch(() => {}); };
  useEffect(() => {
    if (Cloud.ENABLED) Cloud.restore().then((s) => (s ? enter() : setPhase('login')));
  }, []);
  useEffect(() => {
    if (!Cloud.ENABLED || phase !== 'play') return;
    const push = () => Cloud.sync().catch(() => { if (!Cloud.account()) setPhase('login'); });
    const id = setInterval(push, 15000);
    const onHide = () => { if (document.visibilityState === 'hidden') push(); };
    const web = typeof document !== 'undefined';
    if (web) document.addEventListener('visibilitychange', onHide);
    return () => { clearInterval(id); if (web) document.removeEventListener('visibilitychange', onHide); };
  }, [phase]);

  if (phase === 'load') return <View style={styles.center}><ActivityIndicator color={UI.accent} size="large" /></View>;
  if (phase === 'login') return <Login onDone={enter} />;
  if (phase === 'name') return <PickName onDone={async (n) => { await rename(n); setPhase('play'); }} />;
  const a = Cloud.account();
  const value = a && {
    email: a.email, nick, rename,
    signOut: async () => { await Cloud.signOut(); setPhase('login'); },
    deleteAccount: async () => { await Cloud.deleteAccount(); setPhase('login'); },
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

const INVITED = typeof window !== 'undefined' && window.location && /[?&]play=[A-Za-z0-9]{5}/.test(window.location.search);
const RESEND = 60; // Supabase pozwala na jeden kod na minutę

function Login({ onDone }) {
  const [lang, setL] = useState('en');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [wait, setWait] = useState(0);
  const alive = useRef(true);
  setLang(lang);
  useEffect(() => { loadSettings().then((s) => setL(s.lang)); Cloud.pendingMail().then((m) => { if (m && alive.current) { setEmail(m); setSent(true); } }); return () => { alive.current = false; }; }, []);
  useEffect(() => {
    if (!wait) return;
    const t = setTimeout(() => setWait(wait - 1), 1000);
    return () => clearTimeout(t);
  }, [wait]);
  const pickLang = async (id) => { setL(id); saveSettings({ ...(await loadSettings()), lang: id }); };

  const mail = email.trim().toLowerCase();
  const run = async (fn) => {
    if (busy) return;
    setBusy(true); setError('');
    try { await fn(); } catch (e) { if (alive.current) setError(e.message); }
    if (alive.current) setBusy(false);
  };
  const send = () => {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(mail)) { setError('Wpisz poprawny adres e-mail.'); return; }
    run(async () => { await Cloud.sendCode(mail); setCode(''); setSent(true); setWait(RESEND); });
  };
  const verify = () => {
    if (code.length < 6) { setError('Wpisz cały kod z wiadomości.'); return; }
    run(async () => { await Cloud.verifyCode(mail, code); await onDone(); });
  };

  return (
    <ScrollView style={{ flex: 1, backgroundColor: UI.bg }} contentContainerStyle={styles.page} keyboardShouldPersistTaps="handled">
      <View style={styles.box}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <Image source={require('../assets/logo.png')} style={{ width: 50, height: 50 }} />
          <Text noTr style={styles.logo}>Brilliant Rook<Text noTr style={{ color: '#ffd34d' }}>!!</Text></Text>
        </View>
        {INVITED && <Text style={styles.invited}>Znajomy zaprasza Cię do partii! Zaloguj się, żeby zagrać.</Text>}
        <Text style={styles.title}>{sent ? 'Wpisz kod' : 'Zaloguj się'}</Text>
        <Text style={styles.muted}>{sent ? 'Kod został wysłany na adres:' : 'Podaj e-mail, a wyślemy Ci kod. Bez hasła. Twoje postępy zapiszą się na koncie.'}</Text>
        {sent && <Text noTr style={styles.mail}>{mail}</Text>}
        {sent ? (
          <TextInput key="code" style={[styles.input, styles.code]} value={code} onChangeText={(t) => setCode(t.replace(/\D/g, '').slice(0, 10))} onSubmitEditing={verify} autoFocus blurOnSubmit={false} inputMode="numeric" autoComplete="one-time-code" aria-label={tr('Kod z e-maila')} placeholder="••••••" placeholderTextColor={UI.muted} />
        ) : (
          <TextInput key="email" style={styles.input} value={email} onChangeText={setEmail} onSubmitEditing={send} autoFocus blurOnSubmit={false} inputMode="email" autoComplete="email" autoCapitalize="none" aria-label={tr('Adres e-mail')} placeholder="you@example.com" placeholderTextColor={UI.muted} />
        )}
        {!!error && <Text style={styles.error}>{error}</Text>}
        <Pressable role="button" disabled={busy} onPress={sent ? verify : send} style={[styles.btn, busy && { opacity: 0.6 }]}>
          {busy ? <ActivityIndicator color={UI.bg} /> : <Text style={styles.btnText}>{sent ? 'Zaloguj się' : 'Wyślij kod'}</Text>}
        </Pressable>
        {sent && (
          <View style={styles.row}>
            <Pressable role="button" onPress={() => { Cloud.clearPending(); setSent(false); setError(''); }}><Text style={styles.link}>Zmień e-mail</Text></Pressable>
            <Pressable role="button" disabled={wait > 0 || busy} onPress={send}><Text style={[styles.link, wait > 0 && { color: UI.muted }]}>{wait > 0 ? `Nowy kod za ${wait} s` : 'Wyślij nowy kod'}</Text></Pressable>
          </View>
        )}
        {sent && <Text style={styles.small}>Nie ma wiadomości? Sprawdź folder ze spamem.</Text>}
        <Text style={styles.small}>E-mail służy tylko do logowania i zapisu postępów. Konto możesz usunąć w ustawieniach.</Text>
        <View style={[styles.row, { justifyContent: 'center' }]}>
          {LANGS.map((l) => <Pressable role="button" key={l.id} onPress={() => pickLang(l.id)}><Text noTr style={[styles.lang, lang === l.id && { color: UI.accent }]}>{l.name}</Text></Pressable>)}
        </View>
      </View>
    </ScrollView>
  );
}

// Pierwsze logowanie: gracz wybiera nazwę.
function PickName({ onDone }) {
  const [, setL] = useState('en');
  const [name, setName] = useState('');
  const [error, setError] = useState('');
  useEffect(() => { loadSettings().then((s) => { setLang(s.lang); setL(s.lang); }); }, []);
  const save = () => {
    const n = Cloud.cleanNick(name);
    if (n.length < 2) { setError('Nazwa musi mieć co najmniej 2 znaki.'); return; }
    onDone(n);
  };
  return (
    <ScrollView style={{ flex: 1, backgroundColor: UI.bg }} contentContainerStyle={styles.page} keyboardShouldPersistTaps="handled">
      <View style={styles.box}>
        <Text style={styles.title}>Jak się nazywasz w grze?</Text>
        <Text style={styles.muted}>Nie musi to być prawdziwe imię. Nazwę zmienisz w ustawieniach.</Text>
        <TextInput style={styles.input} value={name} onChangeText={setName} onSubmitEditing={save} maxLength={Cloud.NICK_MAX} autoFocus blurOnSubmit={false} autoComplete="nickname" aria-label={tr('Nazwa gracza')} placeholder={tr('Nazwa gracza')} placeholderTextColor={UI.muted} />
        {!!error && <Text style={styles.error}>{error}</Text>}
        <Pressable role="button" onPress={save} style={styles.btn}><Text style={styles.btnText}>Zacznij grać</Text></Pressable>
      </View>
    </ScrollView>
  );
}

// Sekcja „Konto” w ustawieniach.
export function AccountBox() {
  const acc = useAccount();
  const [ask, setAsk] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [name, setName] = useState(null); // null = nie edytuje
  if (!acc) return null;
  const saveName = async () => {
    const n = Cloud.cleanNick(name);
    if (n.length < 2) { setError('Nazwa musi mieć co najmniej 2 znaki.'); return; }
    setError(''); await acc.rename(n); setName(null);
  };
  const run = async (fn) => {
    setBusy(true); setError('');
    try { await fn(); } catch (e) { setError(e.message); setBusy(false); }
  };
  return (
    <View style={{ gap: 12 }}>
      <Text style={styles.label}>Konto</Text>
      <View style={styles.card}>
        {name === null ? (
          <View style={[styles.row, { alignItems: 'center' }]}>
            <Text noTr style={[styles.mail, { fontSize: 18 }]}>{acc.nick}</Text>
            <Pressable role="button" onPress={() => setName(acc.nick)}><Text style={styles.link}>Zmień nazwę</Text></Pressable>
          </View>
        ) : (
          <>
            <TextInput style={styles.input} value={name} onChangeText={setName} onSubmitEditing={saveName} maxLength={Cloud.NICK_MAX} autoFocus blurOnSubmit={false} aria-label={tr('Nazwa gracza')} />
            <View style={[styles.row, { justifyContent: 'flex-start' }]}>
              <Pressable role="button" style={styles.chip} onPress={saveName}><Text style={styles.chipText}>Zapisz nazwę</Text></Pressable>
              <Pressable role="button" style={styles.chip} onPress={() => { setName(null); setError(''); }}><Text style={styles.chipText}>Anuluj</Text></Pressable>
            </View>
          </>
        )}
        <Text noTr style={styles.muted}>{acc.email}</Text>
        {ask && <Text style={styles.error}>Usunąć konto i wszystkie postępy? Tego nie da się cofnąć.</Text>}
        {!!error && <Text style={styles.error}>{error}</Text>}
        <View style={[styles.row, { justifyContent: 'flex-start' }]}>
          {ask ? (
            <>
              <Pressable role="button" disabled={busy} style={[styles.chip, { backgroundColor: UI.danger }]} onPress={() => run(acc.deleteAccount)}><Text style={styles.chipText}>Tak, usuń konto</Text></Pressable>
              <Pressable role="button" disabled={busy} style={styles.chip} onPress={() => setAsk(false)}><Text style={styles.chipText}>Anuluj</Text></Pressable>
            </>
          ) : (
            <>
              <Pressable role="button" disabled={busy} style={styles.chip} onPress={() => run(acc.signOut)}><Text style={styles.chipText}>Wyloguj</Text></Pressable>
              <Pressable role="button" disabled={busy} style={styles.chip} onPress={() => setAsk(true)}><Text style={[styles.chipText, { color: UI.danger }]}>Usuń konto</Text></Pressable>
            </>
          )}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, backgroundColor: UI.bg, alignItems: 'center', justifyContent: 'center' },
  page: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', padding: 16 },
  box: { width: '100%', maxWidth: 400, backgroundColor: UI.card, borderRadius: 20, borderWidth: 1, borderColor: UI.border, padding: 24, gap: 12 },
  logo: { color: UI.text, fontSize: 20, fontWeight: '900' },
  title: { color: UI.text, fontSize: 28, fontWeight: '800' },
  muted: { color: UI.muted, fontSize: 14, lineHeight: 20 },
  mail: { color: UI.text, fontSize: 15, fontWeight: '800' },
  input: { backgroundColor: UI.card2, color: UI.text, borderRadius: 12, padding: 14, fontSize: 16, width: '100%' },
  code: { fontSize: 26, letterSpacing: 8, textAlign: 'center', fontWeight: '800' },
  invited: { color: UI.gold, fontSize: 15, fontWeight: '800', lineHeight: 21 },
  error: { color: UI.danger, fontSize: 14, fontWeight: '700' },
  btn: { backgroundColor: UI.accent, borderRadius: 14, paddingVertical: 14, alignItems: 'center' },
  btnText: { color: UI.bg, fontSize: 16, fontWeight: '800' },
  row: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: 14 },
  link: { color: UI.accent, fontSize: 14, fontWeight: '700' },
  small: { color: UI.muted, fontSize: 12, lineHeight: 17 },
  lang: { color: UI.muted, fontSize: 13, fontWeight: '700' },
  label: { color: UI.text, fontWeight: '800', fontSize: 18, marginTop: 10 },
  card: { backgroundColor: UI.card, borderRadius: 16, padding: 14, borderWidth: 1, borderColor: UI.border, gap: 10 },
  chip: { backgroundColor: UI.card2, borderRadius: 999, paddingVertical: 10, paddingHorizontal: 16 },
  chipText: { color: UI.text, fontWeight: '800' },
});
