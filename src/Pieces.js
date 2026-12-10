// Własne, wektorowe bierki (SVG) – płaski styl z grubym konturem i małymi kamieniami.
// Kilka zestawów kolorystycznych (PIECE_SETS), niektóre z poświatą.
import React from 'react';
import Svg, { Path, Circle, Ellipse, Defs, LinearGradient, RadialGradient, Stop, G } from 'react-native-svg';

// Mały kamień (romb) z odblaskiem.
const gem = (key, x, y, s, c) => c.noGem ? [] : [
  <Path key={key} d={`M${x} ${y - s} L${x + s * 0.72} ${y} L${x} ${y + s} L${x - s * 0.72} ${y} Z`} fill={c.gem} stroke={c.gemEdge} strokeWidth="0.9" />,
  <Path key={key + 'h'} d={`M${x} ${y - s * 0.6} L${x + s * 0.3} ${y} L${x} ${y}`} fill="rgba(255,255,255,0.55)" />,
];

// Wspólna podstawa: stopka + kołnierz + złota/fioletowa linia.
const base = (a, c) => [
  <Path key="b1" d="M24 89 Q23 81 31 80 L69 80 Q77 81 76 89 Z" {...a} />,
  <Path key="b2" d="M32 80 Q31 74 36 73 L64 73 Q69 74 68 80 Z" {...a} />,
  <Path key="b3" d="M33 84.5 L67 84.5" stroke={c.line} strokeWidth="1.8" strokeLinecap="round" />,
];

const SHAPES = {
  P: (a, d, c) => [
    <Path key="1" d="M37 73 C39 62 43 55 45 47 L55 47 C57 55 61 62 63 73 Z" {...a} />,
    <Ellipse key="2" cx="50" cy="46" rx="14" ry="4.5" {...a} />,
    <Circle key="3" cx="50" cy="29" r="13" {...a} />,
    <Path key="h" d="M43 24 Q46 20 50 19.5" {...d} />,
    ...gem('g', 50, 61, 3.6, c),
    <Path key="l" d="M41 68 L59 68" stroke={c.line} strokeWidth="1.6" strokeLinecap="round" />,
  ],
  R: (a, d, c) => [
    <Path key="1" d="M35 73 L38 45 L62 45 L65 73 Z" {...a} />,
    <Path key="2" d="M30 46 L31 19 L39.5 19 L39.5 26 L46 26 L46 19 L54 19 L54 26 L60.5 26 L60.5 19 L69 19 L70 46 Z" {...a} />,
    <Path key="3" d="M33 37 L67 37" {...d} />,
    ...gem('g', 50, 58, 4.2, c),
  ],
  B: (a, d, c) => [
    <Path key="1" d="M38 73 Q43 63 44 55 L56 55 Q57 63 62 73 Z" {...a} />,
    <Ellipse key="2" cx="50" cy="54" rx="15" ry="4.5" {...a} />,
    <Path key="3" d="M50 15 C65 25 68 41 58 51 L42 51 C32 41 35 25 50 15 Z" {...a} />,
    <Circle key="4" cx="50" cy="11" r="5" {...a} />,
    <Path key="5" d="M50 21 L50 28" {...d} strokeWidth="3" />,
    ...gem('g', 50, 39, 4.4, c),
  ],
  N: (a, d, c) => [
    <Path
      key="1"
      d="M31 73 C31 62 37 55 45 48 C41 50 35 52 30 50 C24 48 23 42 27 37 C32 31 37 25 42 21 L40 10 L49 16 C57 13 67 18 72 29 C77 40 74 56 68 65 C66 68 66 70 66 73 Z"
      {...a}
    />,
    <Circle key="2" cx="45" cy="28" r="3.2" fill={c.eye} />,
    <Path key="3" d="M29 43 Q31 44 33 43" {...d} strokeWidth="2.6" />,
    <Path key="4" d="M58 19 C66 27 68 42 63 57" {...d} />,
    <Path key="5" d="M46 57 Q55 60 64 56" stroke={c.gem} strokeWidth="3.2" strokeLinecap="round" fill="none" />,
  ],
  Q: (a, d, c) => [
    <Path key="1" d="M36 73 L40 51 L60 51 L64 73 Z" {...a} />,
    <Path key="2" d="M29 53 L21 27 L36 41 L36 18 L46 38 L50 14 L54 38 L64 18 L64 41 L79 27 L71 53 Z" {...a} />,
    <Ellipse key="3" cx="50" cy="53" rx="22" ry="5" {...a} />,
    <Circle key="4" cx="21" cy="24" r="4.6" {...a} />,
    <Circle key="5" cx="36" cy="15" r="4.6" {...a} />,
    <Circle key="6" cx="50" cy="10.5" r="4.6" {...a} />,
    <Circle key="7" cx="64" cy="15" r="4.6" {...a} />,
    <Circle key="8" cx="79" cy="24" r="4.6" {...a} />,
    ...gem('g', 50, 45, 4.4, c),
    <Path key="l" d="M42 64 L58 64" stroke={c.line} strokeWidth="1.6" strokeLinecap="round" />,
  ],
  K: (a, d, c) => [
    <Path key="1" d="M36 73 L39 53 L61 53 L64 73 Z" {...a} />,
    <Path key="2" d="M30 55 C21 41 29 28 42 31 C45 32 48 35 50 38 C52 35 55 32 58 31 C71 28 79 41 70 55 Z" {...a} />,
    <Ellipse key="3" cx="50" cy="55" rx="21" ry="5" {...a} />,
    <Path key="4" d="M47 6 L53 6 L53 13 L60 13 L60 19 L53 19 L53 31 L47 31 L47 19 L40 19 L40 13 L47 13 Z" {...a} />,
    ...gem('g', 50, 45, 5, c),
    <Path key="l" d="M42 64 L58 64" stroke={c.line} strokeWidth="1.6" strokeLinecap="round" />,
  ],
};

