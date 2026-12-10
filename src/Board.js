import React, { useEffect, useRef, useState } from 'react';
import { View, Animated, PanResponder, Platform, StyleSheet } from 'react-native';
import Text from './TText';
import Svg, { Path, Circle, G } from 'react-native-svg';
import Piece from './Pieces';
import { FILES, HILL } from './chess';

const NATIVE = Platform.OS !== 'web';
const DRAG_THRESHOLD = 6;

function AnimatedPiece({ piece, x, y, size, dragging, dragXY, dropRef, pieceSet }) {
  const pos = useRef(new Animated.ValueXY({ x, y })).current;
  const lift = useRef(new Animated.Value(1)).current;
  const wasDragging = useRef(false);

  // Po puszczeniu bierki: startuje z miejsca upuszczenia i płynnie dojeżdża na pole.
  useEffect(() => {
    if (wasDragging.current && !dragging && dropRef.current) {
      pos.setValue(dropRef.current);
      Animated.timing(pos, { toValue: { x, y }, duration: 110, useNativeDriver: NATIVE }).start();
    }
    Animated.spring(lift, { toValue: dragging ? 1.18 : 1, useNativeDriver: NATIVE, speed: 30 }).start();
    wasDragging.current = dragging;
  }, [dragging]);

  useEffect(() => {
    if (dragging) return;
    Animated.timing(pos, { toValue: { x, y }, duration: 190, useNativeDriver: NATIVE }).start();
  }, [x, y]);

  const translate = dragging ? dragXY.getTranslateTransform() : pos.getTranslateTransform();
  return (
    <Animated.View
      style={{
        position: 'absolute',
        width: size,
        height: size,
        zIndex: dragging ? 10 : 1,
        transform: [...translate, { scale: lift }],
      }}
    >
      <Piece type={piece.t} color={piece.c} size={size} set={pieceSet} />
    </Animated.View>
  );
}

// Stały „losowy” szum (ten sam wzór przy każdym rysowaniu).
const rnd = (i, k) => { const v = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453; return v - Math.floor(v); };

