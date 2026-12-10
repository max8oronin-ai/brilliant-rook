// Lista trenerów i ich profile ("konta"): opis, debiuty, Twój bilans, wybór trybu gry.
import React, { useEffect, useState } from 'react';
import { View, Pressable, ScrollView, StyleSheet, Platform } from 'react-native';
import Text from './TText';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { COACHES, TRAINER_ELOS } from './coaches';
import { UI } from './theme';
import CoachAvatar from './CoachAvatar';

import { TOP_PAD } from './native';
const STATS_KEY = 'roszada.coachStats';

export async function loadCoachStats() {
  try {
    return JSON.parse((await AsyncStorage.getItem(STATS_KEY)) || '{}');
  } catch {
    return {};
  }
}

// outcome: 'win' | 'loss' | 'draw' z perspektywy gracza
export async function recordCoachResult(coachId, outcome) {
  const all = await loadCoachStats();
  const s = all[coachId] || { win: 0, loss: 0, draw: 0 };
  s[outcome]++;
  all[coachId] = s;
  await AsyncStorage.setItem(STATS_KEY, JSON.stringify(all));
}

export function Avatar({ coach, size = 48, talking = false, mood, moodKey }) {
  return <CoachAvatar coach={coach} size={size} talking={talking} mood={mood} moodKey={moodKey} />;
}

export function CoachList({ onPick, onBack }) {
  const [stats, setStats] = useState({});
  useEffect(() => { loadCoachStats().then(setStats); }, []);
  return (
    <ScrollView contentContainerStyle={[styles.page, { paddingTop: TOP_PAD }]}>
      <View style={styles.inner}>
        <Pressable onPress={onBack}><Text style={styles.back}>‹ Wróć</Text></Pressable>
        <Text style={styles.hero}>🎓 Trenerzy i boty</Text>
        <Text style={styles.sub}>
          Wybierz postać. Jako <Text style={{ color: UI.text, fontWeight: '800' }}>bot</Text> gra na swoim pełnym Elo i swoimi debiutami.
          Jako <Text style={{ color: UI.text, fontWeight: '800' }}>trener</Text> gra na poziomie, który wybierzesz, komentuje Twoje ruchy i analizuje partie — bez limitu.
        </Text>
        <View style={styles.grid}>
          {COACHES.map((c) => {
            const s = stats[c.id];
            return (
              <Pressable key={c.id} onPress={() => onPick(c)} style={({ pressed }) => [styles.card, { borderColor: c.color + '66' }, pressed && { opacity: 0.7 }]}>
                <Avatar coach={c} size={88} />
                <Text style={styles.name}>{c.name}</Text>
                <Text style={styles.title}>{c.title}</Text>
                <Text style={[styles.elo, { color: c.color }]}>{c.elo} Elo</Text>
                {s && <Text style={styles.small}>Ty: {s.win}W · {s.draw}R · {s.loss}P</Text>}
              </Pressable>
            );
          })}
        </View>
      </View>
    </ScrollView>
  );
}

