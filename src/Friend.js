// Partia ze znajomym: zaproszenie kodem albo linkiem (partia towarzyska — bez wpływu na ranking).
// Po dołączeniu znajomego serwer startuje partię, a aplikacja sama przechodzi do ekranu partii online.
import React, { useEffect, useState } from 'react';
import { View, Pressable, ScrollView, StyleSheet, Platform, TextInput, ActivityIndicator } from 'react-native';
import Text from './TText';
import { tr } from './i18n';
import * as C from './chess';
import * as Net from './net';
import { ChoiceRow, VariantPicker } from './components';
import { UI } from './theme';

import { TOP_PAD } from './native';
const COLORS = [['w', '♔ Białe'], ['random', '🎲 Losowo'], ['b', '♚ Czarne']];
const colorText = { w: 'białymi', b: 'czarnymi', random: 'losowym kolorem' };

// Link do zaproszenia ma sens tylko w wersji web.
const inviteLink = (code) => {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return null;
  return Net.FRIEND ? `${window.location.origin}${window.location.pathname}?play=${code}` : `${window.location.origin}/zagraj/${code}`;
};
const canShare = typeof navigator !== 'undefined' && !!navigator.share;

export default function Friend({ user, timeControls, joinCode, onBack, onRanking }) {
  const [tab, setTab] = useState(joinCode ? 'join' : 'create');
  const [tc, setTc] = useState('5+0');
  const [variant, setVariant] = useState('standard');
  const [color, setColor] = useState('random');
  const [invite, setInvite] = useState(() => { const s = Net.getSocket(); return (s && s.invite && s.invite()) || null; });
  const [code, setCode] = useState(joinCode || '');
  const [info, setInfo] = useState(null);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const sock = Net.getSocket();

  // Wyjście z ekranu anuluje niewykorzystane zaproszenie.
  useEffect(() => () => { const s = Net.getSocket(); if (s) s.emit('invite:cancel'); }, []);

  // Podgląd zaproszenia po wpisaniu pełnego kodu.
  useEffect(() => {
    setInfo(null);
    const c = code.trim().toUpperCase();
    if (c.length !== 5 || !sock) return;
    sock.emit('invite:info', { code: c }, (r) => { if (r.invite) { setInfo(r.invite); setError(null); } else setError(r.error); });
  }, [code]);

  if (!sock) {
    return (
      <Page onBack={onBack}>
        <Text style={styles.error}>Brak połączenia z serwerem gry. Sprawdź adres serwera w ustawieniach.</Text>
      </Page>
    );
  }

  const create = () => {
    setBusy(true);
    setError(null);
    sock.emit('invite:create', { tc, variant, color }, (r) => {
      setBusy(false);
      if (r.error) setError(r.error);
      else setInvite(r.invite);
    });
  };
  const join = () => {
    setBusy(true);
    setError(null);
    sock.emit('invite:join', { code: code.trim().toUpperCase() }, (r) => {
      setBusy(false);
      if (r.error) setError(r.error);
      // Sukces: serwer wysyła stan partii, a aplikacja sama otworzy ekran gry.
    });
  };
  const copy = async (text) => {
    try {
      if (Platform.OS === 'web' && navigator.clipboard) { await navigator.clipboard.writeText(text); setCopied(true); setTimeout(() => setCopied(false), 1800); }
    } catch {}
  };

  const share = (url) => navigator.share({ title: 'Brilliant Rook', text: tr('Zagraj ze mną w szachy!'), url }).catch(() => {});

  const link = invite && inviteLink(invite.code);
  const v = invite && C.variantById(invite.variant);

  return (
    <Page onBack={onBack}>
      <Text style={styles.hero}>🤝 Zagraj ze znajomym</Text>
      <Text style={styles.sub}>Partia towarzyska — bez wpływu na ranking. Możesz wybrać wariant gry, tempo i kolor.</Text>
      <ChoiceRow options={[['create', '✉️ Zaproś'], ['join', '🔑 Mam kod']]} value={tab} onChange={(t) => { setTab(t); setError(null); }} minWidth={140} />

      {tab === 'create' && !invite && (
        <View style={styles.box}>
          <Text style={styles.label}>Tempo</Text>
          <ChoiceRow options={timeControls.map((t) => [t.label, t.label, t.name])} value={tc} onChange={setTc} />
          <Text style={styles.label}>Wariant</Text>
          <VariantPicker online value={variant} onChange={setVariant} />
          <Text style={styles.label}>Grasz</Text>
          <ChoiceRow options={COLORS} value={color} onChange={setColor} minWidth={100} />
          {error && <Text style={styles.error}>{error}</Text>}
          <Pressable onPress={create} disabled={busy} style={[styles.bigBtn, busy && { opacity: 0.6 }]}>
            <Text style={styles.bigBtnText}>Utwórz zaproszenie</Text>
          </Pressable>
        </View>
      )}

      {tab === 'create' && invite && (
        <View style={[styles.box, { alignItems: 'center' }]}>
          <Text style={styles.muted}>Kod zaproszenia</Text>
          <Text style={styles.code} selectable>{invite.code}</Text>
          <Text style={styles.text}>{invite.tc} · {v.icon} {v.name} · grasz {colorText[invite.color]}</Text>
          {link ? (
            <Pressable onPress={() => copy(link)} style={[styles.linkBox]}>
              <Text style={styles.link} selectable numberOfLines={1}>{link}</Text>
              <Text style={[styles.copy, copied && { color: UI.accent }]}>{copied ? '✓ Skopiowano' : '📋 Kopiuj link'}</Text>
            </Pressable>
          ) : (
            <Text style={[styles.muted, { textAlign: 'center' }]}>Podaj znajomemu ten kod — wpisze go w „🤝 Zagraj ze znajomym → Mam kod”.</Text>
          )}
          {link && canShare && (
            <Pressable onPress={() => share(link)} style={[styles.bigBtn, { alignSelf: 'stretch' }]}><Text style={styles.bigBtnText}>📤 Wyślij znajomemu</Text></Pressable>
          )}
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 14 }}>
            <ActivityIndicator color={UI.accent} />
            <Text style={styles.text}>Czekam, aż znajomy dołączy…</Text>
          </View>
          <Text style={[styles.muted, { marginTop: 6 }]}>Zaproszenie jest ważne 30 minut. Wyślij link i wróć tutaj: po dołączeniu znajomego masz 3 minuty na pierwszy ruch.</Text>
          <Pressable onPress={() => { sock.emit('invite:cancel'); setInvite(null); }} style={[styles.bigBtn, styles.ghost, { alignSelf: 'stretch' }]}>
            <Text style={[styles.bigBtnText, { color: UI.text }]}>Anuluj zaproszenie</Text>
          </Pressable>
        </View>
      )}

      {tab === 'join' && (
        <View style={styles.box}>
          <Text style={styles.label}>Kod od znajomego</Text>
          <TextInput
            value={code}
            onChangeText={(t) => setCode(t.replace(/[^A-Za-z0-9]/g, '').slice(0, 5).toUpperCase())}
            placeholder={tr('np. K7QXM')}
            placeholderTextColor={UI.muted}
            autoCapitalize="characters"
            autoCorrect={false}
            style={styles.input}
          />
          {info && (
            <Text style={styles.text}>
              <Text style={{ fontWeight: '900' }}>{info.host}</Text> zaprasza: {info.tc} · {C.variantById(info.variant).icon} {C.variantById(info.variant).name}
              {info.color !== 'random' ? ` · Ty grasz ${info.color === 'w' ? 'czarnymi' : 'białymi'}` : ' · kolor losowy'}
            </Text>
          )}
          {error && <Text style={styles.error}>{error}</Text>}
          <Pressable onPress={join} disabled={busy || code.trim().length !== 5} style={[styles.bigBtn, (busy || code.trim().length !== 5) && { opacity: 0.5 }]}>
            <Text style={styles.bigBtnText}>{busy ? 'Łączę…' : 'Dołącz do partii'}</Text>
          </Pressable>
        </View>
      )}
      <Text style={styles.muted}>Zalogowany jako {user.username}.</Text>
      {Net.FRIEND && onRanking && <Pressable onPress={onRanking}><Text style={styles.rankLink}>🏆 Ranking znajomych ›</Text></Pressable>}
    </Page>
  );
}