// Połysk i delikatna faktura pól zależna od motywu (drewno, szron, magia, pergamin, burza).
const Texture = React.memo(function Texture({ theme, sq, inner }) {
  const items = [];
  for (let i = 0; i < 64; i++) {
    const x = (i & 7) * sq, y = (i >> 3) * sq;
    const light = ((i >> 3) + (i & 7)) % 2 === 0;
    if (theme.sheen) items.push(<Path key={'s' + i} d={`M${x} ${y} L${x + sq} ${y} L${x} ${y + sq} Z`} fill="rgba(255,255,255,0.05)" />);
    if (theme.texture === 'wood') {
      // Słoje drewna: kilka falistych linii wzdłuż pola.
      for (let k = 0; k < 3; k++) {
        const yy = y + sq * (0.2 + 0.3 * k + rnd(i, k) * 0.12), a = sq * (0.04 + rnd(i, k + 5) * 0.05);
        items.push(<Path key={`w${i}-${k}`} d={`M${x} ${yy} C${x + sq * 0.3} ${yy - a} ${x + sq * 0.6} ${yy + a} ${x + sq} ${yy}`} stroke={light ? 'rgba(140,80,30,0.16)' : 'rgba(60,25,5,0.22)'} strokeWidth={Math.max(0.6, sq * 0.012)} fill="none" />);
      }
    } else if (theme.texture === 'frost' && rnd(i, 1) < 0.35) {
      // Szron: małe kryształki śniegu.
      const cx = x + sq * (0.2 + rnd(i, 2) * 0.6), cy = y + sq * (0.2 + rnd(i, 3) * 0.6), r = sq * (0.06 + rnd(i, 4) * 0.06);
      const d = [0, 60, 120].map((deg) => { const t = (deg * Math.PI) / 180; return `M${cx - Math.cos(t) * r} ${cy - Math.sin(t) * r} L${cx + Math.cos(t) * r} ${cy + Math.sin(t) * r}`; }).join(' ');
      items.push(<Path key={'f' + i} d={d} stroke={light ? 'rgba(120,180,230,0.45)' : 'rgba(235,248,255,0.4)'} strokeWidth={Math.max(0.6, sq * 0.015)} strokeLinecap="round" />);
    } else if (theme.texture === 'magic') {
      // Magia: fioletowa mgiełka i iskierki.
      if (rnd(i, 1) < 0.3) items.push(<Circle key={'m' + i} cx={x + sq * rnd(i, 2)} cy={y + sq * rnd(i, 3)} r={sq * (0.35 + rnd(i, 4) * 0.4)} fill="rgba(180,90,255,0.09)" />);
      if (rnd(i, 5) < 0.25) {
        const cx = x + sq * (0.15 + rnd(i, 6) * 0.7), cy = y + sq * (0.15 + rnd(i, 7) * 0.7), r = sq * 0.05;
        items.push(<Path key={'ms' + i} d={`M${cx} ${cy - r * 2} L${cx + r * 0.5} ${cy - r * 0.5} L${cx + r * 2} ${cy} L${cx + r * 0.5} ${cy + r * 0.5} L${cx} ${cy + r * 2} L${cx - r * 0.5} ${cy + r * 0.5} L${cx - r * 2} ${cy} L${cx - r * 0.5} ${cy - r * 0.5} Z`} fill="rgba(240,190,255,0.5)" />);
      }
    } else if (theme.texture === 'parchment') {
      // Pergamin: drobne plamki i przetarcia.
      for (let k = 0; k < 3; k++) {
        items.push(<Circle key={`p${i}-${k}`} cx={x + sq * rnd(i, k * 3)} cy={y + sq * rnd(i, k * 3 + 1)} r={sq * (0.04 + rnd(i, k * 3 + 2) * 0.1)} fill={light ? 'rgba(150,90,30,0.08)' : 'rgba(40,5,0,0.12)'} />);
      }
    }
  }
  if (theme.texture === 'storm') {
    // Burza: ukośne smugi deszczu i jedna blada błyskawica.
    for (let k = 0; k < 26; k++) {
      const x0 = rnd(k, 1) * inner * 1.2, y0 = rnd(k, 2) * inner, len = inner * (0.06 + rnd(k, 3) * 0.08);
      items.push(<Path key={'r' + k} d={`M${x0} ${y0} L${x0 - len * 0.35} ${y0 + len}`} stroke="rgba(190,230,255,0.18)" strokeWidth={Math.max(0.6, sq * 0.014)} strokeLinecap="round" />);
    }
    const s = inner / 8;
    items.push(<Path key="bolt" d={`M${s * 5.6} 0 L${s * 4.7} ${s * 2.2} L${s * 5.3} ${s * 2.3} L${s * 4.2} ${s * 4.6} L${s * 4.9} ${s * 4.6} L${s * 3.8} ${s * 7}`} stroke="rgba(170,225,255,0.13)" strokeWidth={s * 0.09} fill="none" strokeLinejoin="round" />);
  }
  return (
    <Svg width={inner} height={inner} style={StyleSheet.absoluteFill} pointerEvents="none">
      {items}
    </Svg>
  );
});

