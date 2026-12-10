// Profil gracza: bilans, „Grasz jak…”, wykres rankingu online, ulubione debiuty, historia partii.
import React, { useEffect, useMemo, useState } from 'react';
import { View, Pressable, ScrollView, StyleSheet, Platform, useWindowDimensions } from 'react-native';
import Text from './TText';
import { ONLINE } from './net';
import Svg, { Path, Line, Circle, Text as SvgText } from 'react-native-svg';
import { loadHistory } from './history';
import { playStyle, FEATURES } from './style';
import { coachById } from './coaches';
import { variantById } from './chess';
import { Avatar } from './CoachesScreen';
import { UI } from './theme';
import { useAccount } from './CloudGate';

import { TOP_PAD } from './native';
const MODE = { local: '👥', bot: '🤖', coach: '🎭', trainer: '🎓', online: '🌍', friend: '🤝', campaign: '🏰', tournament: '🏆' };
const OUT = { win: ['W', UI.accent], loss: ['P', UI.danger], draw: ['R', UI.muted] };
const fmtDate = (t) => { const d = new Date(t); return `${d.getDate()}.${String(d.getMonth() + 1).padStart(2, '0')} ${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`; };

export default function Profile({ user, onBack, onOpenGame, onAchievements }) {
  const { width } = useWindowDimensions();
  const acc = useAccount();
  const pageW = Math.min(width - 32, 820);
  const [games, setGames] = useState(null);
  const [cat, setCat] = useState('blitz');
  useEffect(() => { loadHistory().then(setGames); }, []);

  const stats = useMemo(() => {
    if (!games) return null;
    const rated = games.filter((g) => g.outcome);
    const c = { win: 0, loss: 0, draw: 0 };
    rated.forEach((g) => c[g.outcome]++);
    const accs = games.filter((g) => g.accuracy != null).map((g) => g.accuracy);
    // Debiuty: osobno białymi i czarnymi.
    const op = {};
    games.forEach((g) => {
      if (!g.opening) return;
      const k = (g.myColor || 'w') + '|' + g.opening;
      op[k] = op[k] || { name: g.opening, color: g.myColor, n: 0, win: 0, loss: 0, draw: 0 };
      op[k].n++;
      if (g.outcome) op[k][g.outcome]++;
    });
    return {
      total: games.length, ...c,
      winPct: rated.length ? Math.round((c.win / rated.length) * 100) : null,
      accuracy: accs.length ? Math.round(accs.reduce((a, b) => a + b, 0) / accs.length) : null,
      openings: Object.values(op).sort((a, b) => b.n - a.n).slice(0, 6),
      style: playStyle(games),
    };
  }, [games]);

  const ratingPts = useMemo(() => (games || []).filter((g) => g.mode === 'online' && g.cat === cat && g.rating != null).reverse(), [games, cat]);

  return (
    <ScrollView contentContainerStyle={[styles.page, { paddingTop: TOP_PAD }]}>
      <View style={{ width: pageW, gap: 12 }}>
        <Pressable onPress={onBack}><Text style={styles.back}>‹ Wróć</Text></Pressable>
        {acc ? <Text noTr style={styles.hero}>👤 {acc.nick}</Text> : <Text style={styles.hero}>👤 {user ? user.username : 'Twój profil'}</Text>}
        {onAchievements && (
          <Pressable onPress={onAchievements} style={{ backgroundColor: '#221d10', borderColor: UI.gold, borderWidth: 1, borderRadius: 14, padding: 12 }}>
            <Text style={{ color: UI.gold, fontWeight: '900', fontSize: 16 }}>🏅 Osiągnięcia ›</Text>
          </Pressable>
        )}

        {!stats ? <Text style={styles.muted}>Ładuję…</Text> : (
          <>
            <View style={styles.statsRow}>
              <Stat n={stats.total} label="Partie" />
              <Stat n={stats.win} label="Wygrane" color={UI.accent} />
              <Stat n={stats.draw} label="Remisy" />
              <Stat n={stats.loss} label="Przegrane" color={UI.danger} />
              <Stat n={stats.accuracy != null ? stats.accuracy + '%' : '–'} label="Śr. celność" />
            </View>

            <StyleCard style={stats.style} />

            {ONLINE && <View style={styles.box}>
              <Text style={styles.title}>📈 Ranking online</Text>
              <View style={styles.tabs}>
                {[['bullet', 'Bullet'], ['blitz', 'Blitz'], ['rapid', 'Rapid']].map(([k, l]) => (
                  <Pressable key={k} onPress={() => setCat(k)} style={[styles.tab, cat === k && styles.tabOn]}>
                    <Text style={[styles.tabText, cat === k && { color: UI.bg }]}>{l}{user ? ` · ${user[k]}` : ''}</Text>
                  </Pressable>
                ))}
              </View>
              {ratingPts.length >= 2
                ? <RatingChart points={ratingPts} width={pageW - 28} />
                : <Text style={styles.muted}>Zagraj co najmniej 2 partie online w tym tempie, żeby zobaczyć wykres.</Text>}
            </View>}

            <View style={styles.box}>
              <Text style={styles.title}>📖 Ulubione debiuty</Text>
              {stats.openings.length ? stats.openings.map((o) => (
                <View key={o.color + o.name} style={styles.opRow}>
                  <Text style={styles.opSide}>{o.color === 'b' ? '♚' : '♔'}</Text>
                  <Text style={styles.opName} numberOfLines={1}>{o.name}</Text>
                  <Text style={styles.opCount}>{o.n}×</Text>
                  <Text style={styles.opScore}>
                    <Text style={{ color: UI.accent }}>{o.win}W</Text> · {o.draw}R · <Text style={{ color: UI.danger }}>{o.loss}P</Text>
                  </Text>
                </View>
              )) : <Text style={styles.muted}>Debiuty pojawią się po kilku partiach.</Text>}
            </View>

            <View style={styles.box}>
              <Text style={styles.title}>🕘 Historia partii</Text>
              {games.length === 0 && <Text style={styles.muted}>Nie masz jeszcze zapisanych partii. Zagraj — każda partia trafi tutaj.</Text>}
              {games.slice(0, 60).map((g) => {
                const [o, oc] = OUT[g.outcome] || ['·', UI.muted];
                return (
                  <Pressable key={g.id} onPress={() => onOpenGame(g)} style={({ pressed }) => [styles.gameRow, pressed && { opacity: 0.6 }]}>
                    <View style={[styles.outBadge, { backgroundColor: oc + '33', borderColor: oc }]}><Text style={[styles.outText, { color: oc }]}>{o}</Text></View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.gameTitle} numberOfLines={1}>
                        {MODE[g.mode]} {g.opponent}{g.opponentElo ? ` (${g.opponentElo})` : ''} · {g.result}
                        {g.variant && g.variant !== 'standard' ? ` · ${variantById(g.variant).icon} ${variantById(g.variant).name}` : ''}
                      </Text>
                      <Text style={styles.gameSub} numberOfLines={1}>
                        {fmtDate(g.date)} · {Math.ceil(g.moves.length / 2)} ruchów{g.opening ? ' · ' + g.opening : ''}
                      </Text>
                    </View>
                    <View style={{ alignItems: 'flex-end' }}>
                      {g.accuracy != null && <Text style={styles.acc}>{g.accuracy}%</Text>}
                      {g.change != null && <Text style={{ color: g.change >= 0 ? UI.accent : UI.danger, fontWeight: '800', fontSize: 12 }}>{g.change >= 0 ? '+' : ''}{g.change}</Text>}
                      <Text style={styles.analyzeLink}>Analiza ›</Text>
                    </View>
                  </Pressable>
                );
              })}
            </View>
          </>
        )}
      </View>
    </ScrollView>
  );
}