// ---------- Detale zależne od stylu (nazwy zestawu) ----------
// Czapka śniegu na zaokrąglonym czubku: środek cx, górna krawędź topY, pół-szerokość w.
const cap = (key, cx, topY, w, edge) => (
  <Path key={key} d={`M${cx - w} ${topY + 5} Q${cx - w} ${topY - 1} ${cx} ${topY - 1.5} Q${cx + w} ${topY - 1} ${cx + w} ${topY + 5} Q${cx + w * 0.4} ${topY + 2} ${cx} ${topY + 3.5} Q${cx - w * 0.4} ${topY + 2} ${cx - w} ${topY + 5} Z`} fill="#f4fbff" stroke={edge} strokeWidth="1" />
);
const SNOW_TOPS = {
  P: [[50, 16, 11]],
  R: [[35.2, 19, 4.6], [50, 19, 4.3], [64.8, 19, 4.6]],
  B: [[50, 6.5, 4.6]],
  N: [[57, 14.5, 7.5]],
  Q: [[21, 19.5, 4], [36, 10.5, 4], [50, 6, 4], [64, 10.5, 4], [79, 19.5, 4]],
  K: [[50, 3, 3.4]],
};
const star4 = (key, x, y, r, fill) => (
  <Path key={key} d={`M${x} ${y - r} L${x + r * 0.28} ${y - r * 0.28} L${x + r} ${y} L${x + r * 0.28} ${y + r * 0.28} L${x} ${y + r} L${x - r * 0.28} ${y + r * 0.28} L${x - r} ${y} L${x - r * 0.28} ${y - r * 0.28} Z`} fill={fill} />
);
const DECO = {
  // Grafit 💎 — rząd małych diamentów na stopce.
  grafit: (t, c) => [...gem('dg1', 37, 85, 2, c), ...gem('dg2', 50, 85, 2, c), ...gem('dg3', 63, 85, 2, c)],
  // Klasyczny 👑 — słoje drewna na stopce i złota koronka na kołnierzu.
  klasyczny: (t, c) => [
    <Path key="kw1" d="M28 87.3 Q39 85.6 50 87.3 T72 87.3" stroke={c.detail} strokeOpacity="0.35" strokeWidth="1" fill="none" />,
    <Path key="kw2" d="M30 82 Q40 81 50 82.2 T70 82" stroke={c.detail} strokeOpacity="0.3" strokeWidth="0.9" fill="none" />,
    <Path key="kc" d="M44.5 79 L44.5 75 L47.3 77.2 L50 74.2 L52.7 77.2 L55.5 75 L55.5 79 Z" fill={c.gem} stroke={c.gemEdge} strokeWidth="0.8" />,
  ],
  // Mroźny ❄️ — czapki śniegu na czubkach i sople pod stopką.
  mrozny: (t, c) => [
    ...SNOW_TOPS[t].map(([x, y, w], i) => cap('sn' + i, x, y, w, c.stroke)),
    ...[31, 40, 50, 60, 69].map((x, i) => (
      <Path key={'ic' + i} d={`M${x - 2} 88.6 L${x} ${92.5 + (i % 2) * 2.5} L${x + 2} 88.6 Z`} fill="#e8f8ff" stroke={c.stroke} strokeWidth="0.8" strokeLinejoin="round" />
    )),
  ],
  // Ciemna Magia 🔮 — świecące runy na stopce i iskry wokół bierki.
  magia: (t, c) => [
    ...[38, 50, 62].map((x, i) => (
      <Path key={'ru' + i} d={i === 1 ? `M${x} 87.5 L${x} 81.8 M${x - 2} 83.5 L${x} 81.8 L${x + 2} 83.5` : `M${x - 1.5} 87.5 L${x - 1.5} 81.8 M${x - 1.5} 82.6 L${x + 1.6} 81.6 M${x - 1.5} 84.8 L${x + 1.6} 83.8`} stroke={c.gem} strokeWidth="1.4" strokeLinecap="round" fill="none" />
    )),
    star4('sp1', 15, 44, 3.4, c.glow || c.gem),
    star4('sp2', 85, 34, 2.8, c.glow || c.gem),
    star4('sp3', 83, 68, 2.2, c.gem),
  ],
  // Średniowieczny 🛡️ — tarcza herbowa na kołnierzu i nity na stopce.
  sredniowieczny: (t, c) => [
    <Path key="sh" d="M46 73.6 L54 73.6 L54 76.8 Q54 79.8 50 81.4 Q46 79.8 46 76.8 Z" fill={c.gem} stroke={c.stroke} strokeWidth="0.9" />,
    <Path key="shc" d="M50 74.6 L50 80 M47.4 76.6 L52.6 76.6" stroke={c.line} strokeWidth="1.1" strokeLinecap="round" />,
    <Circle key="r1" cx="29" cy="86" r="1.4" fill={c.line} stroke={c.stroke} strokeWidth="0.5" />,
    <Circle key="r2" cx="71" cy="86" r="1.4" fill={c.line} stroke={c.stroke} strokeWidth="0.5" />,
  ],
  // Sztormowy ⚡ — błyskawica na kołnierzu i zygzak na stopce.
  sztorm: (t, c) => [
    <Path key="zz" d="M33 84.5 L38 82.6 L43 86.2 L48 82.6 L53 86.2 L58 82.6 L63 86.2 L67 84.5" stroke={c.line} strokeWidth="1.4" strokeLinejoin="round" fill="none" />,
    <Path key="bo" d="M52 73.3 L46.8 78 L50 78 L48 82 L54 76.4 L50.7 76.4 Z" fill="#ffe14d" stroke={c.stroke} strokeWidth="0.8" strokeLinejoin="round" />,
  ],
};
const decoFor = (S, type, c) => (DECO[S.id] ? DECO[S.id](type, c) : []);

