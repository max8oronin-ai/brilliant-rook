// Wspólne klocki ekranów z zadaniami: strona z nagłówkiem, dymek postaci (z głosem), przyciski.
import React, { useEffect } from 'react';
import { View, Pressable, ScrollView, StyleSheet, Platform, useWindowDimensions } from 'react-native';
import Text from './TText';
import { Avatar } from './CoachesScreen';
import { useTalking } from './CoachAvatar';
import { speak } from './voice';
import { UI } from './theme';

import { TOP_PAD } from './native';
export { TOP_PAD };
export const pickLine = (arr) => (arr && arr.length ? arr[Math.floor(Math.random() * arr.length)] : '');

// Rozmiar planszy pasujący do ekranu (telefon / komputer).
export function useBoardSize(extra = 300, max = 600) {
  const { width, height } = useWindowDimensions();
  return Math.floor(Math.max(240, Math.min(width - 24, height - TOP_PAD - extra, max)));
}

export function Page({ title, onBack, right, children, maxWidth = 640 }) {
  return (
    <ScrollView contentContainerStyle={[styles.page, { paddingTop: TOP_PAD }]} keyboardShouldPersistTaps="handled">
      <View style={[styles.inner, { maxWidth }]}>
        <View style={styles.head}>
          <Pressable onPress={onBack} hitSlop={10}><Text style={styles.back}>‹ Wróć</Text></Pressable>
          <Text style={styles.title} numberOfLines={1}>{title}</Text>
          <View style={{ minWidth: 50, alignItems: 'flex-end' }}>{right}</View>
        </View>
        {children}
      </View>
    </ScrollView>
  );
}

// Dymek postaci. voice=true → postać czyta tekst (jej nagraniami, jeśli pasują do kwestii).
export function CoachSays({ coach, text, mood, moodKey, color, voice = true }) {
  const talking = useTalking(text);
  useEffect(() => { if (voice && coach && text) speak(coach.id, text); }, [text]);
  if (!text) return null;
  return (
    <View style={[styles.says, { borderLeftColor: color || (coach && coach.color) || UI.blue }]}>
      {coach && <Avatar coach={coach} size={46} talking={talking} mood={mood} moodKey={moodKey} />}
      <View style={{ flex: 1 }}>
        {coach && <Text style={[styles.who, { color: coach.color }]}>{coach.name}</Text>}
        <Text style={styles.saysText}>{text}</Text>
      </View>
    </View>
  );
}

export function Btn({ label, onPress, primary, color, disabled, style }) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [styles.btn, primary && { backgroundColor: color || UI.accent }, (pressed || disabled) && { opacity: 0.6 }, style]}
    >
      <Text style={[styles.btnText, primary && { color: UI.bg }]}>{label}</Text>
    </Pressable>
  );
}

export const styles = StyleSheet.create({
  page: { padding: 12, paddingBottom: 40, alignItems: 'center' },
  inner: { width: '100%', gap: 10 },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  back: { color: UI.accent, fontSize: 16, fontWeight: '700' },
  title: { color: UI.text, fontSize: 17, fontWeight: '800', flexShrink: 1, textAlign: 'center' },
  hero: { color: UI.text, fontSize: 28, fontWeight: '800' },
  sub: { color: UI.muted, fontSize: 14, lineHeight: 20 },
  card: { backgroundColor: UI.card, borderRadius: 14, padding: 14, borderWidth: 1, borderColor: UI.border, gap: 4 },
  cardTitle: { color: UI.text, fontSize: 16, fontWeight: '800' },
  muted: { color: UI.muted, fontSize: 12 },
  text: { color: UI.text, fontSize: 14 },
  row: { flexDirection: 'row', gap: 8 },
  says: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: UI.card2, borderRadius: 12, padding: 10, borderLeftWidth: 4 },
  who: { fontWeight: '800', fontSize: 12 },
  saysText: { color: UI.text, fontSize: 14, fontWeight: '600' },
  btn: { flex: 1, backgroundColor: UI.card2, borderRadius: 12, paddingVertical: 13, paddingHorizontal: 10, alignItems: 'center' },
  btnText: { color: UI.text, fontWeight: '800', fontSize: 14 },
});
