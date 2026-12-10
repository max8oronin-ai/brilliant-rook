// Wspólne elementy ekranów partii (lokalnej i online).
import React from 'react';
import { View, Pressable, StyleSheet, Animated } from 'react-native';
import Text from './TText';
import * as C from './chess';
import Piece from './Pieces';
import { UI } from './theme';

export const fmt = (ms) => {
  if (ms < 10000 && ms > 0) return (ms / 1000).toFixed(1);
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

export function PlayerBar({ name, rating, away, color, clock, timed, active, board }) {
  const captured = C.capturedOf(board, C.opp(color));
  const diff = C.material(board, color) - C.material(board, C.opp(color));
  return (
    <View style={styles.playerBar}>
      <View style={[styles.avatar, { backgroundColor: color === 'w' ? '#e9e4da' : '#2a2725' }]}>
        <Piece type="K" color={color} size={30} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.playerName} numberOfLines={1}>
          {name}
          {rating != null && <Text style={styles.rating}>  ({rating})</Text>}
          {away && <Text style={styles.away}>  · rozłączony…</Text>}
        </Text>
        <View style={{ flexDirection: 'row', alignItems: 'center', minHeight: 18 }}>
          {captured.map((t, i) => (
            <View key={i} style={{ marginRight: -6 }}><Piece type={t} color={C.opp(color)} size={18} /></View>
          ))}
          {diff > 0 && <Text style={styles.diff}>  +{diff}</Text>}
        </View>
      </View>
      {timed && (
        <View style={[styles.clock, active && styles.clockActive, active && clock < 20000 && { backgroundColor: UI.danger }]}>
          <Text style={[styles.clockText, active && { color: UI.bg }]}>{fmt(clock)}</Text>
        </View>
      )}
    </View>
  );
}

// Pasek przewagi obok planszy: biała część = szansa białych. Płynnie przesuwa się po każdym ruchu.
export function EvalBar({ ev, height, flipped, width = 16 }) {
  const wp = ev ? winPctOf(ev) : 50;
  const anim = React.useRef(new Animated.Value(wp)).current;
  React.useEffect(() => { Animated.timing(anim, { toValue: wp, duration: 450, useNativeDriver: false }).start(); }, [wp]);
  const h = anim.interpolate({ inputRange: [0, 100], outputRange: ['0%', '100%'] });
  const txt = !ev ? '' : ev.over ? ev.over : ev.mate != null ? 'M' + Math.abs(ev.mate) : (Math.abs(ev.cp) / 100).toFixed(1);
  const whiteAhead = wp >= 50;
  return (
    <View style={[styles.evalBar, { width, height }]}>
      <View style={{ flex: 1, justifyContent: flipped ? 'flex-start' : 'flex-end' }}>
        <Animated.View style={{ height: h, backgroundColor: '#f2efe8' }} />
      </View>
      <Text style={[styles.evalText, whiteAhead !== !!flipped ? { bottom: 3 } : { top: 3 }, { color: whiteAhead ? '#222' : '#eee' }]}>{txt}</Text>
    </View>
  );
}
const winPctOf = (e) => {
  if (e.over) return e.over === '1-0' ? 100 : e.over === '0-1' ? 0 : 50;
  if (e.mate != null) return e.mate > 0 ? 100 : 0;
  return 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * e.cp)) - 1);
};

export function ActionBtn({ label, onPress, highlight }) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.actionBtn, highlight && { backgroundColor: UI.accentDark }, pressed && { opacity: 0.6 }]}>
      <Text style={[styles.actionText, highlight && { color: UI.accent }]}>{label}</Text>
    </Pressable>
  );
}

// Rząd przycisków-wyboru: options = [[wartość, etykieta, podpis?], ...]
export function ChoiceRow({ options, value, onChange, minWidth = 70 }) {
  return (
    <View style={styles.chips}>
      {options.map(([k, label, sub]) => (
        <Pressable key={k} onPress={() => onChange(k)} style={[styles.chip, { minWidth }, value === k && styles.chipOn]}>
          <Text style={[styles.chipLabel, value === k && { color: UI.bg }]}>{label}</Text>
          {sub ? <Text style={[styles.chipSub, value === k && { color: UI.accentDark }]}>{sub}</Text> : null}
        </Pressable>
      ))}
    </View>
  );
}

// Wybór wariantu gry (klasyczne, Chess960, Król Wzgórza, Trzy szachy) z opisem zasad.
// online — tylko warianty obsługiwane przez serwer (bez mgły wojny).
export function VariantPicker({ value, onChange, online }) {
  return (
    <View style={{ gap: 6 }}>
      <ChoiceRow options={(online ? C.ONLINE_VARIANTS : C.VARIANTS).map((v) => [v.id, `${v.icon} ${v.name}`])} value={value} onChange={onChange} minWidth={120} />
      <Text style={{ color: UI.muted, fontSize: 12 }}>{C.variantById(value).desc}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  evalBar: { borderRadius: 5, overflow: 'hidden', backgroundColor: '#2b2826' },
  evalText: { position: 'absolute', left: 0, right: 0, textAlign: 'center', fontSize: 8, fontWeight: '900' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { backgroundColor: UI.card2, borderRadius: 12, paddingVertical: 9, paddingHorizontal: 12, alignItems: 'center' },
  chipOn: { backgroundColor: UI.accent },
  chipLabel: { color: UI.text, fontSize: 14, fontWeight: '800' },
  chipSub: { color: UI.muted, fontSize: 11, marginTop: 2 },
  playerBar: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  avatar: { width: 40, height: 40, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  playerName: { color: UI.text, fontWeight: '700', fontSize: 15 },
  rating: { color: UI.muted, fontWeight: '600' },
  away: { color: UI.danger, fontWeight: '600' },
  diff: { color: UI.muted, fontSize: 12, fontWeight: '700' },
  clock: { backgroundColor: UI.card2, borderRadius: 10, paddingHorizontal: 14, paddingVertical: 8, minWidth: 92, alignItems: 'flex-end' },
  clockActive: { backgroundColor: UI.text },
  clockText: { color: UI.muted, fontSize: 22, fontWeight: '800', fontVariant: ['tabular-nums'] },
  actionBtn: { flex: 1, backgroundColor: UI.card2, borderRadius: 12, paddingVertical: 12, alignItems: 'center' },
  actionText: { color: UI.text, fontWeight: '700', fontSize: 13 },
});