// ---------- Własne kształty figur dla stylów ----------
const diamond = (key, x, y, s, props) => <Path key={key} d={`M${x} ${y - s} L${x + s * 0.75} ${y} L${x} ${y + s} L${x - s * 0.75} ${y} Z`} {...props} />;
const facet = (d) => ({ ...d, strokeWidth: 1.4, strokeOpacity: 0.6 });
const P_BODY = (a) => [
  <Path key="pb" d="M37 73 C39 62 43 55 45 47 L55 47 C57 55 61 62 63 73 Z" {...a} />,
  <Ellipse key="pc" cx="50" cy="46" rx="14" ry="4.5" {...a} />,
];
const P_END = (c) => [...gem('g', 50, 61, 3.6, c), <Path key="l" d="M41 68 L59 68" stroke={c.line} strokeWidth="1.6" strokeLinecap="round" />];
const B_BODY = (a) => [
  <Path key="bb" d="M38 73 Q43 63 44 55 L56 55 Q57 63 62 73 Z" {...a} />,
  <Ellipse key="bc" cx="50" cy="54" rx="15" ry="4.5" {...a} />,
];
const QK_LINE = (c) => <Path key="l" d="M42 64 L58 64" stroke={c.line} strokeWidth="1.6" strokeLinecap="round" />;
const Q_CROWN = 'M29 53 L21 27 L36 41 L36 18 L46 38 L50 14 L54 38 L64 18 L64 41 L79 27 L71 53 Z';
const Q_TIPS = [[21, 24], [36, 15], [50, 10.5], [64, 15], [79, 24]];
const Q_BASE = (a) => [
  <Path key="qb" d="M36 73 L40 51 L60 51 L64 73 Z" {...a} />,
  <Path key="qc" d={Q_CROWN} {...a} />,
  <Ellipse key="qe" cx="50" cy="53" rx="22" ry="5" {...a} />,
];
const K_BODY = (a) => <Path key="kb" d="M36 73 L39 53 L61 53 L64 73 Z" {...a} />;
const K_HEART = (a) => <Path key="kh" d="M30 55 C21 41 29 28 42 31 C45 32 48 35 50 38 C52 35 55 32 58 31 C71 28 79 41 70 55 Z" {...a} />;
const K_RING = (a) => <Ellipse key="kr" cx="50" cy="55" rx="21" ry="5" {...a} />;
const K_CROSS = 'M47 6 L53 6 L53 13 L60 13 L60 19 L53 19 L53 31 L47 31 L47 19 L40 19 L40 13 L47 13 Z';
const N_HEAD = 'M31 73 C31 62 37 55 45 48 C41 50 35 52 30 50 C24 48 23 42 27 37 C32 31 37 25 42 21 L40 10 L49 16 C57 13 67 18 72 29 C77 40 74 56 68 65 C66 68 66 70 66 73 Z';
const N_PARTS = (a, d, c, mane) => [
  <Path key="nh" d={N_HEAD} {...a} />,
  <Circle key="ne" cx="45" cy="28" r="3.2" fill={c.eye} />,
  <Path key="nn" d="M29 43 Q31 44 33 43" {...d} strokeWidth="2.6" />,
  mane || <Path key="nm" d="M58 19 C66 27 68 42 63 57" {...d} />,
  <Path key="nb" d="M46 57 Q55 60 64 56" stroke={c.gem} strokeWidth="3.2" strokeLinecap="round" fill="none" />,
];