export function CoachProfile({ coach, onBack, onPlayBot, onTrain }) {
  const [stats, setStats] = useState(null);
  const [elo, setElo] = useState(1000);
  const [side, setSide] = useState('random');
  useEffect(() => { loadCoachStats().then((s) => setStats(s[coach.id] || { win: 0, loss: 0, draw: 0 })); }, []);
  const names = (col) => [...new Set(coach.openings[col].map((l) => l.name))];

  return (
    <ScrollView contentContainerStyle={[styles.page, { paddingTop: TOP_PAD }]}>
      <View style={styles.inner}>
        <Pressable onPress={onBack}><Text style={styles.back}>‹ Trenerzy</Text></Pressable>

        <View style={[styles.profileHead, { borderColor: coach.color }]}>
          <Avatar coach={coach} size={120} />
          <View style={{ flex: 1 }}>
            <Text style={[styles.hero, { marginVertical: 0, fontSize: 28 }]}>{coach.name}</Text>
            <Text style={[styles.title, { textAlign: 'left' }]}>{coach.title}</Text>
            <Text style={[styles.elo, { color: coach.color, fontSize: 20 }]}>{coach.elo} Elo</Text>
          </View>
        </View>

        <View style={styles.box}>
          <Text style={styles.text}>{coach.bio}</Text>
          <Text style={[styles.text, { color: UI.muted, marginTop: 8 }]}>Styl: {coach.style}</Text>
          <Text style={styles.label}>Debiuty białymi</Text>
          <View style={styles.tags}>{names('w').map((n) => <Tag key={n} text={n} color={coach.color} />)}</View>
          <Text style={styles.label}>Debiuty czarnymi</Text>
          <View style={styles.tags}>{names('b').map((n) => <Tag key={n} text={n} color={coach.color} />)}</View>
          {stats && (
            <Text style={[styles.text, { marginTop: 12 }]}>
              Twój bilans: <Text style={{ color: UI.accent }}>{stats.win} wygr.</Text> · {stats.draw} remis. · <Text style={{ color: UI.danger }}>{stats.loss} przegr.</Text>
            </Text>
          )}
        </View>

        <Text style={styles.label}>Grasz kolorem</Text>
        <View style={styles.row}>
          {[['w', '♔ Białe'], ['random', '🎲 Losowo'], ['b', '♚ Czarne']].map(([k, l]) => (
            <Pressable key={k} onPress={() => setSide(k)} style={[styles.chip, { flex: 1 }, side === k && styles.chipOn]}>
              <Text style={[styles.chipText, side === k && { color: UI.bg }]}>{l}</Text>
            </Pressable>
          ))}
        </View>

        <View style={[styles.box, { borderColor: coach.color + '88' }]}>
          <Text style={styles.modeTitle}>🤖 Bot — pełne Elo</Text>
          <Text style={styles.textMuted}>
            {coach.name} gra na {coach.elo} Elo swoimi ulubionymi debiutami i komentuje partię. Bez podpowiedzi — jak prawdziwy przeciwnik.
          </Text>
          <Pressable onPress={() => onPlayBot(side)} style={[styles.btn, { backgroundColor: coach.color }]}>
            <Text style={styles.btnText}>Zagraj z botem ({coach.elo})</Text>
          </Pressable>
        </View>

        <View style={[styles.box, { borderColor: UI.blue + '88' }]}>
          <Text style={styles.modeTitle}>🎓 Trener — wybierz jego siłę</Text>
          <Text style={styles.textMuted}>
            {coach.name} gra na wybranym poziomie, ocenia każdy Twój ruch, podpowiada i może cofać. Analiza po partii bez limitu.
          </Text>
          <View style={[styles.row, { flexWrap: 'wrap', marginTop: 10 }]}>
            {TRAINER_ELOS.map((e) => (
              <Pressable key={e} onPress={() => setElo(e)} style={[styles.chip, { minWidth: 70 }, elo === e && styles.chipOn]}>
                <Text style={[styles.chipText, elo === e && { color: UI.bg }]}>{e}</Text>
              </Pressable>
            ))}
          </View>
          <Pressable onPress={() => onTrain(elo, side)} style={[styles.btn, { backgroundColor: UI.blue }]}>
            <Text style={styles.btnText}>Trening z: {coach.name} ({elo})</Text>
          </Pressable>
        </View>
      </View>
    </ScrollView>
  );
}

function Tag({ text, color }) {
  return (
    <View style={[styles.tag, { backgroundColor: color + '22' }]}>
      <Text style={[styles.tagText, { color }]}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { padding: 16, paddingBottom: 40, alignItems: 'center' },
  inner: { width: '100%', maxWidth: 760, gap: 12 },
  back: { color: UI.accent, fontSize: 16, fontWeight: '700' },
  hero: { color: UI.text, fontSize: 30, fontWeight: '800', marginTop: 10 },
  sub: { color: UI.muted, fontSize: 14, lineHeight: 20 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  card: { flexGrow: 1, flexBasis: 200, backgroundColor: UI.card, borderRadius: 18, padding: 16, alignItems: 'center', borderWidth: 2, gap: 4 },
  name: { color: UI.text, fontSize: 17, fontWeight: '800', marginTop: 6, textAlign: 'center' },
  title: { color: UI.muted, fontSize: 13, textAlign: 'center' },
  elo: { fontSize: 15, fontWeight: '900' },
  small: { color: UI.muted, fontSize: 12, marginTop: 4 },
  profileHead: { flexDirection: 'row', alignItems: 'center', gap: 16, backgroundColor: UI.card, borderRadius: 20, padding: 16, borderWidth: 2 },
  box: { backgroundColor: UI.card, borderRadius: 18, padding: 16, borderWidth: 1, borderColor: UI.border },
  text: { color: UI.text, fontSize: 14, lineHeight: 20 },
  textMuted: { color: UI.muted, fontSize: 13, lineHeight: 19 },
  label: { color: UI.text, fontWeight: '800', marginTop: 12, marginBottom: 6 },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  tag: { borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 },
  tagText: { fontWeight: '700', fontSize: 12 },
  disclaimer: { color: UI.muted, fontSize: 11, marginTop: 12, fontStyle: 'italic' },
  row: { flexDirection: 'row', gap: 8 },
  chip: { backgroundColor: UI.card2, borderRadius: 12, paddingVertical: 10, paddingHorizontal: 12, alignItems: 'center' },
  chipOn: { backgroundColor: UI.accent },
  chipText: { color: UI.text, fontWeight: '800' },
  modeTitle: { color: UI.text, fontSize: 17, fontWeight: '800', marginBottom: 4 },
  btn: { borderRadius: 14, paddingVertical: 14, alignItems: 'center', marginTop: 12 },
  btnText: { color: UI.bg, fontSize: 16, fontWeight: '800' },
});
