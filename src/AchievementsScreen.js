// Ekran osiągnięć: siatka odznak z postępem.
import React, { useEffect, useState } from 'react';
import { View, Pressable, ScrollView, StyleSheet, Platform, ActivityIndicator } from 'react-native';
import Text from './TText';
import { achievementStatus } from './achievements';
import { UI } from './theme';

import { TOP_PAD } from './native';

export default function AchievementsScreen({ onBack }) {
  const [list, setList] = useState(null);
  useEffect(() => { achievementStatus().then(setList).catch(() => setList([])); }, []);
  const done = list ? list.filter((a) => a.done).length : 0;

  return (
    <ScrollView contentContainerStyle={[styles.page, { paddingTop: TOP_PAD }]}>
      <View style={styles.inner}>
        <Pressable onPress={onBack}><Text style={styles.back}>‹ Wróć</Text></Pressable>
        <Text style={styles.hero}>🏅 Osiągnięcia</Text>
        {!list ? (
          <ActivityIndicator color={UI.accent} />
        ) : (
          <>
            <Text style={styles.sub}>Zdobyte: {done} / {list.length}</Text>
            <View style={styles.bar}><View style={[styles.barFill, { width: `${(done / Math.max(1, list.length)) * 100}%` }]} /></View>
            <View style={styles.grid}>
              {list.map((a) => (
                <View key={a.id} style={[styles.card, a.done && styles.cardDone]}>
                  <Text style={[styles.icon, !a.done && { opacity: 0.3 }]}>{a.icon}</Text>
                  <Text style={[styles.name, !a.done && { color: UI.muted }]}>{a.name}</Text>
                  <Text style={styles.desc}>{a.desc}</Text>
                  {a.done ? (
                    <Text style={styles.got}>✓ Zdobyte</Text>
                  ) : a.max ? (
                    <View style={{ alignSelf: 'stretch', marginTop: 6 }}>
                      <View style={styles.miniBar}><View style={[styles.miniFill, { width: `${(a.cur / a.max) * 100}%` }]} /></View>
                      <Text style={styles.prog}>{a.cur} / {a.max}</Text>
                    </View>
                  ) : (
                    <Text style={styles.prog}>🔒</Text>
                  )}
                </View>
              ))}
            </View>
          </>
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { padding: 16, paddingBottom: 40, alignItems: 'center' },
  inner: { width: '100%', maxWidth: 900, gap: 12 },
  back: { color: UI.accent, fontSize: 16, fontWeight: '700' },
  hero: { color: UI.text, fontSize: 30, fontWeight: '800', marginTop: 10 },
  sub: { color: UI.muted, fontSize: 14 },
  bar: { height: 10, backgroundColor: UI.card2, borderRadius: 99, overflow: 'hidden' },
  barFill: { height: '100%', backgroundColor: UI.gold },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  card: { width: 200, flexGrow: 1, backgroundColor: UI.card, borderRadius: 14, padding: 12, borderWidth: 1, borderColor: UI.border, alignItems: 'center', gap: 4 },
  cardDone: { borderColor: UI.gold, backgroundColor: '#221d10' },
  icon: { fontSize: 34 },
  name: { color: UI.text, fontWeight: '900', fontSize: 15, textAlign: 'center' },
  desc: { color: UI.muted, fontSize: 12, textAlign: 'center' },
  got: { color: UI.gold, fontWeight: '800', fontSize: 12, marginTop: 6 },
  prog: { color: UI.muted, fontSize: 11, textAlign: 'center', marginTop: 4 },
  miniBar: { height: 6, backgroundColor: UI.card2, borderRadius: 99, overflow: 'hidden' },
  miniFill: { height: '100%', backgroundColor: UI.accent },
});