const STYLE_SHAPES = {
  // Grafit 💎 — szlifowane diamenty.
  grafit: {
    P: (a, d, c) => [
      ...P_BODY(a),
      <Path key="ph" d="M40 20 L60 20 L65.5 28 L50 44 L34.5 28 Z" {...a} />,
      <Path key="pf" d="M34.5 28 L65.5 28 M44 20 L41 28 L50 44 L59 28 L56 20" {...facet(d)} fill="none" />,
      ...P_END(c),
    ],
    B: (a, d, c) => [
      ...B_BODY(a),
      <Path key="bt" d="M50 13 L63 27 L60 51 L40 51 L37 27 Z" {...a} />,
      <Path key="bf" d="M37 27 L63 27 M44 27 L50 13 L56 27 M44 27 L50 51 L56 27" {...facet(d)} fill="none" />,
      <Circle key="bo" cx="50" cy="9.5" r="4.2" {...a} />,
    ],
    Q: (a, d, c) => [...Q_BASE(a), ...Q_TIPS.map(([x, y], i) => diamond('qd' + i, x, y, 5.2, a)), ...gem('g', 50, 45, 4.4, c), QK_LINE(c)],
    K: (a, d, c) => [K_BODY(a), K_HEART(a), K_RING(a), <Path key="kx" d={K_CROSS} {...a} />, ...gem('kc', 50, 16, 3.4, c), ...gem('g', 50, 45, 5, c), QK_LINE(c)],
  },
  // Mroźny ❄️ — lodowe kryształy.
  mrozny: {
    P: (a, d, c) => [
      ...P_BODY(a),
      <Path key="ph" d="M50 15 L61.5 21.5 L61.5 35 L50 41.5 L38.5 35 L38.5 21.5 Z" {...a} />,
      <Path key="pf" d="M50 15 L50 28 M38.5 21.5 L50 28 L61.5 21.5 M50 28 L50 41.5" {...facet(d)} fill="none" />,
      ...P_END(c),
    ],
    B: (a, d, c) => [
      ...B_BODY(a),
      <Path key="bt" d="M50 6 L62 27 L58 51 L42 51 L38 27 Z" {...a} />,
      <Path key="bf" d="M50 6 L50 51 M38 27 L50 32 L62 27" {...facet(d)} fill="none" />,
      ...gem('g', 50, 64, 3.4, c),
    ],
    N: (a, d, c) => N_PARTS(a, d, c, <Path key="nm" d="M57 18 L64 21 L62 26 L69 30 L66 35 L72 40 L68 45" {...d} strokeWidth="2.4" strokeLinejoin="round" />),
    Q: (a, d, c) => [...Q_BASE(a), ...Q_TIPS.map(([x, y], i) => diamond('qd' + i, x, y, 5, { fill: c.gem, stroke: c.stroke, strokeWidth: 1.8 })), ...gem('g', 50, 45, 4.4, c), QK_LINE(c)],
    K: (a, d, c) => [
      K_BODY(a), K_HEART(a), K_RING(a),
      <Path key="kx" d="M50 1.5 L53.5 6.5 L53.5 12 L58.5 12 L63 15.5 L58.5 19 L53.5 19 L53.5 31 L46.5 31 L46.5 19 L41.5 19 L37 15.5 L41.5 12 L46.5 12 L46.5 6.5 Z" {...a} />,
      ...gem('g', 50, 45, 5, c), QK_LINE(c),
    ],
  },
  // Ciemna Magia 🔮 — kaptur, kapelusz czarodzieja, róg jednorożca, kule mocy.
  magia: {
    P: (a, d, c) => [
      ...P_BODY(a),
      <Path key="ph" d="M37.5 46 C36 32 42 20 50.5 14 C56 21 64 31 62.5 46 Z" {...a} />,
      <Ellipse key="pf" cx="50" cy="35" rx="6.5" ry="7.5" fill={c.stroke} />,
      <Circle key="e1" cx="47.6" cy="34.5" r="1.4" fill={c.gem} />,
      <Circle key="e2" cx="52.4" cy="34.5" r="1.4" fill={c.gem} />,
      ...P_END(c),
    ],
    B: (a, d, c) => [
      ...B_BODY(a),
      <Path key="bt" d="M38 50 C44 40 47 25 47 16 C47 11 52 7 58 9 C53 12 52 17 53 24 C55 34 59 43 62 50 Z" {...a} />,
      <Ellipse key="bm" cx="50" cy="50.5" rx="18" ry="4.5" {...a} />,
      star4('bs', 50.5, 36, 5, c.gem),
    ],
    R: (a, d, c) => [
      <Path key="1" d="M35 73 L38 45 L62 45 L65 73 Z" {...a} />,
      <Path key="2" d="M30 46 L31 19 L35.2 10 L39.5 19 L39.5 26 L46 26 L46 19 L50 10 L54 19 L54 26 L60.5 26 L60.5 19 L64.8 10 L69 19 L70 46 Z" {...a} />,
      <Path key="3" d="M33 37 L67 37" {...d} />,
      ...gem('g', 50, 58, 4.2, c),
    ],
    N: (a, d, c) => [<Path key="hn" d="M43.5 21.5 L36 3 L49 17.5 Z" fill={c.gem} stroke={c.stroke} strokeWidth="1.8" strokeLinejoin="round" />, ...N_PARTS(a, d, c)],
    Q: (a, d, c) => [...Q_BASE(a), ...Q_TIPS.map(([x, y], i) => <Circle key={'qo' + i} cx={x} cy={y} r="5" fill={c.gem} stroke={c.stroke} strokeWidth="2" />), ...gem('g', 50, 45, 4.4, c), QK_LINE(c)],
    K: (a, d, c) => [K_BODY(a), K_HEART(a), K_RING(a), <Path key="kx" d={K_CROSS} {...a} />, <Circle key="ko" cx="50" cy="16" r="4.2" fill={c.gem} stroke={c.stroke} strokeWidth="1.6" />, ...gem('g', 50, 45, 5, c), QK_LINE(c)],
  },
  // Średniowieczny 🛡️ — hełm, zamek z bramą i flagą, krzyż na mitrze, pióropusz, korona.
  sredniowieczny: {
    P: (a, d, c) => [
      ...P_BODY(a),
      <Circle key="ph" cx="50" cy="30" r="12.5" {...a} />,
      <Path key="pm" d="M37 27 Q37.5 13.5 50 13 Q62.5 13.5 63 27 Z" {...a} />,
      <Ellipse key="pr" cx="50" cy="27.5" rx="17" ry="3.8" {...a} />,
      ...P_END(c),
    ],
    R: (a, d, c) => [
      <Path key="fp" d="M50 19 L50 4" stroke={c.stroke} strokeWidth="2.2" strokeLinecap="round" />,
      <Path key="ff" d="M50 4.5 L62 8 L50 11.5 Z" fill={c.gem} stroke={c.stroke} strokeWidth="1.3" strokeLinejoin="round" />,
      <Path key="1" d="M35 73 L38 45 L62 45 L65 73 Z" {...a} />,
      <Path key="2" d="M30 46 L31 19 L39.5 19 L39.5 26 L46 26 L46 19 L54 19 L54 26 L60.5 26 L60.5 19 L69 19 L70 46 Z" {...a} />,
      <Path key="3" d="M33 37 L67 37" {...d} />,
      <Path key="gt" d="M45 73 L45 64 Q50 57.5 55 64 L55 73 Z" fill={c.stroke} />,
    ],
    B: (a, d, c) => [
      ...B_BODY(a),
      <Path key="bt" d="M50 15 C65 25 68 41 58 51 L42 51 C32 41 35 25 50 15 Z" {...a} />,
      <Circle key="bo" cx="50" cy="11" r="5" {...a} />,
      <Path key="bx" d="M50 22 L50 40 M44 29 L56 29" stroke={c.line} strokeWidth="3" strokeLinecap="round" />,
      ...gem('g', 50, 64, 3.4, c),
    ],
    N: (a, d, c) => [
      <Path key="pl" d="M47 16 C49 5 59 0 68 5 C61 6.5 57 10.5 54 18 Z" fill={c.gem} stroke={c.stroke} strokeWidth="1.8" strokeLinejoin="round" />,
      ...N_PARTS(a, d, c),
      <Path key="ar" d="M30 40 L40.5 24.5 L45.5 28 L35 43 Z" fill={c.line} stroke={c.stroke} strokeWidth="1.3" strokeLinejoin="round" />,
    ],
    K: (a, d, c) => [
      <Path key="kx" d="M47 8 L53 8 L53 14 L59 14 L59 19.5 L53 19.5 L53 34 L47 34 L47 19.5 L41 19.5 L41 14 L47 14 Z" {...a} />,
      K_BODY(a),
      <Path key="kc" d="M30 55 L26 31 L38 42 L44 27 L50 38 L56 27 L62 42 L74 31 L70 55 Z" {...a} />,
      K_RING(a),
      ...gem('g', 50, 46, 4.6, c), QK_LINE(c),
    ],
  },
  // Sztormowy ⚡ — krople deszczu, błyskawice.
  sztorm: {
    P: (a, d, c) => [
      ...P_BODY(a),
      <Path key="ph" d="M50 11 C55 19.5 63 27 63 34 C63 41.5 57 46.5 50 46.5 C43 46.5 37 41.5 37 34 C37 27 45 19.5 50 11 Z" {...a} />,
      <Path key="hl" d="M43.5 33 Q43.5 27.5 47 24" stroke="rgba(255,255,255,0.7)" strokeWidth="2" strokeLinecap="round" fill="none" />,
      ...P_END(c),
    ],
    B: (a, d, c) => [
      ...B_BODY(a),
      <Path key="bt" d="M50 15 C65 25 68 41 58 51 L42 51 C32 41 35 25 50 15 Z" {...a} />,
      <Circle key="bo" cx="50" cy="11" r="5" {...a} />,
      <Path key="bz" d="M54 20 L46.5 30 L53.5 31.5 L47 42" stroke="#ffe14d" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round" fill="none" />,
      ...gem('g', 50, 64, 3.4, c),
    ],
    N: (a, d, c) => N_PARTS(a, d, c, <Path key="nm" d="M57 18 L63 25 L58.5 28 L66 34 L61 37.5 L67 45 L62.5 50" stroke="#ffe14d" strokeWidth="2.6" strokeLinejoin="round" fill="none" />),
    Q: (a, d, c) => [...Q_BASE(a), ...Q_TIPS.map(([x, y], i) => <Circle key={'qo' + i} cx={x} cy={y} r="4.6" fill="#ffe14d" stroke={c.stroke} strokeWidth="2" />), ...gem('g', 50, 45, 4.4, c), QK_LINE(c)],
    K: (a, d, c) => [
      <Path key="kz" d="M54 1.5 L43 19 L49.5 19 L45 34 L59 13.5 L52 13.5 L58.5 1.5 Z" fill="#ffe14d" stroke={c.stroke} strokeWidth="2.4" strokeLinejoin="round" />,
      K_BODY(a), K_HEART(a), K_RING(a),
      ...gem('g', 50, 45, 5, c), QK_LINE(c),
    ],
  },
};
const shapesFor = (S, type, a, d, c) => ((STYLE_SHAPES[S.id] && STYLE_SHAPES[S.id][type]) || SHAPES[type])(a, d, c);