// Ozdoby w rogach ramki zależne od stylu (kształty w układzie -1..1).
const ORN = {
  diamond: (f, s) => [
    <Path key="a" d="M0 -1 L0.75 0 L0 1 L-0.75 0 Z" fill={f} stroke={s} strokeWidth="0.12" />,
    <Path key="b" d="M0 -0.6 L0.3 0 L0 0 Z" fill="rgba(255,255,255,0.6)" />,
  ],
  crown: (f, s) => [
    <Path key="a" d="M-1 0.6 L-1 -0.55 L-0.5 0 L0 -0.9 L0.5 0 L1 -0.55 L1 0.6 Z" fill={f} stroke={s} strokeWidth="0.12" strokeLinejoin="round" />,
    <Circle key="b" cx="0" cy="0.2" r="0.17" fill="#c8322a" />,
  ],
  snow: (f, s) => [
    <Path key="a" d="M0 -1 L0 1 M-0.87 -0.5 L0.87 0.5 M-0.87 0.5 L0.87 -0.5 M-0.25 -0.8 L0 -0.55 L0.25 -0.8 M-0.25 0.8 L0 0.55 L0.25 0.8 M-0.82 -0.18 L-0.48 -0.28 L-0.58 -0.62 M0.82 0.18 L0.48 0.28 L0.58 0.62 M-0.82 0.18 L-0.48 0.28 L-0.58 0.62 M0.82 -0.18 L0.48 -0.28 L0.58 -0.62" stroke={s} strokeWidth="0.34" strokeLinecap="round" fill="none" />,
    <Path key="b" d="M0 -1 L0 1 M-0.87 -0.5 L0.87 0.5 M-0.87 0.5 L0.87 -0.5 M-0.25 -0.8 L0 -0.55 L0.25 -0.8 M-0.25 0.8 L0 0.55 L0.25 0.8 M-0.82 -0.18 L-0.48 -0.28 L-0.58 -0.62 M0.82 0.18 L0.48 0.28 L0.58 0.62 M-0.82 0.18 L-0.48 0.28 L-0.58 0.62 M0.82 -0.18 L0.48 -0.28 L0.58 -0.62" stroke={f} strokeWidth="0.16" strokeLinecap="round" fill="none" />,
  ],
  star: (f, s) => [
    <Path key="a" d="M0 -1 L0.26 -0.26 L1 0 L0.26 0.26 L0 1 L-0.26 0.26 L-1 0 L-0.26 -0.26 Z" fill={f} stroke={s} strokeWidth="0.1" />,
    <Circle key="b" cx="0" cy="0" r="0.16" fill="#ffffff" />,
  ],
  shield: (f, s) => [
    <Path key="a" d="M-0.8 -0.9 L0.8 -0.9 L0.8 0 Q0.8 0.7 0 1 Q-0.8 0.7 -0.8 0 Z" fill={f} stroke={s} strokeWidth="0.14" />,
    <Path key="b" d="M0 -0.7 L0 0.75 M-0.55 -0.2 L0.55 -0.2" stroke="#f0c050" strokeWidth="0.2" strokeLinecap="round" />,
  ],
  bolt: (f, s) => [
    <Path key="a" d="M0.25 -1 L-0.6 0.15 L-0.05 0.15 L-0.3 1 L0.62 -0.22 L0.08 -0.22 Z" fill={f} stroke={s} strokeWidth="0.12" strokeLinejoin="round" />,
  ],
  leaf: (f, s) => [
    <Path key="a" d="M-0.8 0.8 Q-0.95 -0.6 0.85 -0.85 Q0.75 0.7 -0.8 0.8 Z" fill={f} stroke={s} strokeWidth="0.12" />,
    <Path key="b" d="M-0.7 0.7 Q0 0 0.6 -0.6" stroke={s} strokeWidth="0.1" fill="none" />,
  ],
};

function CornerOrnaments({ kind, color, edge, size, r }) {
  const draw = ORN[kind];
  if (!draw) return null;
  const pts = [[r * 0.55, r * 0.55], [size - r * 0.55, r * 0.55], [r * 0.55, size - r * 0.55], [size - r * 0.55, size - r * 0.55]];
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { zIndex: 5 }]}>
      <Svg width={size} height={size}>
        {pts.map(([x, y], i) => (
          <G key={i} transform={`translate(${x} ${y}) scale(${r})`}>{draw(color, edge)}</G>
        ))}
      </Svg>
    </View>
  );
}

/**
 * Plansza obsługuje:
 *  - kliknięcie / tapnięcie (zaznacz bierkę, potem pole docelowe)
 *  - przeciąganie bierki palcem lub myszką
 * Zdarzenia: onDown(sq) -> true jeśli bierkę można podnieść, onTap(sq, picked), onDrop(from, to)
 */
// Znaczek oceny ruchu: „wyskakuje” na planszę (sprężynka) przy każdym nowym ruchu.
function BadgePop({ style, children }) {
  const s = useRef(new Animated.Value(0)).current;
  useEffect(() => { Animated.spring(s, { toValue: 1, friction: 5, tension: 160, useNativeDriver: Platform.OS !== 'web' }).start(); }, []);
  return <Animated.View style={[style, { transform: [{ scale: s }] }]}>{children}</Animated.View>;
}

