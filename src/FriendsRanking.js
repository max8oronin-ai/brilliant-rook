// Ranking znajomych: Ty i każdy, z kim grałeś przez link (supabase/games.sql → friends_ranking).
import React, { useEffect, useState } from 'react';
import { View, Pressable, ScrollView, StyleSheet, ActivityIndicator } from 'react-native';
import Text from './TText';
import { rpc } from './cloud';
import { useAccount } from './CloudGate';
import { UI } from './theme';
import { getLang } from './i18n';
import { TOP_PAD } from './native';

const MEDALS = ['🥇', '🥈', '🥉'];
// Skróty: wygrane, remisy, przegrane (jedna litera — słownik ich nie tłumaczy).
const ABBR = { pl: ['W', 'R', 'P'], en: ['W', 'D', 'L'], ru: ['В', 'Н', 'П'] };
const wdl = (a) => { const k = ABBR[getLang()] || ABBR.en; return a.map((n, i) => n + ' ' + k[i]).join(' · '); };
const pts = (n) => String(Number(n)).replace('.5', '½').replace(/^0½$/, '½');

export default function FriendsRanking({ onBack, onPlay }) {
  const acc = useAccount();
  const [rows, setRows] = useState(null);
  const [error, setError] = useState('');
  const load = () => { setError(''); rpc('friends_ranking', {}).then(setRows).catch((e) => setError(e.message)); };
  useEffect(load, []);
  const alone = rows && rows.length <= 1;

  return (
    <ScrollView contentContainerStyle={[styles.page, { paddingTop: TOP_PAD }]}>
      <View style={styles.inner}>
        <Pressable onPress={onBack}><Text style={styles.back}>‹ Wróć</Text></Pressable>
        <Text style={styles.hero}>🏆 Ranking znajomych</Text>
        <Text style={styles.muted}>Ty i wszyscy, z którymi grałeś przez link. Wygrana to 1 punkt, remis ½. Liczą się wszystkie partie Twoich znajomych ze znajomymi.</Text>

        <View style={styles.card}>
          {!!error && (
            <>
              <Text style={styles.error}>{error}</Text>
              <Pressable onPress={load}><Text style={styles.link}>Spróbuj ponownie</Text></Pressable>
            </>
          )}
          {!rows && !error && <ActivityIndicator color={UI.accent} />}
          {rows && rows.map((r, i) => (
            <View key={i} style={[styles.row, i % 2 === 1 && { backgroundColor: UI.card2 }, r.me && styles.meRow]}>
              <Text noTr style={styles.place}>{MEDALS[i] || `${i + 1}.`}</Text>
              <View style={{ flex: 1 }}>
                {r.me
                  ? <Text style={styles.name} numberOfLines={1}>{`${(acc && acc.nick) || r.name || ''} (Ty)`}</Text>
                  : <Text noTr style={styles.name} numberOfLines={1}>{r.name}</Text>}
                <Text noTr style={styles.small}>{wdl([r.w, r.d, r.l])}</Text>
                {r.vs && <Text style={styles.vs}><Text>Ty z nim:</Text><Text noTr>{' ' + wdl(r.vs)}</Text></Text>}
              </View>
              <View style={{ alignItems: 'flex-end' }}>
                <Text noTr style={styles.pts}>{pts(r.pts)}</Text>
                <Text style={styles.small}>{`${r.games} partii`}</Text>
              </View>
            </View>
          ))}
          {alone && <Text style={[styles.muted, { textAlign: 'center', marginTop: 8 }]}>Nie masz jeszcze rywali. Zaproś kogoś do partii!</Text>}
        </View>
        <Pressable onPress={onPlay} style={styles.btn}><Text style={styles.btnText}>🤝 Zagraj ze znajomym</Text></Pressable>
        <Text style={styles.muted}>W = wygrane, R = remisy, P = przegrane. Partie anulowane się nie liczą.</Text>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { padding: 16, paddingBottom: 40, alignItems: 'center' },
  inner: { width: '100%', maxWidth: 620, gap: 12 },
  back: { color: UI.accent, fontSize: 16, fontWeight: '700' },
  hero: { color: UI.text, fontSize: 30, fontWeight: '800', marginTop: 10 },
  muted: { color: UI.muted, fontSize: 13, lineHeight: 19 },
  card: { backgroundColor: UI.card, borderRadius: 16, padding: 8, borderWidth: 1, borderColor: UI.border, gap: 2 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 10, borderRadius: 12 },
  meRow: { backgroundColor: UI.accentDark },
  place: { width: 34, fontSize: 20, fontWeight: '900', color: UI.muted, textAlign: 'center' },
  name: { color: UI.text, fontSize: 16, fontWeight: '800' },
  small: { color: UI.muted, fontSize: 12 },
  vs: { color: UI.gold, fontSize: 12, fontWeight: '700' },
  pts: { color: UI.text, fontSize: 22, fontWeight: '900' },
  error: { color: UI.danger, fontWeight: '700', padding: 8 },
  link: { color: UI.accent, fontWeight: '700', padding: 8 },
  btn: { backgroundColor: UI.accent, borderRadius: 14, paddingVertical: 15, alignItems: 'center' },
  btnText: { color: UI.bg, fontSize: 16, fontWeight: '800' },
});