// Zestawy bierek. top/bottom = gradient wypełnienia, glow = poświata wokół bierki (opcjonalnie),
// gems: false = bez kamieni i złotych linii (styl minimalistyczny).
export const PIECE_SETS = [
  { id: 'grafit', name: 'Grafit',
    w: { top: '#fffdf7', bottom: '#e6dccb', stroke: '#232120', detail: '#232120', eye: '#232120', gem: '#e0b44c', gemEdge: '#8a6514', line: '#c9a23a' },
    b: { top: '#56565d', bottom: '#222226', stroke: '#09090b', detail: '#74747e', eye: '#cfc8f5', gem: '#9b6cf0', gemEdge: '#4b2c8f', line: '#7d58c8' } },
  { id: 'klasyczny', name: 'Klasyczny',
    w: { top: '#fff7e6', bottom: '#e8cc98', stroke: '#3b2412', detail: '#3b2412', eye: '#3b2412', gem: '#d9a93a', gemEdge: '#7a5512', line: '#b8862a' },
    b: { top: '#5c3b22', bottom: '#26140a', stroke: '#120902', detail: '#94694a', eye: '#f0d6a8', gem: '#e3a53c', gemEdge: '#6b4310', line: '#c08a3a' } },
  { id: 'mrozny', name: 'Mroźny',
    w: { top: '#ffffff', bottom: '#c8e3f6', stroke: '#1d3a57', detail: '#1d3a57', eye: '#1d3a57', gem: '#6fd3ff', gemEdge: '#1f78a8', line: '#57b6e6', glow: '#9fe0ff' },
    b: { top: '#3a5a84', bottom: '#122238', stroke: '#06101d', detail: '#86acd3', eye: '#cdefff', gem: '#a6e8ff', gemEdge: '#2b6f9e', line: '#7cc8f0', glow: '#5ab4ff' } },
  { id: 'magia', name: 'Ciemna Magia',
    w: { top: '#fcf2ff', bottom: '#d2a8f5', stroke: '#3b1660', detail: '#3b1660', eye: '#3b1660', gem: '#ff5fd2', gemEdge: '#8a1f73', line: '#c06cf0', glow: '#c77dff' },
    b: { top: '#3d2654', bottom: '#110918', stroke: '#040106', detail: '#9a76c2', eye: '#e6c8ff', gem: '#b26cff', gemEdge: '#4e1f8f', line: '#9a5ae6', glow: '#7a3cff' } },
  { id: 'sredniowieczny', name: 'Średniowieczny',
    w: { top: '#fff3d6', bottom: '#e6bd72', stroke: '#4a2a10', detail: '#4a2a10', eye: '#4a2a10', gem: '#c8322a', gemEdge: '#6e130f', line: '#b8862a' },
    b: { top: '#7e221d', bottom: '#360a08', stroke: '#1a0403', detail: '#c88d5c', eye: '#f6d58a', gem: '#f0c050', gemEdge: '#7a5512', line: '#d8a640' } },
  { id: 'sztorm', name: 'Sztormowy',
    w: { top: '#effbff', bottom: '#86d3f3', stroke: '#0c3350', detail: '#0c3350', eye: '#0c3350', gem: '#ffffff', gemEdge: '#3a8fc0', line: '#2fa8e6', glow: '#4fd0ff' },
    b: { top: '#2c3a4c', bottom: '#0a1018', stroke: '#000000', detail: '#5f83a6', eye: '#9fe6ff', gem: '#4fc3ff', gemEdge: '#1a5f8a', line: '#3aa0dd' } },
  { id: 'minimal', name: 'Minimalistyczny', gems: false,
    w: { top: '#ffffff', bottom: '#f1f1f1', stroke: '#111111', detail: '#111111', eye: '#111111' },
    b: { top: '#303030', bottom: '#121212', stroke: '#000000', detail: '#8a8a8a', eye: '#ffffff' } },
];
const SET_BY_ID = Object.fromEntries(PIECE_SETS.map((s) => [s.id, s]));