// Mgła wojny: ukryte pola przykryte ciemnymi chmurami (z kilkoma jaśniejszymi kłębami).
function FogLayer({ fog, sq, toXY }) {
  const cells = [];
  for (let i = 0; i < 64; i++) {
    if (fog.has(i)) continue;
    const { x, y } = toXY(i);
    cells.push(
      <G key={i} transform={`translate(${x} ${y})`}>
        <Path d={`M0 0H${sq}V${sq}H0Z`} fill="#1a1f2b" opacity={0.93} />
        <Circle cx={sq * 0.3} cy={sq * 0.62} r={sq * 0.2} fill="#3a4357" opacity={0.55} />
        <Circle cx={sq * 0.55} cy={sq * 0.5} r={sq * 0.24} fill="#3a4357" opacity={0.5} />
        <Circle cx={sq * 0.76} cy={sq * 0.64} r={sq * 0.17} fill="#3a4357" opacity={0.55} />
        <Path d={`M${sq * 0.12} ${sq * 0.74}H${sq * 0.9}`} stroke="#4a5570" strokeWidth={sq * 0.05} strokeLinecap="round" opacity={0.5} />
      </G>
    );
  }
  return <Svg width={sq * 8} height={sq * 8} style={StyleSheet.absoluteFill} pointerEvents="none">{cells}</Svg>;
}

// Strzałka (podpowiedź trenera / najlepszy ruch w analizie).
function Arrows({ arrows, sq, center }) {
  if (!arrows || !arrows.length) return null;
  return (
    <Svg width={sq * 8} height={sq * 8} style={StyleSheet.absoluteFill} pointerEvents="none">
      {arrows.map((a, i) => {
        const p1 = center(a.from), p2 = center(a.to);
        const dx = p2.x - p1.x, dy = p2.y - p1.y;
        const len = Math.hypot(dx, dy) || 1;
        const ux = dx / len, uy = dy / len;
        const head = sq * 0.42, w = sq * 0.13;
        const sx = p1.x + ux * sq * 0.25, sy = p1.y + uy * sq * 0.25;
        const bx = p2.x - ux * head, by = p2.y - uy * head;
        const nx = -uy, ny = ux;
        const d = [
          `M${sx + nx * w / 2} ${sy + ny * w / 2}`,
          `L${bx + nx * w / 2} ${by + ny * w / 2}`,
          `L${bx + nx * head * 0.6} ${by + ny * head * 0.6}`,
          `L${p2.x} ${p2.y}`,
          `L${bx - nx * head * 0.6} ${by - ny * head * 0.6}`,
          `L${bx - nx * w / 2} ${by - ny * w / 2}`,
          `L${sx - nx * w / 2} ${sy - ny * w / 2}`,
          'Z',
        ].join(' ');
        return <Path key={i} d={d} fill={a.color || 'rgba(60,170,255,0.85)'} />;
      })}
    </Svg>
  );
}

