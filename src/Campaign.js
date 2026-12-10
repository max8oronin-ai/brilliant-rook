// Kampania „Pokonaj ich wszystkich”: drabinka 12 etapów z postaciami. Wygrana odblokowuje następny etap,
// a wybrane etapy dają nowe motywy planszy.
import React, { useEffect, useState } from 'react';
import { View, Pressable, ScrollView, StyleSheet, Platform } from 'react-native';
import Text from './TText';
import { coachById } from './coaches';
import { Avatar } from './CoachesScreen';
import { STAGES, loadCampaign, stageOpen } from './progress';
import { THEMES, UI } from './theme';

import { TOP_PAD } from './native';
const ACTS = { 1: ['Akt I — Rozgrzewka', 'Postacie grają słabiej niż naprawdę — każdy etap trochę mocniej.'], 2: ['Akt II — Prawdziwe Elo', 'Teraz bez taryfy ulgowej: każda postać na swoim prawdziwym rankingu.'] };

export default function Campaign({ onBack, onPlay }) {
  const [camp, setCamp] = useState(null);
  useEffect(() => { loadCampaign().then(setCamp); }, []);
  if (!camp) return <View style={{ flex: 1, backgroundColor: UI.bg }} />;
  const done = camp.cleared.length;

  return (
    <ScrollView contentContainerStyle={[styles.page, { paddingTop: TOP_PAD }]}>
      <View style={styles.inner}>
        <Pressable onPress={onBack}><Text style={styles.back}>‹ Wróć</Text></Pressable>
        <Text style={styles.hero}>🏰 Pokonaj ich wszystkich</Text>
        <Text style={styles.sub}>
          Wygraj z każdą postacią po kolei. Remis nie wystarczy. Bez podpowiedzi i cofania — jak w prawdziwej partii.
        </Text>
        <View style={styles.progressBox}>
          <View style={[styles.progressFill, { width: `${(done / STAGES.length) * 100}%` }]} />
          <Text style={styles.progressText}>{done} / {STAGES.length} etapów</Text>
        </View>

        {[1, 2].map((act) => (
          <View key={act} style={{ gap: 8 }}>
            <Text style={styles.actTitle}>{ACTS[act][0]}</Text>
            <Text style={styles.actSub}>{ACTS[act][1]}</Text>
            {STAGES.filter((s) => s.act === act).map((s) => {
              const c = coachById(s.coach);
              const cleared = camp.cleared.includes(s.id);
              const open = stageOpen(camp, s.id);
              const reward = s.reward && THEMES.find((t) => t.id === s.reward);
              const tries = camp.tries[s.id] || 0;
              return (
                <Pressable
                  key={s.id}
                  disabled={!open}
                  onPress={() => onPlay(s)}
                  style={({ pressed }) => [styles.stage, { borderColor: cleared ? UI.accent : open ? c.color : UI.border }, !open && { opacity: 0.45 }, pressed && { opacity: 0.7 }]}
                >
                  <View style={styles.num}><Text style={styles.numText}>{s.id}</Text></View>
                  {open ? <Avatar coach={c} size={54} /> : <View style={styles.lock}><Text style={{ fontSize: 26 }}>🔒</Text></View>}
                  <View style={{ flex: 1 }}>
                    <Text style={styles.stageTitle}>{s.title}</Text>
                    <Text style={styles.stageSub}>{c.name} · <Text style={{ color: c.color, fontWeight: '900' }}>{s.elo} Elo</Text>{tries ? ` · prób: ${tries}` : ''}</Text>
                    {reward && <Text style={styles.reward}>🎁 Nagroda: motyw planszy „{reward.icon} {reward.name}”</Text>}
                  </View>
                  <Text style={[styles.state, { color: cleared ? UI.accent : open ? UI.text : UI.muted }]}>{cleared ? '✓' : open ? 'Graj ›' : ''}</Text>
                </Pressable>
              );
            })}
          </View>
        ))}
        {done === STAGES.length && <Text style={[styles.sub, { textAlign: 'center', color: UI.gold, fontWeight: '800' }]}>👑 Pokonałeś wszystkie legendy. Szacunek!</Text>}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { padding: 16, paddingBottom: 40, alignItems: 'center' },
  inner: { width: '100%', maxWidth: 760, gap: 12 },
  back: { color: UI.accent, fontSize: 16, fontWeight: '700' },
  hero: { color: UI.text, fontSize: 30, fontWeight: '800', marginTop: 10 },
  sub: { color: UI.muted, fontSize: 14, lineHeight: 20 },
  progressBox: { height: 30, backgroundColor: UI.card2, borderRadius: 999, overflow: 'hidden', justifyContent: 'center' },
  progressFill: { position: 'absolute', left: 0, top: 0, bottom: 0, backgroundColor: UI.accentDark },
  progressText: { color: UI.text, fontWeight: '800', textAlign: 'center' },
  actTitle: { color: UI.text, fontSize: 20, fontWeight: '900', marginTop: 12 },
  actSub: { color: UI.muted, fontSize: 13, marginTop: -4 },
  stage: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: UI.card, borderRadius: 16, padding: 12, borderWidth: 2 },
  num: { width: 28, height: 28, borderRadius: 14, backgroundColor: UI.card2, alignItems: 'center', justifyContent: 'center' },
  numText: { color: UI.muted, fontWeight: '900' },
  lock: { width: 54, height: 54, borderRadius: 27, backgroundColor: UI.card2, alignItems: 'center', justifyContent: 'center' },
  stageTitle: { color: UI.text, fontSize: 16, fontWeight: '800' },
  stageSub: { color: UI.muted, fontSize: 13, marginTop: 2 },
  reward: { color: UI.gold, fontSize: 12, marginTop: 4, fontWeight: '700' },
  state: { fontSize: 16, fontWeight: '900', minWidth: 54, textAlign: 'right' },
});