// Aktywny zestaw (ustawiany w App z ustawień) — wszystkie bierki w aplikacji go używają.
let active = PIECE_SETS[0];
export const setPieceSet = (id) => { active = SET_BY_ID[id] || PIECE_SETS[0]; };

// Lista kształtów bierki do rysowania poza SVG (np. na canvasie przy eksporcie GIF).
// Zwraca { colors, items: [{ kind: 'path'|'circle'|'ellipse', props }] } w układzie 100×100.
export function pieceDrawList(type, color, set) {
  const S = (set && SET_BY_ID[set]) || active;
  const src = S[color === 'w' ? 'w' : 'b'];
  const c = S.gems !== false ? src : { ...src, noGem: true, gem: 'none', gemEdge: 'none', line: 'none' };
  const a = { fill: 'GRAD', stroke: c.stroke, strokeWidth: 3.4 };
  const d = { stroke: c.detail, strokeWidth: 2.8, fill: 'none' };
  const kindOf = (el) => (el.type === Circle ? 'circle' : el.type === Ellipse ? 'ellipse' : 'path');
  const items = [...base(a, c), ...shapesFor(S, type, a, d, c), ...decoFor(S, type, c)].map((el) => ({ kind: kindOf(el), props: el.props }));
  return { colors: src, items };
}