// fog — mgła wojny: Set widocznych pól (null = widać wszystko).
export default function Board({ state, size, flipped, selected, targets, lastMove, checkSq, theme, onDown, onTap, onDrop, arrows, readOnly, badge, premove, pieceSet, marks, fog }) {
  // Motyw z ramką: współrzędne na zewnątrz (cyfry po lewej, litery na dole), plansza w ciemnej ramce.
  const outer = !!theme.outer;
  const pad = outer ? Math.round(size * 0.045) : 0;
  const fw = outer ? Math.max(3, Math.round(size * 0.008)) : 0;
  const inner = size - pad - 2 * fw;
  const sq = inner / 8;
  const [dragSq, setDragSq] = useState(-1);
  const [hoverSq, setHoverSq] = useState(-1);
  const dragXY = useRef(new Animated.ValueXY()).current;
  const dropRef = useRef(null);
  const g = useRef({}).current; // stan gestu
  const props = useRef({});
  props.current = { sq, flipped, onDown, onTap, onDrop };

  const toXY = (i) => {
    let r = i >> 3, c = i & 7;
    if (flipped) { r = 7 - r; c = 7 - c; }
    return { x: c * sq, y: r * sq, r, c };
  };

  const squareAt = (x, y) => {
    const { sq: s, flipped: f } = props.current;
    let c = Math.floor(x / s), r = Math.floor(y / s);
    if (c < 0 || c > 7 || r < 0 || r > 7) return -1;
    if (f) { r = 7 - r; c = 7 - c; }
    return r * 8 + c;
  };

  const responder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: (e) => {
        const { locationX, locationY } = e.nativeEvent;
        g.x0 = locationX;
        g.y0 = locationY;
        g.from = squareAt(locationX, locationY);
        g.moved = false;
        g.picked = g.from >= 0 && props.current.onDown(g.from);
      },
      onPanResponderMove: (e, gs) => {
        if (!g.picked) return;
        const s = props.current.sq;
        if (!g.moved && Math.hypot(gs.dx, gs.dy) < DRAG_THRESHOLD) return;
        const x = g.x0 + gs.dx, y = g.y0 + gs.dy;
        if (!g.moved) { g.moved = true; setDragSq(g.from); }
        dragXY.setValue({ x: x - s / 2, y: y - s / 2 });
        const h = squareAt(x, y);
        if (h !== g.hover) { g.hover = h; setHoverSq(h); }
      },
      onPanResponderRelease: (e, gs) => {
        const s = props.current.sq;
        if (g.moved) {
          const x = g.x0 + gs.dx, y = g.y0 + gs.dy;
          dropRef.current = { x: x - s / 2, y: y - s / 2 };
          const to = squareAt(x, y);
          setDragSq(-1);
          setHoverSq(-1);
          g.hover = -1;
          if (to >= 0 && to !== g.from) props.current.onDrop(g.from, to);
        } else if (g.from >= 0) {
          props.current.onTap(g.from, g.picked);
        }
      },
      onPanResponderTerminate: () => {
        setDragSq(-1);
        setHoverSq(-1);
        g.hover = -1;
      },
    })
  ).current;

  const targetMap = new Map(targets.map((m) => [m.to, m]));

  const squares = [];
  for (let i = 0; i < 64; i++) {
    const { x, y, r, c } = toXY(i);
    const light = ((i >> 3) + (i & 7)) % 2 === 0;
    const isLast = lastMove && (lastMove.from === i || lastMove.to === i);
    const target = targetMap.get(i);
    const coordColor = light ? theme.dark : theme.light;
    squares.push(
      <View key={i} style={{ position: 'absolute', left: x, top: y, width: sq, height: sq, backgroundColor: light ? theme.light : theme.dark }}>
        {state.variant === 'koth' && HILL.includes(i) && (
          // Król Wzgórza: złote „wzgórze” na środku planszy.
          <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(245, 196, 81, 0.28)', borderWidth: Math.max(1, sq * 0.03), borderColor: 'rgba(245, 196, 81, 0.7)' }]} />
        )}
        {(isLast || selected === i) && (
          <View style={[StyleSheet.absoluteFill, { backgroundColor: selected === i ? theme.sel : theme.last }]} />
        )}
        {premove && (premove.from === i || premove.to === i) && (
          <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(214, 64, 64, 0.5)' }]} />
        )}
        {marks && marks[i] && (
          // Znaczki na polach (np. gwiazdki do zebrania w lekcjach).
          <View style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center' }]}>
            <Text style={{ fontSize: sq * 0.5 }}>{marks[i]}</Text>
          </View>
        )}
        {checkSq === i && (
          <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(240,50,50,0.6)', borderRadius: sq / 2.4 }]} />
        )}
        {hoverSq === i && dragSq >= 0 && (
          <View style={[StyleSheet.absoluteFill, { borderWidth: sq * 0.06, borderColor: 'rgba(255,255,255,0.75)' }]} />
        )}
        {!outer && c === 0 && (
          <Text style={[styles.coord, { color: coordColor, top: 2, left: 4, fontSize: sq * 0.18 }]}>{8 - (i >> 3)}</Text>
        )}
        {!outer && r === 7 && (
          <Text style={[styles.coord, { color: coordColor, bottom: 1, right: 4, fontSize: sq * 0.18 }]}>{FILES[i & 7]}</Text>
        )}
        {target && (state.board[i] || target.flag === 'ep' ? (
          <View style={[StyleSheet.absoluteFill, { borderRadius: sq / 2, borderWidth: sq * 0.08, borderColor: 'rgba(0,0,0,0.22)' }]} />
        ) : (
          <View style={styles.center}>
            <View style={{ width: sq * 0.3, height: sq * 0.3, borderRadius: sq, backgroundColor: 'rgba(0,0,0,0.22)' }} />
          </View>
        ))}
      </View>
    );
  }

  let badgeView = null;
  if (badge) {
    const { x, y } = toXY(badge.sq);
    const d = Math.max(22, sq * 0.5);
    badgeView = (
      <BadgePop
        key={badge.key != null ? badge.key : badge.sq}
        style={[
          styles.badge,
          { left: Math.min(x + sq - d * 0.72, inner - d), top: Math.max(y - d * 0.28, 0), width: d, height: d, borderRadius: d / 2, backgroundColor: badge.color, borderWidth: Math.max(1.5, d * 0.08) },
        ]}
      >
        <Text style={{ color: '#fff', fontWeight: '900', fontSize: d * (badge.icon.length > 1 ? 0.42 : 0.55), letterSpacing: -1 }}>{badge.icon}</Text>
      </BadgePop>
    );
  }

  const boardView = (
    <View style={[styles.board, { width: inner, height: inner }, outer && { borderRadius: 6, elevation: 0, shadowOpacity: 0 }]}>
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        {squares}
        {(theme.sheen || theme.texture) && <Texture theme={theme} sq={sq} inner={inner} />}
        {fog && <FogLayer fog={fog} sq={sq} toXY={toXY} />}
        {state.board.map((p, i) => {
          if (!p || (fog && !fog.has(i))) return null;
          const { x, y } = toXY(i);
          return (
            <AnimatedPiece key={p.id} piece={p} x={x} y={y} size={sq} dragging={dragSq === i} dragXY={dragXY} dropRef={dropRef} pieceSet={pieceSet} />
          );
        })}
        <Arrows arrows={arrows} sq={sq} center={(i) => { const { x, y } = toXY(i); return { x: x + sq / 2, y: y + sq / 2 }; }} />
        {badgeView}
      </View>
      {/* Przezroczysta warstwa na wierzchu łapie dotyk/mysz — współrzędne zawsze względem planszy. */}
      {!readOnly && <View {...responder.panHandlers} style={[StyleSheet.absoluteFill, styles.touch]} />}
    </View>
  );

  if (!outer) return boardView;
  const label = { position: 'absolute', color: theme.coord, fontWeight: '800', fontSize: Math.max(10, pad * 0.62), textAlign: 'center' };
  return (
    <View style={{ width: size, height: size }}>
      <View style={[styles.frame, { left: pad, top: 0, width: inner + 2 * fw, height: inner + 2 * fw, padding: fw, backgroundColor: theme.frame }, theme.glow && { shadowColor: theme.glow, shadowOpacity: 0.75, shadowRadius: Math.max(10, size * 0.035), shadowOffset: { width: 0, height: 0 }, borderWidth: 1, borderColor: theme.glow + '99' }]}>
        {boardView}
        {theme.deco && <CornerOrnaments kind={theme.deco} color={theme.decoColor} edge={theme.frame} size={inner + 2 * fw} r={Math.max(5, sq * 0.2)} />}
      </View>
      {Array.from({ length: 8 }, (_, k) => (
        <Text key={'r' + k} style={[label, { left: 0, width: pad, top: fw + k * sq + sq / 2 - pad * 0.45 }]}>{flipped ? k + 1 : 8 - k}</Text>
      ))}
      {Array.from({ length: 8 }, (_, k) => (
        <Text key={'f' + k} style={[label, { top: inner + 2 * fw + pad * 0.05, left: pad + fw + k * sq, width: sq }]}>{FILES[flipped ? 7 - k : k]}</Text>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  board: {
    borderRadius: 10,
    overflow: 'hidden',
    elevation: 12,
    shadowColor: '#000',
    shadowOpacity: 0.5,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 10 },
  },
  touch: Platform.OS === 'web' ? { cursor: 'pointer', userSelect: 'none', touchAction: 'none' } : {},
  coord: { position: 'absolute', fontWeight: '700' },
  frame: { position: 'absolute', borderRadius: 9, shadowColor: '#000', shadowOpacity: 0.55, shadowRadius: 22, shadowOffset: { width: 0, height: 10 }, elevation: 12 },
  badge: { position: 'absolute', zIndex: 20, alignItems: 'center', justifyContent: 'center', borderColor: '#fff', shadowColor: '#000', shadowOpacity: 0.45, shadowRadius: 4, shadowOffset: { width: 0, height: 2 }, elevation: 6 },
  center: { ...StyleSheet.absoluteFillObject, alignItems: 'center', justifyContent: 'center' },
});