function Page({ onBack, children }) {
  return (
    <ScrollView contentContainerStyle={[styles.page, { paddingTop: TOP_PAD }]} keyboardShouldPersistTaps="handled">
      <View style={styles.inner}>
        <Pressable onPress={onBack}><Text style={styles.back}>‹ Wróć</Text></Pressable>
        {children}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { padding: 16, paddingBottom: 40, alignItems: 'center' },
  inner: { width: '100%', maxWidth: 620, gap: 12 },
  back: { color: UI.accent, fontSize: 16, fontWeight: '700' },
  hero: { color: UI.text, fontSize: 30, fontWeight: '800', marginTop: 10 },
  sub: { color: UI.muted, fontSize: 14, lineHeight: 20 },
  box: { backgroundColor: UI.card, borderRadius: 16, padding: 16, borderWidth: 1, borderColor: UI.border, gap: 8 },
  label: { color: UI.text, fontWeight: '800', fontSize: 15, marginTop: 6 },
  text: { color: UI.text, fontSize: 14 },
  muted: { color: UI.muted, fontSize: 12 },
  error: { color: UI.danger, fontWeight: '700' },
  rankLink: { color: UI.gold, fontWeight: '800', fontSize: 15 },
  code: { color: UI.gold, fontSize: 48, fontWeight: '900', letterSpacing: 8, marginVertical: 4 },
  linkBox: { alignSelf: 'stretch', backgroundColor: UI.card2, borderRadius: 12, padding: 12, marginTop: 10, flexDirection: 'row', alignItems: 'center', gap: 10 },
  link: { color: UI.blue, flex: 1, fontSize: 13 },
  copy: { color: UI.text, fontWeight: '800', fontSize: 13 },
  input: { backgroundColor: UI.card2, color: UI.text, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 13, fontSize: 24, fontWeight: '900', letterSpacing: 6, borderWidth: 1, borderColor: UI.border },
  bigBtn: { backgroundColor: UI.accent, borderRadius: 14, paddingVertical: 15, alignItems: 'center', marginTop: 10 },
  ghost: { backgroundColor: UI.card2 },
  bigBtnText: { color: UI.bg, fontSize: 16, fontWeight: '800' },
});