export default function Piece({ type, color, size, set }) {
  const S = (set && SET_BY_ID[set]) || active;
  const side = color === 'w' ? 'w' : 'b';
  const src = S[side];
  const gems = S.gems !== false;
  // Bez kamieni: kamień i linie znikają (ten sam kolor co bierka / brak obrysu).
  const c = gems ? src : { ...src, noGem: true, gem: 'none', gemEdge: 'none', line: 'none' };
  const grad = `p-${S.id}-${side}`;
  const a = { fill: `url(#${grad})`, stroke: c.stroke, strokeWidth: 3.4, strokeLinejoin: 'round' };
  const d = { stroke: c.detail, strokeWidth: 2.8, strokeLinecap: 'round', fill: 'none' };
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100">
      <Defs>
        <LinearGradient id={grad} x1="0" y1="0" x2="0.6" y2="1">
          <Stop offset="0" stopColor={src.top} />
          <Stop offset="1" stopColor={src.bottom} />
        </LinearGradient>
        {src.glow && (
          <RadialGradient id={grad + '-g'} cx="0.5" cy="0.5" r="0.5">
            <Stop offset="0" stopColor={src.glow} stopOpacity="0.55" />
            <Stop offset="0.6" stopColor={src.glow} stopOpacity="0.18" />
            <Stop offset="1" stopColor={src.glow} stopOpacity="0" />
          </RadialGradient>
        )}
      </Defs>
      {src.glow && <Ellipse cx="50" cy="56" rx="46" ry="44" fill={`url(#${grad}-g)`} />}
      <Ellipse cx="50" cy="92" rx="27" ry="3.5" fill="rgba(0,0,0,0.28)" />
      <G>
        {base(a, c)}
        {shapesFor(S, type, a, d, c)}
        {decoFor(S, type, c)}
      </G>
    </Svg>
  );
}

