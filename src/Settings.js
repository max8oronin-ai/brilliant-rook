// Ustawienia: wybór motywu planszy (z podglądem), zestawu bierek i głosów postaci.
import React, { useEffect, useMemo, useState } from 'react';
import { loadCampaign, unlockedThemes, THEME_UNLOCKS } from './progress';
import { View, Pressable, ScrollView, StyleSheet, Platform, useWindowDimensions } from 'react-native';
import Text from './TText';
import Board from './Board';
import Piece, { PIECE_SETS } from './Pieces';
import * as C from './chess';
import { THEMES, UI } from './theme';
import { COACHES } from './coaches';
import { speak, canSpeak, clipCount, lineCount, isSilent } from './voice';
import { LANGS } from './i18n';
import { AccountBox } from './CloudGate';
import { ENABLED as CLOUD } from './cloud';
import { OPENINGS, DEFAULT_AUTO } from './openingSystems';

import { TOP_PAD } from './native';
const noop = () => false;

export default function Settings({ settings, onChange, onBack }) {
  const { width } = useWindowDimensions();
  const start = useMemo(() => C.initialState(), []);
  const cols = width >= 1000 ? 4 : width >= 700 ? 3 : 2;
  const pageW = Math.min(width - 32, 1100);
  const cardW = Math.floor((pageW - (cols - 1) * 12) / cols);
  const boardW = cardW - 24;
  const set = (patch) => onChange({ ...settings, ...patch });
  const [unlocked, setUnlocked] = useState(null); // motywy odblokowane w kampanii
  useEffect(() => { loadCampaign().then((c) => setUnlocked(unlockedThemes(c))); }, []);
  const setFor = (t) => (settings.pieces === 'auto' ? t.pieces : settings.pieces);

  return (
    <ScrollView contentContainerStyle={[styles.page, { paddingTop: TOP_PAD }]}>
      <View style={{ width: pageW, gap: 12 }}>
        <Pressable onPress={onBack}><Text style={styles.back}>‹ Wróć</Text></Pressable>
        <Text style={styles.hero}>⚙️ Wygląd i ustawienia</Text>

        <Text style={styles.label}>Język aplikacji</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {LANGS.map((l) => {
            const on = settings.lang === l.id;
            return (
              <Pressable key={l.id} onPress={() => set({ lang: l.id })} style={[styles.langChip, on && { borderColor: UI.accent, backgroundColor: UI.accentDark }]}>
                <Text noTr style={styles.cardTitle}>{l.flag} {l.name}{on ? '  ✓' : ''}</Text>
              </Pressable>
            );
          })}
        </View>
        <Text style={styles.small}>Kwestie postaci zostają po angielsku.</Text>

        <Text style={styles.label}>Motyw planszy</Text>
        <View style={styles.grid}>
          {THEMES.map((t) => {
            const on = settings.themeId === t.id;
            const locked = !!t.reward && (!unlocked || !unlocked.has(t.id));
            return (
              <Pressable key={t.id} disabled={locked} onPress={() => set({ themeId: t.id })} style={[styles.card, { width: cardW }, on && { borderColor: UI.accent }, t.reward && !locked && { borderColor: on ? UI.accent : UI.gold }]}>
                <Text style={styles.cardTitle}>{locked ? '🔒' : t.icon} {t.name}{on ? '  ✓' : ''}</Text>
                <View style={locked && { opacity: 0.35 }}>
                  <Board state={start} size={boardW} flipped={false} selected={-1} targets={[]} lastMove={null} checkSq={-1} theme={t} onDown={noop} onTap={noop} onDrop={noop} readOnly pieceSet={setFor(t)} />
                </View>
                {t.reward && <Text style={[styles.small, { color: UI.gold }]}>{locked ? `🏰 Nagroda za etap ${THEME_UNLOCKS[t.id]} kampanii` : '🏰 Nagroda z kampanii'}</Text>}
              </Pressable>
            );
          })}
        </View>

        <Text style={styles.label}>Bierki</Text>
        <View style={styles.grid}>
          {[{ id: 'auto', name: 'Pasujące do planszy' }, ...PIECE_SETS].map((s) => {
            const on = settings.pieces === s.id;
            const preview = s.id === 'auto' ? (THEMES.find((t) => t.id === settings.themeId) || THEMES[0]).pieces : s.id;
            return (
              <Pressable key={s.id} onPress={() => set({ pieces: s.id })} style={[styles.pieceCard, on && { borderColor: UI.accent }]}>
                <View style={styles.pieceRow}>
                  {['K', 'Q', 'N'].map((p) => <Piece key={'w' + p} type={p} color="w" size={34} set={preview} />)}
                </View>
                <View style={[styles.pieceRow, { backgroundColor: '#3a3f4c' }]}>
                  {['K', 'Q', 'N'].map((p) => <Piece key={'b' + p} type={p} color="b" size={34} set={preview} />)}
                </View>
                <Text style={styles.pieceName}>{s.name}{on ? ' ✓' : ''}</Text>
              </Pressable>
            );
          })}
        </View>

        <Text style={styles.label}>⚡ Auto-debiut</Text>
        <View style={styles.box}>
          <Text style={styles.text}>Zaznacz debiuty, które mają być pod przyciskiem „⚡ Auto-debiut” w partii z komputerem.</Text>
          <Text style={styles.muted}>⚙️ system — Twoje ustawienie, grane niezależnie od przeciwnika (staje przy zagrożeniu). 📖 teoria — linia z teorii, grana dopóki przeciwnik trzyma się teorii.</Text>
          <View style={[styles.rowWrap, { marginTop: 10 }]}>
            <Pressable onPress={() => set({ autoOpenings: OPENINGS.map((o) => o.id) })} style={styles.toggle}><Text style={styles.toggleText}>Zaznacz wszystkie</Text></Pressable>
            <Pressable onPress={() => set({ autoOpenings: [] })} style={styles.toggle}><Text style={styles.toggleText}>Odznacz wszystkie</Text></Pressable>
            <Pressable onPress={() => set({ autoOpenings: [...DEFAULT_AUTO] })} style={styles.toggle}><Text style={styles.toggleText}>Domyślne</Text></Pressable>
          </View>
          {[['w', '♔ Gdy grasz białymi'], ['b', '♚ Gdy grasz czarnymi']].map(([col, title]) => (
            <View key={col} style={{ marginTop: 14 }}>
              <Text style={[styles.cardTitle, { marginBottom: 8 }]}>{title}</Text>
              <View style={styles.rowWrap}>
                {OPENINGS.filter((o) => o.color === col).map((o) => {
                  const ids = settings.autoOpenings || DEFAULT_AUTO;
                  const on = ids.includes(o.id);
                  const flip = () => set({ autoOpenings: on ? ids.filter((x) => x !== o.id) : [...ids, o.id] });
                  return (
                    <Pressable key={o.id} onPress={flip} style={[styles.langChip, { paddingVertical: 8, paddingHorizontal: 12 }, on && { borderColor: UI.accent, backgroundColor: UI.accentDark }]}>
                      <Text noTr style={styles.text}>{(on ? '✓ ' : '') + (o.kind === 'system' ? '⚙️ ' : '📖 ') + o.name}</Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          ))}
        </View>

        <Text style={styles.label}>Głosy postaci</Text>
        <View style={styles.box}>
          <View style={styles.rowBetween}>
            <Text style={styles.text}>Trenerzy czytają swoje komentarze na głos (każdy innym głosem).</Text>
            <Pressable onPress={() => set({ voice: !settings.voice })} style={[styles.toggle, settings.voice && { backgroundColor: UI.accent }]}>
              <Text style={[styles.toggleText, settings.voice && { color: UI.bg }]}>{settings.voice ? 'Włączone' : 'Wyłączone'}</Text>
            </Pressable>
          </View>
          {settings.voice && (
            <View style={[styles.grid, { marginTop: 10 }]}>
              {COACHES.map((c) => {
                const n = clipCount(c.id);
                const ok = canSpeak(c.id);
                return (
                  <Pressable key={c.id} disabled={!ok} onPress={() => speak(c.id, c.lines.greet[0])} style={[styles.voiceBtn, !ok && { opacity: 0.45 }]}>
                    <Text style={styles.text}>▶ {c.name}</Text>
                    <Text style={styles.small}>{n ? `🎙️ nagrania ${n}/${lineCount(c.id)}` : isSilent(c.id) ? '🤐 milczy (tylko dymki)' : ok ? 'syntezator' : 'brak głosu'}</Text>
                  </Pressable>
                );
              })}
            </View>
          )}
        </View>

        <AccountBox />

        <Text style={styles.label}>O grze</Text>
        <View style={styles.box}>
          <Text style={styles.text}>{CLOUD ? 'Brilliant Rook to darmowa gra bez reklam. Postępy zapisują się na Twoim koncie.' : 'Brilliant Rook to darmowa gra bez reklam. Postępy zapisują się tylko w tej przeglądarce.'}</Text>
          <Text style={styles.muted}>Silnik: Stockfish (GPL-3.0). Zadania i nazwy debiutów: Lichess (CC0). Gra na licencji GPL-3.0.</Text>
          <Text style={styles.muted}>Postacie są wymyślone. Robot Claude to parodia, a gra nie jest powiązana z Anthropic ani z marką Redragon.</Text>
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { padding: 16, paddingBottom: 48, alignItems: 'center' },
  back: { color: UI.accent, fontSize: 16, fontWeight: '700' },
  hero: { color: UI.text, fontSize: 30, fontWeight: '800', marginTop: 6 },
  label: { color: UI.text, fontWeight: '800', fontSize: 18, marginTop: 10 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  card: { backgroundColor: UI.card, borderRadius: 16, padding: 12, borderWidth: 2, borderColor: UI.border, alignItems: 'center', gap: 8 },
  cardTitle: { color: UI.text, fontWeight: '800', fontSize: 16 },
  pieceCard: { backgroundColor: UI.card, borderRadius: 14, padding: 10, borderWidth: 2, borderColor: UI.border, alignItems: 'center', gap: 4, width: 150 },
  pieceRow: { flexDirection: 'row', backgroundColor: '#c9c4bd', borderRadius: 8, paddingHorizontal: 4 },
  pieceName: { color: UI.text, fontWeight: '700', fontSize: 13, textAlign: 'center', marginTop: 4 },
  box: { backgroundColor: UI.card, borderRadius: 16, padding: 14, borderWidth: 1, borderColor: UI.border },
  rowWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  text: { color: UI.text, fontSize: 14, flexShrink: 1 },
  muted: { color: UI.muted, fontSize: 12, marginTop: 8 },
  toggle: { backgroundColor: UI.card2, borderRadius: 999, paddingVertical: 8, paddingHorizontal: 14 },
  toggleText: { color: UI.text, fontWeight: '800' },
  input: { backgroundColor: UI.card2, color: UI.text, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, marginTop: 10, fontSize: 14 },
  voiceBtn: { backgroundColor: UI.card2, borderRadius: 10, paddingVertical: 8, paddingHorizontal: 12 },
  small: { color: UI.muted, fontSize: 11, marginTop: 2 },
  langChip: { backgroundColor: UI.card, borderRadius: 12, borderWidth: 1, borderColor: UI.border, paddingVertical: 10, paddingHorizontal: 14 },
});