function Stat({ n, label, color }) {
  return (
    <View style={styles.stat}>
      <Text style={[styles.statNum, color && { color }]}>{n}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

// „Grasz jak…” — najbliższa postać + Twoje cechy stylu.
function StyleCard({ style }) {
  if (!style || style.needed) {
    return (
      <View style={styles.box}>
        <Text style={styles.title}>🎭 Grasz jak…</Text>
        <Text style={styles.muted}>Zagraj jeszcze {style ? style.needed : 3} {style && style.needed === 1 ? 'partię' : 'partie'} (co najmniej 10 ruchów), a sprawdzimy, do której postaci pasuje Twój styl.</Text>
      </View>
    );
  }
  return (
    <View style={[styles.box, { borderColor: style.coach.color + '99' }]}>
      <Text style={styles.title}>🎭 Grasz jak…</Text>
      <View style={{ flexDirection: 'row', gap: 14, alignItems: 'center' }}>
        <Avatar coach={style.coach} size={84} mood="happy" />
        <View style={{ flex: 1 }}>
          <Text style={[styles.styleName, { color: style.coach.color }]}>{style.coach.name}</Text>
          <Text style={styles.text}>Podobieństwo: <Text style={{ fontWeight: '900' }}>{style.similarity}%</Text> (z {style.games} partii)</Text>
          <Text style={[styles.muted, { marginTop: 4 }]}>Bo {style.why.join(' i ')}.</Text>
        </View>
      </View>
      <View style={{ gap: 6, marginTop: 12 }}>
        {FEATURES.map(({ key, name }) => {
          const v = style.mine[key];
          return (
            <View key={key} style={styles.featRow}>
              <Text style={styles.featName}>{name}</Text>
              <View style={styles.featTrack}>
                {v != null && <View style={[styles.featFill, { width: `${Math.max(3, Math.round(v * 100))}%` }]} />}
              </View>
              <Text style={styles.featVal}>{v != null ? Math.round(v * 100) : '–'}</Text>
            </View>
          );
        })}
      </View>
      <Text style={[styles.muted, { marginTop: 10 }]}>
        Dalej: {style.ranking.slice(1, 4).map((r) => `${r.coach.name} ${r.similarity}%`).join(' · ')}
      </Text>
    </View>
  );
}

// Wykres rankingu: jedna linia, kropki przy partiach, dotknięcie/najechanie pokazuje szczegóły.
function RatingChart({ points, width }) {
  const [hover, setHover] = useState(points.length - 1);
  const h = 180, padL = 40, padR = 12, padT = 14, padB = 22;
  const vals = points.map((p) => p.rating);
  let lo = Math.min(...vals), hi = Math.max(...vals);
  if (hi - lo < 40) { lo -= 20; hi += 20; }
  const step = Math.max(10, Math.ceil((hi - lo) / 3 / 10) * 10);
  lo = Math.floor(lo / step) * step; hi = Math.ceil(hi / step) * step;
  const pw = width - padL - padR, ph = h - padT - padB;
  const x = (i) => padL + (points.length === 1 ? pw / 2 : (i / (points.length - 1)) * pw);
  const y = (v) => padT + (1 - (v - lo) / (hi - lo)) * ph;
  const d = points.map((p, i) => `${i ? 'L' : 'M'}${x(i)} ${y(p.rating)}`).join(' ');
  const ticks = [];
  for (let v = lo; v <= hi; v += step) ticks.push(v);
  const cur = points[hover];
  const colW = pw / Math.max(1, points.length - 1);
  return (
    <View>
      <View style={styles.tooltip}>
        <Text style={styles.tooltipMain}>{cur.rating}</Text>
        <Text style={styles.tooltipSub}>
          {fmtDate(cur.date)} · vs {cur.opponent} · <Text style={{ color: cur.change >= 0 ? UI.accent : UI.danger }}>{cur.change >= 0 ? '+' : ''}{cur.change}</Text>
        </Text>
      </View>
      <View style={{ width, height: h }}>
        <Svg width={width} height={h}>
          {ticks.map((v) => (
            <React.Fragment key={v}>
              <Line x1={padL} x2={width - padR} y1={y(v)} y2={y(v)} stroke={UI.border} strokeWidth="1" />
              <SvgText x={padL - 6} y={y(v) + 4} fill={UI.muted} fontSize="11" textAnchor="end">{v}</SvgText>
            </React.Fragment>
          ))}
          <Line x1={x(hover)} x2={x(hover)} y1={padT} y2={padT + ph} stroke={UI.muted} strokeWidth="1" strokeDasharray="3 3" />
          <Path d={d} stroke={UI.accent} strokeWidth="2" fill="none" strokeLinejoin="round" strokeLinecap="round" />
          {points.length <= 40 && points.map((p, i) => <Circle key={i} cx={x(i)} cy={y(p.rating)} r="3" fill={UI.accent} />)}
          <Circle cx={x(hover)} cy={y(cur.rating)} r="5" fill={UI.accent} stroke={UI.card} strokeWidth="2" />
          <SvgText x={padL} y={h - 4} fill={UI.muted} fontSize="11">{fmtDate(points[0].date)}</SvgText>
          <SvgText x={width - padR} y={h - 4} fill={UI.muted} fontSize="11" textAnchor="end">{fmtDate(points[points.length - 1].date)}</SvgText>
        </Svg>
        {/* Strefy dotyku większe niż kropki: cały pas wykresu wokół każdej partii. */}
        {points.map((_, i) => (
          <Pressable
            key={i}
            onPress={() => setHover(i)}
            onHoverIn={() => setHover(i)}
            style={{ position: 'absolute', top: 0, height: h, left: Math.max(0, x(i) - colW / 2), width: points.length === 1 ? width : colW }}
          />
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { padding: 16, paddingBottom: 48, alignItems: 'center' },
  back: { color: UI.accent, fontSize: 16, fontWeight: '700' },
  hero: { color: UI.text, fontSize: 30, fontWeight: '800', marginTop: 6 },
  muted: { color: UI.muted, fontSize: 13, lineHeight: 19 },
  text: { color: UI.text, fontSize: 14 },
  box: { backgroundColor: UI.card, borderRadius: 16, padding: 14, borderWidth: 1, borderColor: UI.border },
  title: { color: UI.text, fontWeight: '800', fontSize: 17, marginBottom: 10 },
  statsRow: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  stat: { flexGrow: 1, flexBasis: 90, backgroundColor: UI.card, borderRadius: 14, padding: 12, alignItems: 'center', borderWidth: 1, borderColor: UI.border },
  statNum: { color: UI.text, fontSize: 24, fontWeight: '900' },
  statLabel: { color: UI.muted, fontSize: 12 },
  styleName: { fontSize: 22, fontWeight: '900' },
  featRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  featName: { color: UI.text, width: 120, fontSize: 13 },
  featTrack: { flex: 1, height: 8, borderRadius: 4, backgroundColor: UI.card2, overflow: 'hidden' },
  featFill: { height: 8, borderRadius: 4, backgroundColor: UI.blue },
  featVal: { color: UI.text, width: 30, textAlign: 'right', fontSize: 12, fontWeight: '700' },
  tabs: { flexDirection: 'row', gap: 8, marginBottom: 10 },
  tab: { backgroundColor: UI.card2, borderRadius: 10, paddingVertical: 7, paddingHorizontal: 12 },
  tabOn: { backgroundColor: UI.accent },
  tabText: { color: UI.text, fontWeight: '800', fontSize: 13 },
  tooltip: { flexDirection: 'row', alignItems: 'baseline', gap: 10, marginBottom: 4 },
  tooltipMain: { color: UI.text, fontSize: 22, fontWeight: '900' },
  tooltipSub: { color: UI.muted, fontSize: 12 },
  opRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 7, borderTopWidth: 1, borderTopColor: UI.border },
  opSide: { color: UI.text, fontSize: 16, width: 20 },
  opName: { color: UI.text, flex: 1, fontWeight: '700' },
  opCount: { color: UI.muted, width: 34, textAlign: 'right' },
  opScore: { color: UI.muted, width: 110, textAlign: 'right', fontSize: 12 },
  gameRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 9, borderTopWidth: 1, borderTopColor: UI.border },
  outBadge: { width: 30, height: 30, borderRadius: 15, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  outText: { fontWeight: '900' },
  gameTitle: { color: UI.text, fontWeight: '700' },
  gameSub: { color: UI.muted, fontSize: 12 },
  acc: { color: UI.text, fontWeight: '800', fontSize: 13 },
  analyzeLink: { color: UI.blue, fontSize: 12, fontWeight: '700' },
});
