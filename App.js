import React, { useState, useRef, useEffect, useMemo } from 'react';
import { View, Image, Pressable, StyleSheet, useWindowDimensions, Modal, ScrollView, StatusBar, Platform, TextInput, ActivityIndicator } from 'react-native';
import Text from './src/TText';
import { setLang, tr } from './src/i18n';
import { disableZoom } from './src/noZoom';

disableZoom();
import * as C from './src/chess';
import Board from './src/Board';
import Piece, { setPieceSet } from './src/Pieces';
import Settings from './src/Settings';
import CloudGate, { useAccount } from './src/CloudGate';
import { loadSettings, saveSettings, DEFAULT_SETTINGS } from './src/prefs';
import { setVoiceEnabled, speak, stop as stopVoice } from './src/voice';
import { addGame, updateGame, outcomeFor } from './src/history';
import Profile from './src/Profile';
import OpeningTrainer from './src/OpeningTrainer';
import PuzzleRush from './src/PuzzleRush';
import * as S from './src/sound';
import * as Net from './src/net';
import { autoMove, enabledOpenings, setAutoOpenings } from './src/openingSystems';
import Analysis, { winPct, classify, refineKind, KINDS } from './src/Analysis';
import { COACHES, pick, bookMove, coachById } from './src/coaches';
import { CoachList, CoachProfile, Avatar, recordCoachResult } from './src/CoachesScreen';
import { useTalking, useMood } from './src/CoachAvatar';
import Puzzles from './src/Puzzles';
import { PlayerBar, ActionBtn, VariantPicker, EvalBar } from './src/components';
import { useMoveGrades } from './src/moveGrades';
import Campaign from './src/Campaign';
import BotDuel from './src/BotDuel';
import Friend from './src/Friend';
import FriendsRanking from './src/FriendsRanking';
import AchievementsScreen from './src/AchievementsScreen';
import { STAGES, recordStage, loadDaily } from './src/progress';
import { checkNewAchievements } from './src/achievements';
import { warmUp as warmUpEngine } from './src/local';
import { THEMES, UI } from './src/theme';
import Confetti, { MateBanner } from './src/Confetti';
import MistakesScreen from './src/MistakesScreen';
import FamousGames from './src/FamousGames';
import Tournament, { recordTournamentGame } from './src/Tournament';
import Lessons from './src/Lessons';
import { makeGameGif, saveGif, gifSupported } from './src/gifExport';

const TIME_CONTROLS = [
  { label: '1+0', base: 60, inc: 0, name: 'Bullet', cat: 'bullet' },
  { label: '3+2', base: 180, inc: 2, name: 'Blitz', cat: 'blitz' },
  { label: '5+0', base: 300, inc: 0, name: 'Blitz', cat: 'blitz' },
  { label: '10+0', base: 600, inc: 0, name: 'Rapid', cat: 'rapid' },
  { label: '∞', base: 0, inc: 0, name: 'Bez zegara' },
];

import { TOP_PAD, setBackHandler, setBackGuard } from './src/native';

export default function App() {
  return <CloudGate><Main /></CloudGate>;
}

function Main() {
  const [screen, setScreen] = useState('home');
  const [tc, setTc] = useState(TIME_CONTROLS[1]);
  const [settings, setSettings] = useState(DEFAULT_SETTINGS);
  useEffect(() => { loadSettings().then(setSettings); warmUpEngine(); }, []);
  const changeSettings = (s) => { setSettings(s); saveSettings(s); };
  const [gameKey, setGameKey] = useState(0);
  const [user, setUser] = useState(null);
  const acc = useAccount();
  const player = user || (Net.FRIEND && acc ? { id: 'me', username: acc.nick } : null); // gra ze znajomym
  const [afterLogin, setAfterLogin] = useState('home');
  const [botLevel, setBotLevel] = useState(3);
  const [botSide, setBotSide] = useState('w'); // kolor gracza: 'w' | 'b' | 'random'
  const [bot, setBot] = useState(null);
  const [botOdds, setBotOdds] = useState('none'); // fora: komputer gra bez bierki
  const [analysis, setAnalysis] = useState(null);
  const theme = THEMES.find((t) => t.id === settings.themeId) || THEMES[0];
  // Aktywny zestaw bierek i głosy (ustawiane przed rysowaniem, żeby cała aplikacja ich używała).
  setPieceSet(settings.pieces === 'auto' ? theme.pieces : settings.pieces);
  setVoiceEnabled(settings.voice);
  setAutoOpenings(settings.autoOpenings);
  setLang(settings.lang);
  Net.setServerUrl(settings.server);

  const playBot = () => {
    const me = botSide === 'random' ? (Math.random() < 0.5 ? 'w' : 'b') : botSide;
    setBot({ level: botLevel, color: C.opp(me), odds: botOdds });
    setGameKey((k) => k + 1);
    setScreen('bot');
  };
  const openAnalysis = (moves, myColor, coach, gameId, back = 'home', start = null) => {
    setAnalysis({ moves, myColor, coach, gameId, back, start });
    setScreen('analysis');
  };
  // Wariant gry dla partii lokalnych i z komputerem (online losowe parowanie — zawsze klasyczne).
  const [variant, setVariant] = useState('standard');
  // Kampania: aktualny etap.
  const [stage, setStage] = useState(null);
  const playStage = (st) => {
    const me = Math.random() < 0.5 ? 'w' : 'b';
    setStage(st);
    setBot({ coach: coachById(st.coach), mode: 'campaign', elo: st.elo, color: C.opp(me) });
    setGameKey((k) => k + 1);
    setScreen('campaignGame');
  };
  // Turniej z postaciami: Twoja partia w bieżącej rundzie.
  const [tMatch, setTMatch] = useState(null);
  const tDone = useRef(null); // partia turniejowa zapisana tylko raz (także po cofnięciu ruchu)
  const playTournament = (m) => {
    setTMatch(m);
    setBot({ coach: m.coach, mode: 'tournament', elo: m.elo, color: C.opp(m.myColor) });
    setGameKey((k) => k + 1);
    setScreen('tournamentGame');
  };
  // Zaproszenie od znajomego z linku /zagraj/KOD (wersja web).
  const [joinCode, setJoinCode] = useState(null);
  const openFriend = (code) => {
    if (code) setJoinCode(code);
    if (!player) { setAfterLogin('friend'); setScreen('auth'); return; }
    setScreen('friend');
  };
  // Seria zadań dnia (do kafelka na ekranie głównym).
  const [daily, setDaily] = useState(null);
  // Powiadomienie o nowych osiągnięciach — sprawdzane przy każdej zmianie ekranu.
  const [toast, setToast] = useState(null);
  useEffect(() => {
    let alive = true;
    checkNewAchievements().then((fresh) => {
      if (!alive || !fresh.length) return;
      setToast(fresh.length === 1 ? fresh[0] : { icon: '🏅', name: `${fresh.length} nowe osiągnięcia: ${fresh.map((a) => a.name).join(', ')}` });
      setTimeout(() => setToast(null), 4500);
    }).catch(() => {});
    if (screen === 'home') loadDaily().then(setDaily).catch(() => {});
    return () => { alive = false; };
  }, [screen]);
  // Partia z postacią: mode 'bot' (prawdziwe Elo) albo 'trainer' (Elo wybrane przez gracza).
  const [coachSel, setCoachSel] = useState(null);
  const [coachCfg, setCoachCfg] = useState(null);
  const playCoach = (cfg) => {
    const me = cfg.side === 'random' ? (Math.random() < 0.5 ? 'w' : 'b') : cfg.side;
    setCoachCfg(cfg);
    setBot({ coach: cfg.coach, mode: cfg.mode, elo: cfg.elo, color: C.opp(me) });
    setGameKey((k) => k + 1);
    setScreen('bot');
  };

  // Połączenie z serwerem po zalogowaniu; powrót do trwającej partii po restarcie aplikacji.
  function startSession(token, u) {
    setUser(u);
    const s = Net.connect(token);
    s.on('me', setUser);
    s.on('game:state', (g) => {
      if (!g.result) setScreen((cur) => (cur === 'online' ? cur : 'online'));
    });
    s.on('connect_error', (e) => {
      if (e.message === 'auth') logout();
    });
  }

  function logout() {
    Net.disconnect();
    Net.clearToken();
    setUser(null);
    setScreen('home');
  }

  // Gra ze znajomym bez serwera: link ?play=KOD, powrót do trwającej partii albo zaproszenia.
  useEffect(() => {
    if (!Net.FRIEND) return;
    const s = Net.startFriend();
    s.on('game:state', (g) => { if (!g.result) setScreen('online'); });
    const web = Platform.OS === 'web' && typeof window !== 'undefined';
    const m = web && window.location.search.match(/[?&]play=([A-Za-z0-9]{5})(?:&|$)/);
    if (m) {
      setJoinCode(m[1].toUpperCase());
      setScreen('friend');
      window.history.replaceState(null, '', window.location.pathname);
    }
    s.resume().then((waiting) => { if (waiting && !m) setScreen((c) => (c === 'home' ? 'friend' : c)); });
    return () => Net.stopFriend();
  }, []);

  useEffect(() => {
    if (!Net.ONLINE) return; // wersja na stronę: bez kont i gry online
    (async () => {
      Net.setServerUrl((await loadSettings()).server); // adres serwera musi być znany przed logowaniem
      // Link z zaproszeniem: /zagraj/KOD → ekran „Zagraj ze znajomym” z wpisanym kodem.
      let invite = null;
      if (Platform.OS === 'web' && typeof window !== 'undefined') {
        const m = window.location.pathname.match(/^\/zagraj\/([A-Za-z0-9]{5})\/?$/);
        if (m) {
          invite = m[1].toUpperCase();
          setJoinCode(invite);
          window.history.replaceState(null, '', '/');
        }
      }
      const token = await Net.loadToken();
      let ok = false;
      if (token) {
        try {
          const { user: u } = await Net.fetchMe(token);
          startSession(token, u);
          ok = true;
        } catch (e) {
          if (e.message !== 'Brak połączenia z serwerem') Net.clearToken();
        }
      }
      if (invite) {
        if (ok) setScreen('friend');
        else { setAfterLogin('friend'); setScreen('auth'); }
      }
    })();
    return () => Net.disconnect();
  }, []);

  // Systemowy przycisk „wstecz” na telefonie: ten sam ekran, do którego prowadzi „‹ Menu” / „‹ Wróć”.
  // Na ekranie głównym — aplikacja chowa się w tle (nie zamyka).
  useEffect(() => {
    const BACK = {
      game: 'home', campaign: 'home', campaignGame: 'campaign', tournament: 'home', tournamentGame: 'tournament',
      mistakes: 'home', famous: 'home', lessons: 'home', duel: 'home', friend: 'home', daily: 'home', achievements: 'home',
      bot: bot && bot.coach ? 'coach' : 'home', coaches: 'home', coach: 'coaches', puzzles: 'home', rush: 'puzzles',
      analysis: (analysis && analysis.back) || 'home', online: 'home', auth: 'home', leaderboard: 'home', friends: 'home',
      openings: 'home', profile: 'home', settings: 'home',
    };
    setBackHandler(() => {
      const to = BACK[screen];
      if (!to) return false;
      if (screen === 'friend') setJoinCode(null);
      setScreen(to);
      return true;
    });
  }, [screen, bot, analysis]);

  const playOnline = () => {
    if (!user) { setAfterLogin('online'); setScreen('auth'); return; }
    setGameKey((k) => k + 1);
    setScreen('online');
  };

  return (
    <View style={{ flex: 1, backgroundColor: UI.bg }}>
      <StatusBar barStyle="light-content" />
      {screen === 'home' && (
        <Home
          tc={tc}
          setTc={setTc}
          theme={theme}
          onSettings={() => setScreen('settings')}
          user={user}
          onPlay={() => { setGameKey((k) => k + 1); setScreen('game'); }}
          onOnline={playOnline}
          onLogin={() => { setAfterLogin('home'); setScreen('auth'); }}
          onLogout={logout}
          onLeaderboard={() => setScreen('leaderboard')}
          botLevel={botLevel}
          setBotLevel={setBotLevel}
          botSide={botSide}
          setBotSide={setBotSide}
          onBot={playBot}
          botOdds={botOdds}
          setBotOdds={setBotOdds}
          onPuzzles={() => setScreen('puzzles')}
          onCoaches={() => setScreen('coaches')}
          onProfile={() => setScreen('profile')}
          onOpenings={() => setScreen('openings')}
          variant={variant}
          setVariant={setVariant}
          daily={daily}
          onCampaign={() => setScreen('campaign')}
          onDuel={() => setScreen('duel')}
          onFriend={() => openFriend(null)}
          onDaily={() => setScreen('daily')}
          onAchievements={() => setScreen('achievements')}
          onOpen={setScreen}
        />
      )}
      {screen === 'game' && (
        <Game key={gameKey} tc={tc} variant={{ id: variant }} theme={theme} onBack={() => setScreen('home')} onNew={() => setGameKey((k) => k + 1)} onAnalyze={openAnalysis} />
      )}
      {screen === 'campaign' && <Campaign onBack={() => setScreen('home')} onPlay={playStage} />}
      {screen === 'campaignGame' && stage && (
        <Game
          key={gameKey}
          tc={TIME_CONTROLS[4]}
          bot={bot}
          theme={theme}
          campaign={{ title: `Etap ${stage.id}: ${stage.title}`, reward: stage.reward && (THEMES.find((t) => t.id === stage.reward) || {}).name }}
          onFinish={(o) => recordStage(stage.id, o)}
          onBack={() => setScreen('campaign')}
          onNew={() => playStage(stage)}
          onAnalyze={(...a) => { a[4] = 'campaign'; openAnalysis(...a); }}
        />
      )}
      {screen === 'tournament' && <Tournament onBack={() => setScreen('home')} onPlay={playTournament} />}
      {screen === 'tournamentGame' && tMatch && (
        <Game
          key={gameKey}
          tc={TIME_CONTROLS[4]}
          bot={bot}
          theme={theme}
          campaign={{ title: `Turniej · runda ${tMatch.round}`, mode: 'tournament' }}
          onFinish={(o) => { if (tDone.current === gameKey) return; tDone.current = gameKey; recordTournamentGame(o); }}
          onBack={() => setScreen('tournament')}
          onNew={() => setScreen('tournament')}
          onAnalyze={(...a) => { a[4] = 'tournament'; openAnalysis(...a); }}
        />
      )}
      {screen === 'mistakes' && <MistakesScreen theme={theme} onBack={() => setScreen('home')} />}
      {screen === 'famous' && <FamousGames theme={theme} onBack={() => setScreen('home')} />}
      {screen === 'lessons' && <Lessons theme={theme} onBack={() => setScreen('home')} />}
      {screen === 'duel' && <BotDuel theme={theme} onBack={() => setScreen('home')} onAnalyze={openAnalysis} />}
      {screen === 'friend' && player && (
        <Friend user={player} timeControls={TIME_CONTROLS.filter((t) => t.base > 0)} joinCode={joinCode} onBack={() => { setJoinCode(null); setScreen('home'); }} onRanking={() => { setJoinCode(null); setScreen('friends'); }} />
      )}
      {screen === 'daily' && <Puzzles daily user={user} theme={theme} onBack={() => setScreen('home')} />}
      {screen === 'achievements' && <AchievementsScreen onBack={() => setScreen('home')} />}
      {screen === 'bot' && (
        <Game
          key={gameKey}
          tc={TIME_CONTROLS[4]}
          variant={bot && !bot.coach ? { id: variant } : null}
          bot={bot}
          theme={theme}
          onBack={() => setScreen(bot && bot.coach ? 'coach' : 'home')}
          onNew={bot && bot.coach ? () => playCoach(coachCfg) : playBot}
          onAnalyze={openAnalysis}
        />
      )}
      {screen === 'coaches' && (
        <CoachList onBack={() => setScreen('home')} onPick={(c) => { setCoachSel(c); setScreen('coach'); }} />
      )}
      {screen === 'coach' && coachSel && (
        <CoachProfile
          key={coachSel.id}
          coach={coachSel}
          onBack={() => setScreen('coaches')}
          onPlayBot={(side) => playCoach({ coach: coachSel, mode: 'bot', elo: coachSel.elo, side })}
          onTrain={(elo, side) => playCoach({ coach: coachSel, mode: 'trainer', elo, side })}
        />
      )}
      {screen === 'puzzles' && <Puzzles user={user} theme={theme} onBack={() => setScreen('home')} onRush={() => setScreen('rush')} />}
      {screen === 'rush' && <PuzzleRush theme={theme} onBack={() => setScreen('puzzles')} />}
      {screen === 'analysis' && analysis && (
        <Analysis moves={analysis.moves} myColor={analysis.myColor} coach={analysis.coach} gameId={analysis.gameId} start={analysis.start} theme={theme} onBack={() => setScreen(analysis.back)} prefCoach={settings.analysisCoach} onPickCoach={(id) => changeSettings({ ...settings, analysisCoach: id })} />
      )}
      {screen === 'online' && (
        <OnlineGame
          key={gameKey}
          tc={tc.base ? tc : TIME_CONTROLS[1]}
          user={player}
          theme={theme}
          onBack={() => setScreen('home')}
          onNew={() => { setGameKey((k) => k + 1); if (Net.FRIEND) { setJoinCode(null); setScreen('friend'); } }}
          onAnalyze={openAnalysis}
        />
      )}
      {screen === 'auth' && (
        <Auth
          onBack={() => setScreen('home')}
          onDone={(token, u) => {
            Net.saveToken(token);
            startSession(token, u);
            if (afterLogin === 'online') setGameKey((k) => k + 1);
            setScreen(afterLogin);
          }}
        />
      )}
      {screen === 'friends' && <FriendsRanking onBack={() => setScreen('home')} onPlay={() => openFriend(null)} />}
      {screen === 'leaderboard' && <Leaderboard user={user} onBack={() => setScreen('home')} />}
      {screen === 'openings' && <OpeningTrainer theme={theme} onBack={() => setScreen('home')} />}
      {screen === 'profile' && (
        <Profile
          user={user}
          onBack={() => setScreen('home')}
          onAchievements={() => setScreen('achievements')}
          onOpenGame={(g) => openAnalysis(g.moves, g.myColor, g.coachId ? coachById(g.coachId) : null, g.id, 'profile', { variant: g.variant, pos: g.pos, odds: g.odds })}
        />
      )}
      {screen === 'settings' && <Settings settings={settings} onChange={changeSettings} onBack={() => setScreen('home')} />}
      {toast && (
        <Pressable onPress={() => { setToast(null); setScreen('achievements'); }} style={styles.toast}>
          <Text style={{ fontSize: 26 }}>{toast.icon}</Text>
          <View style={{ flexShrink: 1 }}>
            <Text style={{ color: UI.gold, fontWeight: '900', fontSize: 12 }}>🏅 NOWE OSIĄGNIĘCIE</Text>
            <Text style={{ color: UI.text, fontWeight: '800', fontSize: 15 }}>{toast.name}</Text>
          </View>
        </Pressable>
      )}
    </View>
  );
}

/* ---------------------------- EKRAN GŁÓWNY ---------------------------- */

function Logo() {
  const { width } = useWindowDimensions();
  const small = width < 480; // telefon: nazwa i przyciski muszą się zmieścić w jednym rzędzie
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: small ? 8 : 10, flexShrink: 1 }}>
      <Image source={require('./assets/logo.png')} style={[styles.logoBox, small && { width: 40, height: 40 }]} />
      <Text noTr numberOfLines={1} style={[styles.logoText, small && { fontSize: width < 360 ? 17 : 21, letterSpacing: 0 }]}>Brilliant Rook<Text noTr style={{ color: '#ffd34d' }}>!!</Text></Text>
    </View>
  );
}

function UserCard({ user, onLogin, onLogout, onLeaderboard }) {
  if (!user) {
    return (
      <Pressable onPress={onLogin} style={[styles.card, styles.rowBetween]}>
        <View style={{ flex: 1 }}>
          <Text style={styles.cardTitle}>Zaloguj się</Text>
          <Text style={{ color: UI.muted, marginTop: -6 }}>Konto jest potrzebne do gry online i rankingu.</Text>
        </View>
        <Text style={styles.back}>Wejdź ›</Text>
      </Pressable>
    );
  }
  return (
    <View style={styles.card}>
      <View style={styles.rowBetween}>
        <Text style={styles.cardTitle}>👤 {user.username}</Text>
        <Pressable onPress={onLogout}><Text style={{ color: UI.muted }}>Wyloguj</Text></Pressable>
      </View>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        {[['Bullet', user.bullet], ['Blitz', user.blitz], ['Rapid', user.rapid], ['Zadania', user.puzzle != null ? user.puzzle : '–']].map(([n, r]) => (
          <View key={n} style={styles.statBox}>
            <Text style={styles.statNum}>{r}</Text>
            <Text style={styles.chipSub}>{n}</Text>
          </View>
        ))}
      </View>
      <Pressable onPress={onLeaderboard} style={[styles.bigBtn, styles.bigBtnGhost, { paddingVertical: 11 }]}>
        <Text style={[styles.bigBtnText, { color: UI.text }]}>🏆 Ranking graczy</Text>
      </Pressable>
    </View>
  );
}

// Okienko „nowa partia”: ustawienia wybranego trybu (komputer / we dwóch / online) i przycisk „Graj”.
function PlaySheet({ kind, onClose, tc, setTc, variant, setVariant, botLevel, setBotLevel, botSide, setBotSide, botOdds, setBotOdds, onBot, onPlay, onOnline }) {
  const info = Net.BOT_LEVELS.find((l) => l.level === botLevel);
  const title = { bot: '🤖 Z komputerem', local: '👥 We dwóch', online: '🌍 Online' }[kind];
  const go = () => { onClose(); (kind === 'bot' ? onBot : kind === 'local' ? onPlay : onOnline)(); };
  const chipRow = (items, value, set, small) => (
    <View style={styles.chips}>
      {items.map(([k, l, sub]) => (
        <Pressable key={k} onPress={() => set(k)} style={[small ? styles.levelChip : styles.chip, value === k && styles.chipActive]}>
          <Text style={[styles.chipLabel, { fontSize: small ? 14 : 16 }, value === k && { color: UI.bg }]}>{l}</Text>
          {sub ? <Text style={[styles.chipSub, value === k && { color: UI.accentDark }]}>{sub}</Text> : null}
        </Pressable>
      ))}
    </View>
  );
  return (
    <Modal transparent visible={!!kind} animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.sheetBg} onPress={onClose}>
        <Pressable style={styles.sheet} onPress={() => {}}>
          <View style={styles.rowBetween}>
            <Text style={[styles.cardTitle, { marginBottom: 0, fontSize: 20 }]}>{title}</Text>
            <Pressable onPress={onClose} hitSlop={12}><Text style={{ color: UI.muted, fontSize: 22 }}>✕</Text></Pressable>
          </View>
          <ScrollView style={{ maxHeight: 520 }} contentContainerStyle={{ gap: 6, paddingTop: 6 }}>
            {kind === 'bot' && (
              <>
                <Text style={styles.sheetLabel}>Poziom</Text>
                {chipRow(Net.BOT_LEVELS.map((l) => [l.level, l.name, '~' + l.elo]), botLevel, setBotLevel, true)}
                <Text style={styles.sheetLabel}>Grasz</Text>
                {chipRow([['w', '♔ Białymi'], ['random', '🎲 Losowo'], ['b', '♚ Czarnymi']], botSide, setBotSide, true)}
              </>
            )}
            {kind !== 'bot' && (
              <>
                <Text style={styles.sheetLabel}>Tempo</Text>
                {chipRow(TIME_CONTROLS.filter((t) => kind !== 'online' || t.base > 0).map((t) => [t.label, t.label, t.name]), tc.base || kind !== 'online' ? tc.label : null, (k) => setTc(TIME_CONTROLS.find((t) => t.label === k)))}
              </>
            )}
            {kind !== 'online' && (
              <>
                <Text style={styles.sheetLabel}>Wariant</Text>
                <VariantPicker value={variant} onChange={setVariant} />
              </>
            )}
            {kind === 'bot' && variant === 'standard' && (
              <>
                <Text style={styles.sheetLabel}>Fora dla Ciebie</Text>
                {chipRow(C.ODDS.map((o) => [o.id, o.id === 'none' ? 'Brak' : o.short]), botOdds, setBotOdds, true)}
              </>
            )}
          </ScrollView>
          <Pressable onPress={go} disabled={kind === 'online' && !tc.base} style={({ pressed }) => [styles.bigBtn, kind === 'online' && !tc.base && { opacity: 0.4 }, pressed && { transform: [{ scale: 0.98 }] }]}>
            <Text style={styles.bigBtnText}>▶ Graj{kind === 'bot' && info ? ` · ${info.name}` : ''}</Text>
          </Pressable>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

// Kafelek menu: ikona w kolorowym kółku, nazwa i (opcjonalnie) krótki dopisek.
function Tile({ icon, label, sub, color, onPress, wide, w }) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.tile, w && { width: w }, wide && styles.tileWide, pressed && { transform: [{ scale: 0.96 }], opacity: 0.85 }]}>
      <View style={[styles.tileIcon, { backgroundColor: color + '2e', borderColor: color + '66' }]}>
        <Text style={{ fontSize: 24 }}>{icon}</Text>
      </View>
      <Text style={styles.tileLabel} numberOfLines={1}>{label}</Text>
      {sub ? <Text style={[styles.tileSub, { color }]} numberOfLines={1}>{sub}</Text> : null}
      <View style={[styles.tileGlow, { backgroundColor: color }]} />
    </Pressable>
  );
}

function Home({ tc, setTc, theme, onSettings, user, onPlay, onOnline, onLogin, onLogout, onLeaderboard, botLevel, setBotLevel, botSide, setBotSide, onBot, botOdds, setBotOdds, onPuzzles, onCoaches, onProfile, onOpenings, variant, setVariant, daily, onCampaign, onDuel, onFriend, onDaily, onAchievements, onOpen }) {
  const [sheet, setSheet] = useState(null); // 'bot' | 'local' | 'online'
  const { width } = useWindowDimensions();
  const acc = useAccount();
  const [gridW, setGridW] = useState(0); // prawdziwa szerokość (bez paska przewijania)
  const start = useMemo(() => C.initialState(), []);
  const streak = daily && daily.streak ? `🔥 ${daily.streak}` : daily && daily.today === 'solved' ? '✅' : null;
  const info = Net.BOT_LEVELS.find((l) => l.level === botLevel);
  const heroBoard = Math.min(150, Math.max(110, (Math.min(width, 760) - 32) * 0.34));
  const section = (t) => <Text style={styles.section}>{t}</Text>;
  // Kafelki: 4 w rzędzie (2 na wąskim telefonie), zawsze równej szerokości.
  const innerW = gridW || Math.min(width - 32, 760);
  const cols = innerW >= 520 ? 4 : 2;
  const tw = Math.floor((innerW - 10 * (cols - 1)) / cols);
  return (
    <ScrollView contentContainerStyle={[styles.page, { paddingTop: TOP_PAD }]}>
      <View style={styles.homeInner} onLayout={(e) => setGridW(Math.floor(e.nativeEvent.layout.width))}>
        <View style={styles.rowBetween}>
          <Logo />
          <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
            <Pressable onPress={user || !Net.ONLINE ? onProfile : onLogin} aria-label={tr('Profil')} style={[styles.pill, width < 480 && { paddingHorizontal: 11 }]}>
              {width < 480 ? <Text style={{ fontSize: 17 }}>👤</Text> : acc ? <Text noTr style={[styles.pillText, { maxWidth: 190 }]} numberOfLines={1}>👤 {acc.nick}</Text> : <Text style={styles.pillText} numberOfLines={1}>👤 {user ? user.username : Net.ONLINE ? 'Zaloguj' : 'Profil'}</Text>}
            </Pressable>
            <Pressable onPress={onSettings} aria-label={tr('Ustawienia')} style={[styles.pill, { paddingHorizontal: 11 }]}><Text style={{ fontSize: 17 }}>⚙️</Text></Pressable>
          </View>
        </View>

        {/* Szybka partia: podgląd planszy w wybranym motywie i jeden duży przycisk. */}
        <View style={[styles.heroCard, { borderColor: theme.frame || UI.border }]}>
          <View style={{ flex: 1, gap: 10 }}>
            <Text style={styles.heroTitle}>Twoja partia</Text>
            <Pressable onPress={() => setSheet('bot')} style={({ pressed }) => [styles.heroBtn, pressed && { transform: [{ scale: 0.97 }] }]}>
              <Text style={styles.bigBtnText}>▶ Graj z komputerem</Text>
            </Pressable>
            <Text style={{ color: UI.muted, fontWeight: '700' }}>{info ? `${info.name} · ~${info.elo}` : ''}{variant !== 'standard' ? ` · ${C.variantById(variant).icon} ${C.variantById(variant).name}` : ''}</Text>
          </View>
          <View pointerEvents="none" style={{ borderRadius: 8, overflow: 'hidden' }}>
            <Board state={start} size={heroBoard} flipped={false} selected={-1} targets={[]} lastMove={null} checkSq={-1} theme={theme} onDown={() => false} onTap={() => {}} onDrop={() => {}} readOnly />
          </View>
        </View>

        {section('Graj')}
        <View style={styles.tileGrid}>
          <Tile w={tw} icon="🎓" label="Z trenerem" sub="postacie" color={UI.blue} onPress={onCoaches} />
          <Tile w={tw} icon="👥" label="We dwóch" sub={tc.label} color="#4fd0ff" onPress={() => setSheet('local')} />
          {(Net.ONLINE || Net.FRIEND) && <Tile w={tw} icon="🤝" label="Ze znajomym" sub="link · kod" color={UI.gold} onPress={onFriend} />}
          {Net.ONLINE && <Tile w={tw} icon="🌍" label="Online" sub={tc.base ? tc.label : 'ranking'} color={UI.accent} onPress={() => setSheet('online')} />}
          <Tile w={tw} icon="🏰" label="Kampania" sub="12 etapów" color="#e0b44c" onPress={onCampaign} />
          <Tile w={tw} icon="🏆" label="Turniej" color="#f5c451" onPress={() => onOpen('tournament')} />
          <Tile w={tw} icon="🍿" label="Pojedynek" sub="oglądaj" color="#ff7a59" onPress={onDuel} />
          <Tile w={tw} icon="🤖" label="Komputer" sub={info ? info.name : ''} color="#9b6cf0" onPress={() => setSheet('bot')} />
        </View>

        {section('Ćwicz')}
        <View style={styles.tileGrid}>
          <Tile w={tw} icon="📅" label="Zadanie dnia" sub={streak} color="#ff8a3d" onPress={onDaily} />
          <Tile w={tw} icon="🧩" label="Zadania" color="#ff9f43" onPress={onPuzzles} />
          <Tile w={tw} icon="📚" label="Lekcje" color="#ff9fd1" onPress={() => onOpen('lessons')} />
          <Tile w={tw} icon="📚" label="Debiuty" color="#7cd67a" onPress={onOpenings} />
          <Tile w={tw} icon="📜" label="Słynne partie" color="#c9a27a" onPress={() => onOpen('famous')} />
          <Tile w={tw} icon="🔁" label="Twoje błędy" color="#ff5c5c" onPress={() => onOpen('mistakes')} />
        </View>

        {section('Ty')}
        <View style={styles.tileGrid}>
          <Tile w={tw} icon="👤" label="Profil" color={UI.blue} onPress={onProfile} />
          <Tile w={tw} icon="🏅" label="Osiągnięcia" color={UI.gold} onPress={onAchievements} />
          {Net.ONLINE && <Tile w={tw} icon="📊" label="Ranking" color={UI.accent} onPress={user ? onLeaderboard : onLogin} />}
          {Net.FRIEND && <Tile w={tw} icon="🏆" label="Znajomi" sub="ranking" color={UI.accent} onPress={() => onOpen('friends')} />}
          <Tile w={tw} icon={theme.icon || '⚙️'} label="Wygląd" sub={theme.name} color="#9aa3b5" onPress={onSettings} />
        </View>

        {user && (
          <Pressable onPress={onLogout} style={{ alignSelf: 'center', padding: 10, marginTop: 6 }}>
            <Text style={{ color: UI.muted }}>Wyloguj ({user.username})</Text>
          </Pressable>
        )}
      </View>
      <PlaySheet
        kind={sheet}
        onClose={() => setSheet(null)}
        {...{ tc, setTc, variant, setVariant, botLevel, setBotLevel, botSide, setBotSide, botOdds, setBotOdds, onBot, onPlay, onOnline }}
      />
    </ScrollView>
  );
}

/* ------------------------------- PARTIA ------------------------------- */

// Pasek z zasadami wariantu (i licznikiem szachów w „Trzech szachach”).
function VariantInfo({ state }) {
  if (!state.variant || state.variant === 'standard') return null;
  const v = C.variantById(state.variant);
  const dots = (n) => '●'.repeat(Math.min(3, n)) + '○'.repeat(Math.max(0, 3 - n));
  let text;
  if (v.id === 'threecheck') text = `Szachy — białe: ${dots(state.checks.w)}  ·  czarne: ${dots(state.checks.b)}`;
  else if (v.id === 'koth') text = 'Wprowadź króla na złote pola (d4, e4, d5, e5) — wygrywasz od razu.';
  else if (v.id === 'fog') text = 'Widzisz tylko pola w zasięgu swoich bierek. Nie ma szachów — pilnuj króla, bo przeciwnik może go po prostu zbić.';
  else text = 'Losowe ustawienie figur. Roszada: przeciągnij króla na własną wieżę.';
  return (
    <View style={[styles.coachBox, { borderLeftColor: UI.gold }]}>
      <Text style={[styles.coachText, { fontWeight: '800', color: UI.gold }]}>{v.icon} {v.name}</Text>
      <Text style={[styles.coachText, { flex: 1 }]}>{text}</Text>
    </View>
  );
}


// bot = { level, color } — kolor, którym gra KOMPUTER (brak = dwie osoby na jednym urządzeniu)
// variant = { id, pos } — wariant gry (pos: numer ustawienia Chess960)
// campaign = { title } — partia z kampanii; onFinish(outcome) zgłasza wynik ('win' | 'loss' | 'draw')
function Game({ tc, theme, onBack, onNew, bot, onAnalyze, variant, campaign, onFinish }) {
  const acc = useAccount();
  const { width, height } = useWindowDimensions();
  const wide = width >= 900;
  const boardSize = Math.floor(
    wide ? Math.min(height - 170, width - 440, 760) : Math.min(width - 16, height - TOP_PAD - 300, 640)
  );

  // Ustawienie początkowe ustalamy raz (Chess960: losowy numer), żeby dało się je odtworzyć w analizie.
  const [start] = useState(() => {
    const id = C.variantById(variant && variant.id).id;
    // Fora: komputer/postać gra bez wybranej bierki (tylko zwykłe szachy).
    const odds = bot && bot.odds && bot.odds !== 'none' && id === 'standard' ? { color: bot.color, piece: bot.odds } : null;
    return { variant: id, pos: id === 'chess960' ? (variant.pos != null ? variant.pos : C.random960()) : null, odds };
  });
  const [state, setState] = useState(() => C.startState(start));
  const vinfo = C.variantById(state.variant);
  const initKey = useRef(C.positionKey(state)).current;
  const [history, setHistory] = useState([]);
  const [sel, setSel] = useState(-1);
  const [flipped, setFlipped] = useState(!!bot && bot.color === 'w');
  const [hint, setHint] = useState(null);
  const [hintBusy, setHintBusy] = useState(false);
  const [botError, setBotError] = useState(null);
  const [retry, setRetry] = useState(0);
  const botTurn = !!bot && state.turn === bot.color;
  // Postać (trener/bot z osobowością). trainer = gracz wybrał siłę, są podpowiedzi i cofanie.
  const coach = bot && bot.coach;
  const trainer = !!coach && bot.mode === 'trainer';
  const helpers = !bot || !coach || trainer;
  const [say, setSay] = useState(() => (coach ? pick(coach.lines.greet) : null));
  const talking = useTalking(coach ? say : null);
  const { mood, moodKey, feel } = useMood();
  // Postać mówi na głos każdą nową kwestię.
  useEffect(() => { if (coach && say) speak(coach.id, say); }, [say]);
  useEffect(() => () => stopVoice(), []);
  const moodRef = useRef('neutral');
  moodRef.current = mood;
  const [premove, setPremove] = useState(null); // { from, to } — ruch zaplanowany w turze komputera
  const announced = useRef(false);
  const reactSeq = useRef(0);
  const recorded = useRef(false);
  const [promo, setPromo] = useState(null);
  const [result, setResult] = useState(null);
  const timed = tc.base > 0;
  const [clocks, setClocks] = useState({ w: tc.base * 1000, b: tc.base * 1000 });
  const moveScroll = useRef(null);
  const [soundOn, setSoundOn] = useState(true);
  useEffect(() => S.setSoundOn(soundOn), []);

  // W turze komputera pokazujemy pola możliwego premove'u (zasięg bierki), w swojej — legalne ruchy.
  const targets = useMemo(
    () => (sel < 0 ? [] : botTurn ? C.premoveTargets(state.board, sel, state.variant) : C.legalMoves(state, sel)),
    [state, sel, botTurn]
  );
  const lastMove = history.length ? history[history.length - 1].move : null;
  const checkSq = C.inCheck(state) ? C.kingSq(state.board, state.turn) : -1;
  // Mgła wojny: z komputerem widzimy za siebie, we dwóch — za tego, kto ma ruch.
  // Po każdym ruchu we dwóch plansza się zasłania, żeby można było przekazać telefon.
  const fogMode = state.variant === 'fog';
  const viewer = bot ? C.opp(bot.color) : state.turn;
  const [cover, setCover] = useState(false);
  const fogMem = useRef(null); // pamięć komputera: gdzie ostatnio widział nasze bierki
  const fogSet = useMemo(
    () => (fogMode && !result ? (cover ? new Set() : C.visibleSquares(state, viewer)) : null),
    [fogMode, result, cover, state, viewer]
  );
  const shownFlipped = fogMode && !bot && !result ? viewer === 'b' : flipped;

  // Zegar: rusza po pierwszym ruchu białych.
  useEffect(() => {
    if (!timed || result || history.length === 0) return;
    let last = Date.now();
    const turn = state.turn;
    const id = setInterval(() => {
      const now = Date.now();
      const dt = now - last;
      last = now;
      setClocks((c) => ({ ...c, [turn]: Math.max(0, c[turn] - dt) }));
    }, 100);
    return () => clearInterval(id);
  }, [state, result, history.length === 0]);

  useEffect(() => {
    if (!timed || result) return;
    for (const col of ['w', 'b']) {
      if (clocks[col] <= 0) {
        const winnerHasMaterial = state.board.some((p) => p && p.c === C.opp(col) && p.t !== 'K');
        setResult(
          winnerHasMaterial
            ? { result: col === 'w' ? '0-1' : '1-0', reason: 'Koniec czasu' }
            : { result: '½-½', reason: 'Koniec czasu, brak materiału do mata' }
        );
      }
    }
  }, [clocks]);

  // Ruch komputera (Stockfish na serwerze). Krótka pauza, żeby nie odpowiadał nienaturalnie szybko.
  useEffect(() => {
    setHint(null);
    if (!botTurn || result) return;
    let cancelled = false;
    const started = Date.now();
    setBotError(null);
    // Postać „myśli” (chyba że właśnie reaguje na nasz ruch — wtedy nie przerywamy reakcji).
    if (coach && moodRef.current === 'neutral') feel('thinking', 0);
    // Postać najpierw gra swoje prawdziwe debiuty (książka), dopiero potem liczy silnik na jej Elo.
    // Trener na bardzo niskim poziomie nie gra teorii — to byłoby nienaturalne.
    // Książka debiutów tylko w zwykłych szachach (w Chess960 ustawienie jest inne).
    const book = coach && state.variant === 'standard' && !start.odds && (bot.mode === 'bot' || bot.elo >= 1000) ? bookMove(coach, history.map((h) => C.toUci(h.move)), bot.color) : null;
    const [lo, hi] = (coach && coach.thinkMs) || [450, 850];
    // Mgła wojny: gdy można zbić króla, robimy to bez pytania silnika (taka pozycja jest dla niego niepoprawna).
    const kill = C.kingCapture(state);
    // Mgła wojny: komputer gra uczciwie — liczy na pozycji, którą widzi i pamięta, nie na prawdziwej.
    let fen = C.toFEN(state);
    if (fogMode && !kill) {
      if (!fogMem.current) fogMem.current = C.fogMemory(history.length ? history[0].before : state, bot.color);
      const belief = C.fogBelief(state, bot.color, fogMem.current);
      fogMem.current = belief.mem;
      fen = belief.fen;
    }
    // Claude: co jakiś czas (losowo) nielegalny ruch, który i tak zostaje na planszy.
    // Silnik ocenia najsensowniejsze nielegalne ruchy i Claude gra ten najlepszy — ale tylko gdy
    // naprawdę mu się opłaca (nie gorszy niż zwykły ruch); inaczej gra normalnie.
    let chaos = null;
    const tryChaos = coach && coach.chaos && !book && !kill && !fogMode && history.length >= 4 && Math.random() < coach.chaos;
    const pickChaos = async () => {
      const cands = C.chaosCandidates(state, 8);
      if (!cands.length) return false;
      const mine = (e) => (bot.color === 'w' ? winPct(e) : 100 - winPct(e));
      const evs = await Net.analyze([fen, ...cands.map((m) => C.toFEN(C.applyMove(state, m)))], 9);
      let best = -1;
      cands.forEach((m, i) => { if (best < 0 || mine(evs[i + 1]) > mine(evs[best + 1])) best = i; });
      if (mine(evs[best + 1]) < mine(evs[0]) - 1) return false;
      chaos = cands[best];
      return true;
    };
    const normal = () => kill
      ? Promise.resolve(C.toUci(kill))
      : book
      ? Promise.resolve(book.uci)
      : Net.engineMove(fen, coach ? { elo: (bot.mode === 'bot' && coach.playElo) || bot.elo } : { level: bot.level }).catch((e) => { if (fogMode) return null; throw e; });
    const ask = tryChaos ? pickChaos().catch(() => false).then((ok) => (ok ? null : normal())) : normal();
    // Gdyby silnik (i zapasowy serwer) w ogóle nie odpowiedział — po 30 s błąd i przycisk „Ponów” zamiast wiecznego „myśli…”.
    let limit;
    const watchdog = new Promise((_, rej) => { limit = setTimeout(() => rej(new Error('Komputer nie odpowiada — kliknij „Ponów”')), 30000); });
    Promise.race([ask, watchdog])
      .finally(() => clearTimeout(limit))
      .then((uci) => {
        const wait = Math.max(0, lo + Math.random() * (hi - lo) - (Date.now() - started));
        setTimeout(() => {
          if (cancelled) return;
          // Król Wzgórza / Trzy szachy: Stockfish zna tylko zwykłe zasady — poprawiamy jego ruch.
          const m = chaos || C.variantBotMove(state, C.moveFromUci(state, uci));
          if (!m) return setBotError('Komputer nie znalazł ruchu');
          commit(m);
          if (!coach) return;
          const after = C.applyMove(state, m);
          if (C.gameStatus(after, 1)) return; // koniec partii — reakcję ustawi efekt wyniku
          if (moodRef.current === 'thinking') feel('neutral');
          if (chaos) {
            setSay(pick(coach.lines.illegal || coach.lines.capture));
            feel('smug');
          } else if (book && book.sure && !announced.current && history.length >= 2) {
            announced.current = true;
            setSay(pick(coach.lines.opening, { name: book.name }));
            feel('happy');
          } else if (book) {
            // W debiucie z książki postać nie komentuje bić — to często poświęcenia.
          } else if (C.inCheck(after) && Math.random() < 0.5) {
            setSay(pick(coach.lines.check));
            feel('smug');
          } else if (m.captured && Math.random() < 0.3) {
            setSay(pick(coach.lines.capture));
            feel('happy');
          }
        }, wait);
      })
      .catch((e) => !cancelled && setBotError(e.message));
    return () => { cancelled = true; clearTimeout(limit); };
  }, [state, result, retry]);

  // Trener: podpowiedź najlepszego ruchu (strzałka na planszy).
  async function askHint() {
    if (result || botTurn || hintBusy) return;
    setHintBusy(true);
    try {
      const [r] = await Net.analyze([C.toFEN(state)], 14);
      const m = C.moveFromUci(state, r.best);
      if (m) setHint({ from: m.from, to: m.to, san: C.toSAN(state, m) });
    } catch (e) {
      setBotError(e.message);
    }
    setHintBusy(false);
  }

  function commit(m) {
    const san = C.toSAN(state, m);
    const ns = C.applyMove(state, m);
    const key = C.positionKey(ns);
    const entry = { before: state, clocks, move: m, san, key };
    const nh = [...history, entry];
    setHistory(nh);
    setState(ns);
    setSel(-1);
    setPromo(null);
    if (timed && tc.inc) setClocks((c) => ({ ...c, [state.turn]: c[state.turn] + tc.inc * 1000 }));
    const reps = nh.filter((h) => h.key === key).length + (initKey === key ? 1 : 0);
    const st = C.gameStatus(ns, reps);
    if (st) setResult(st);
    if (fogMode && !bot && !st) setCover(true);
    S.play(st ? 'end' : C.inCheck(ns) ? 'check' : m.captured ? 'capture' : m.flag === 'K' || m.flag === 'Q' ? 'castle' : 'move');
    if (coach && !st && state.turn !== bot.color) react(state, ns, m, nh.length);
  }

  // Postać ocenia ruch gracza (szybka analiza przed/po) i komentuje go po swojemu.
  async function react(before, after, m, ply) {
    const seq = ++reactSeq.current;
    try {
      const [eb, ea] = await Net.analyze([C.toFEN(before), C.toFEN(after)], 10);
      if (seq !== reactSeq.current) return;
      const mine = (e) => (before.turn === 'w' ? winPct(e) : 100 - winPct(e));
      const drop = Math.max(0, mine(eb) - mine(ea));
      const isBest = eb.best === C.toUci(m);
      const kind = refineKind(classify(drop, isBest), {
        drop, isBest, wpBefore: mine(eb), wpAfter: mine(ea), wpSecond: eb.second ? mine(eb.second) : null,
        stateAfter: after, move: m, mover: before.turn,
      });
      const bm = eb.best && C.moveFromUci(before, eb.best);
      const best = bm ? C.toSAN(before, bm) : '?';
      let line = null, feeling = null;
      if (trainer) {
        const key = { brilliant: 'tBrilliant', great: 'tGreat', best: 'tBest', excellent: 'tGood', good: 'tGood', inaccuracy: 'tInaccuracy', mistake: 'tMistake', blunder: 'tBlunder' }[kind];
        // Przy dobrych ruchach trener nie gada za każdym razem.
        if (key !== 'tGood' || Math.random() < 0.4) line = pick(coach.lines[key] || coach.lines.tBest, { best });
        // Trener kibicuje uczniowi: cieszy się z dobrych ruchów, łapie się za głowę przy błędach.
        feeling = { tBrilliant: 'shocked', tGreat: 'happy', tBest: 'happy', tInaccuracy: 'thinking', tMistake: 'sad', tBlunder: 'shocked' }[key] || (line ? 'happy' : null);
      } else if (kind === 'brilliant' || kind === 'great') { line = pick(coach.lines.userGood); feeling = 'shocked'; }
      else if (kind === 'blunder') { line = pick(coach.lines.userBlunder); feeling = 'happy'; }
      else if (kind === 'mistake') { line = pick(coach.lines.userMistake); feeling = 'smug'; }
      else if (kind === 'best' && Math.random() < 0.35) { line = pick(coach.lines.userGood); feeling = 'shocked'; }
      if (line) setSay(line);
      if (feeling && !result) feel(feeling);
    } catch {
      /* komentarz to dodatek — błąd sieci nie przeszkadza w grze */
    }
  }

  // Koniec partii z postacią: pożegnanie i zapis bilansu.
  useEffect(() => {
    if (!coach || !result || recorded.current) return;
    recorded.current = true;
    reactSeq.current++;
    const outcome = result.result === '½-½' ? 'draw' : (result.result === '1-0') === (bot.color === 'b') ? 'win' : 'loss';
    setSay(pick(coach.lines[outcome === 'draw' ? 'draw' : outcome === 'win' ? 'lose' : 'win']));
    feel(outcome === 'draw' ? 'thinking' : outcome === 'win' ? (trainer ? 'happy' : 'sad') : trainer ? 'smug' : 'happy', 0);
    recordCoachResult(coach.id, outcome);
  }, [result]);

  // Zapis partii do historii (po cofnięciu i ponownym końcu — aktualizacja tego samego wpisu).
  const savedId = useRef(null);
  useEffect(() => {
    if (!result) return;
    const myColor = bot ? C.opp(bot.color) : null;
    // Turniej: wynik liczy się także po poddaniu przed pierwszym ruchem.
    if (!history.length) { if (campaign && campaign.mode === 'tournament' && onFinish) onFinish(outcomeFor(result.result, myColor)); return; }
    const entry = {
      mode: !bot ? 'local' : campaign ? campaign.mode || 'campaign' : coach ? (trainer ? 'trainer' : 'coach') : 'bot',
      opponent: bot ? (coach ? coach.name : botInfo.name) : 'Gracz 2',
      opponentElo: bot ? botInfo.elo : null,
      coachId: coach ? coach.id : null,
      myColor,
      result: result.result,
      outcome: outcomeFor(result.result, myColor),
      reason: result.reason,
      tc: tc.label,
      variant: start.variant,
      pos: start.pos,
      odds: start.odds,
      moves: history.map((h) => h.move),
    };
    if (savedId.current) updateGame(savedId.current, entry);
    else savedId.current = addGame(entry);
    if (onFinish && entry.outcome) onFinish(entry.outcome);
  }, [result]);

  // Efekty końca partii: przy macie najpierw „SZACH-MAT!” nad planszą (chwila na obejrzenie
  // ostatniego ruchu), dopiero potem okno wyniku; przy wygranej — konfetti.
  const [matePause, setMatePause] = useState(false);
  useEffect(() => {
    if (!result || !/mat/i.test(result.reason || '') || result.hidden) return;
    setMatePause(true);
    const id = setTimeout(() => setMatePause(false), 1900);
    return () => clearTimeout(id);
  }, [result && result.reason]);
  const iWon = !!result && result.result !== '½-½' && (bot ? (result.result === '1-0') === (bot.color === 'b') : /mat/i.test(result.reason || ''));
  const [gifBusy, setGifBusy] = useState(null); // null | 'busy' | tekst komunikatu
  async function exportGif() {
    if (gifBusy === 'busy') return;
    setGifBusy('busy');
    try {
      const blob = await makeGameGif({ moves: history.map((h) => h.move), start, theme, color: bot ? C.opp(bot.color) : 'w', result });
      setGifBusy(await saveGif(blob, `brilliant-rook-${new Date().toISOString().slice(0, 10)}.gif`));
    } catch (e) {
      setGifBusy(e && e.name === 'AbortError' ? null : 'Nie udało się zapisać GIF-a.');
    }
  }

  // Premove: gdy wraca nasza kolej, wykonujemy zaplanowany ruch (jeśli jest legalny; promocja = hetman).
  useEffect(() => {
    if (!premove || botTurn) return;
    const pm = premove;
    setPremove(null);
    if (result || promo) return;
    const ms = C.legalMoves(state, pm.from).filter((m) => m.to === pm.to);
    const m = ms.find((x) => !x.promo || x.promo === 'Q');
    if (m) commit(m);
  }, [state, botTurn]);

  // Auto-debiut: aplikacja sama gra nasze ruchy wybranego systemu (np. London), aż do zatrzymania,
  // szacha, zagrożenia bierki albo gdy ruchu systemu nie da się bezpiecznie zagrać.
  const [auto, setAuto] = useState(null);
  const [autoPick, setAutoPick] = useState(false);
  const [autoNote, setAutoNote] = useState(null);
  const autoSystems = bot && !['chess960', 'fog'].includes(start.variant) && !start.odds
    ? enabledOpenings().filter((x) => x.color === C.opp(bot.color)) : [];
  useEffect(() => {
    if (!auto || !bot || result || promo || botTurn || premove) return;
    const t = setTimeout(() => {
      // Przeciwnik właśnie coś zbił — przy systemie trzeba odbić albo pomyśleć, więc oddajemy ruch graczowi.
      const last = history[history.length - 1];
      const oppCaptured = !!(last && last.move.captured && last.before.turn === bot.color);
      const r = autoMove(state, auto, history.map((h) => C.toUci(h.move)), oppCaptured);
      if (r.move) return commit(r.move);
      setAuto(null);
      setAutoNote({
        offbook: 'Przeciwnik zszedł z teorii tego debiutu — auto-debiut zatrzymany, dalej graj sam.',
        capture: 'Przeciwnik coś zbił — auto-debiut zatrzymany, odbij sam.',
        check: 'Szach! Auto-debiut zatrzymany — dalej graj sam.',
        threat: 'Przeciwnik atakuje Twoją bierkę — auto-debiut zatrzymany, dalej graj sam.',
        unsafe: 'Następny ruch systemu postawiłby bierkę pod bicie — auto-debiut zatrzymany.',
        blocked: 'Następnego ruchu systemu nie da się zagrać — auto-debiut zatrzymany.',
      }[r.stop] || (auto.kind === 'line' ? 'Koniec linii z teorii — dalej graj sam.' : 'System ustawiony! Dalej graj sam.'));
    }, 450);
    return () => clearTimeout(t);
  }, [auto, state, botTurn, result, promo, premove]);
  const startAuto = (x) => { setAutoPick(false); setAutoNote(null); setAuto(x); };
  const stopAuto = () => { setAuto(null); setAutoNote('Auto-debiut zatrzymany.'); };

  function tryMove(from, to) {
    const ms = C.legalMoves(state, from).filter((m) => m.to === to);
    if (ms.length > 1) { setPromo(ms); return true; }
    if (ms.length === 1) { commit(ms[0]); return true; }
    return false;
  }

  // Wciśnięcie palca/myszy na polu. Zwraca true, jeśli bierkę można podnieść.
  const selBeforeDown = useRef(-1);
  // Kolor, którym ruszamy się teraz: w turze komputera — nasz kolor (premove).
  const myColor = botTurn ? C.opp(bot.color) : state.turn;

  function setPre(from, to) {
    if (!C.premoveTargets(state.board, from, state.variant).some((m) => m.to === to)) return false;
    setPremove({ from, to });
    setSel(-1);
    S.tick();
    return true;
  }

  function onDown(sq) {
    if (result || promo || cover) return false;
    const p = state.board[sq];
    const isTarget = sel >= 0 && targets.some((m) => m.to === sq);
    if (isTarget && !(botTurn && p && p.c === myColor)) return false; // to pole docelowe — obsłuży onTap
    if (p && p.c === myColor) {
      if (botTurn) setPremove(null);
      selBeforeDown.current = sel;
      setSel(sq);
      S.tick();
      return true;
    }
    return false;
  }

  function onTap(sq, picked) {
    if (result || promo) return;
    if (picked) {
      if (selBeforeDown.current === sq) setSel(-1); // drugie kliknięcie w tę samą bierkę odznacza
      return;
    }
    if (botTurn) {
      if (sel >= 0 && setPre(sel, sq)) return;
      setPremove(null); // kliknięcie gdzie indziej anuluje premove
      setSel(-1);
      return;
    }
    if (sel >= 0 && tryMove(sel, sq)) return;
    setSel(-1);
  }

  function onDrop(from, to) {
    if (result || promo) return;
    if (botTurn) { setPre(from, to); return; }
    tryMove(from, to);
  }

  function undo() {
    if (!history.length || !helpers) return;
    reactSeq.current++;
    // Z komputerem cofamy cały "pełny ruch" (komputera i nasz), żeby znów była nasza kolej.
    let n = 1;
    if (bot) {
      n = state.turn === bot.color ? 1 : 2;
      if (n > history.length) return;
    }
    const h = history[history.length - n];
    setState(h.before);
    setClocks(h.clocks);
    setHistory(history.slice(0, -n));
    setResult(null);
    setSel(-1);
    setPremove(null);
    setCover(false);
    setAuto(null);
    fogMem.current = null;
    feel('neutral');
  }

  const bottomColor = shownFlipped ? 'b' : 'w';
  const topColor = C.opp(bottomColor);
  const botInfo = bot && (coach ? { name: coach.name, elo: bot.elo } : Net.BOT_LEVELS.find((l) => l.level === bot.level));
  const names = bot
    ? { [bot.color]: coach ? `${coach.emoji} ${coach.name}${trainer ? ' (trener)' : ''}` : `🤖 ${botInfo.name}`, [C.opp(bot.color)]: (acc && acc.nick) || 'Ty' }
    : { w: 'Gracz 1 · białe', b: 'Gracz 2 · czarne' };
  const ratings = bot ? { [bot.color]: botInfo.elo } : {};
  const arrows = hint ? [{ from: hint.from, to: hint.to }] : null;
  const analyzeGame = () => onAnalyze(history.map((h) => h.move), bot ? C.opp(bot.color) : null, coach || null, savedId.current, undefined, start);
  const running = !result && history.length > 0;
  // Wyjście z trwającej partii (przycisk „wstecz” telefonu albo „‹ Menu”) — najpierw pytanie.
  const [askLeave, setAskLeave] = useState(false);
  const leave = () => (running ? setAskLeave(true) : onBack());
  useEffect(() => {
    setBackGuard(() => { if (!running) return false; setAskLeave((a) => !a); return true; });
    return () => setBackGuard(null);
  }, [running]);

  // Mgła wojny: w trakcie partii ruchy przeciwnika są ukryte.
  const sanOf = (i) => (fogMode && !result && (i % 2 === 0 ? 'w' : 'b') !== viewer ? '•••' : history[i].san);
  // Ocena każdego ruchu na bieżąco (jak w analizie) i pasek przewagi — poza mgłą wojny.
  const grading = start.variant !== 'fog';
  const { grades, ev } = useMoveGrades(history, state, grading);
  const gradeOf = (i) => grades[i] && KINDS[grades[i].kind];
  const lastGrade = history.length ? gradeOf(history.length - 1) : null;
  const pairs = [];
  for (let i = 0; i < history.length; i += 2) pairs.push([sanOf(i), history[i + 1] && sanOf(i + 1), gradeOf(i), history[i + 1] && gradeOf(i + 1)]);
  const gradeTag = (g) => (g ? <Text style={{ color: g.color, fontWeight: '900' }}> {g.icon}</Text> : null);
  const barW = grading ? 14 : 0;
  const bSize = boardSize - (grading ? barW + 6 : 0);

  const boardBlock = (
    <View style={{ width: boardSize, gap: 8 }}>
      <PlayerBar name={names[topColor]} rating={ratings[topColor]} color={topColor} clock={clocks[topColor]} timed={timed} active={running && state.turn === topColor} board={state.board} />
      <View style={{ flexDirection: 'row', gap: 6 }}>
      {grading && <EvalBar ev={ev} height={bSize} flipped={shownFlipped} width={barW} />}
      <View>
      <Board
        state={state}
        size={bSize}
        flipped={shownFlipped}
        selected={sel}
        targets={targets}
        lastMove={lastMove}
        checkSq={checkSq}
        theme={theme}
        onDown={onDown}
        onTap={onTap}
        onDrop={onDrop}
        arrows={arrows}
        premove={premove}
        fog={fogSet}
        badge={lastGrade && lastMove ? { sq: lastMove.to, icon: lastGrade.icon, color: lastGrade.color, key: history.length } : null}
      />
      {cover && !result && (
        // Mgła wojny we dwóch: zasłona między ruchami — przekaż urządzenie drugiemu graczowi.
        <View style={[StyleSheet.absoluteFill, styles.fogCover]}>
          <Text style={{ fontSize: 46 }}>🌁</Text>
          <Text style={[styles.modalTitle, { textAlign: 'center' }]}>{state.turn === 'w' ? 'Ruch białych' : 'Ruch czarnych'}</Text>
          <Text style={{ color: UI.muted, textAlign: 'center', marginBottom: 14 }}>Przekaż urządzenie drugiemu graczowi.</Text>
          <Pressable style={[styles.bigBtn, { paddingHorizontal: 28 }]} onPress={() => setCover(false)}>
            <Text style={styles.bigBtnText}>Pokaż moją planszę</Text>
          </Pressable>
        </View>
      )}
      </View>
      </View>
      <PlayerBar name={names[bottomColor]} rating={ratings[bottomColor]} color={bottomColor} clock={clocks[bottomColor]} timed={timed} active={running && state.turn === bottomColor} board={state.board} />
    </View>
  );

  const resign = () => {
    if (result) return;
    const loser = bot ? C.opp(bot.color) : state.turn;
    setResult({ result: loser === 'w' ? '0-1' : '1-0', reason: (loser === 'w' ? 'Białe' : 'Czarne') + ' poddały się' });
  };

  const actions = (
    <View style={{ gap: 8, marginTop: 12 }}>
      <VariantInfo state={state} />
      {coach && (
        <View style={[styles.coachBox, { borderLeftColor: coach.color }]}>
          <Avatar coach={coach} size={56} talking={talking} mood={mood} moodKey={moodKey} />
          <View style={{ flex: 1 }}>
            <Text style={[styles.coachText, { fontWeight: '800', color: coach.color }]}>{coach.name}{botTurn && !result ? ' · myśli…' : ''}</Text>
            <Text style={styles.coachText}>
              {botError ? '⚠️ ' + botError : hint && !result ? `Zagraj ${hint.san} (niebieska strzałka).` : say}
            </Text>
          </View>
          {botError && <ActionBtn label="↻ Ponów" onPress={() => { setBotError(null); setRetry((x) => x + 1); }} />}
        </View>
      )}
      {bot && !coach && !result && (botError || hint) && (
        <View style={styles.coachBox}>
          <Text style={styles.coachText}>
            {botError
              ? '⚠️ ' + botError
              : botTurn
              ? '🤖 Komputer myśli…'
              : hint
              ? `🎓 Trener: zagraj ${hint.san} (niebieska strzałka)`
              : fogMode
              ? '🌁 Twój ruch. Komputer też widzi tylko to, co w zasięgu jego bierek.'
              : '🎓 Twój ruch. Potrzebujesz pomocy? Kliknij „Podpowiedź”.'}
          </Text>
          {botError && <ActionBtn label="↻ Ponów" onPress={() => { setBotError(null); setRetry((x) => x + 1); }} />}
        </View>
      )}
      <View style={[styles.actions, { marginTop: 0 }]}>
        <ActionBtn label="⇅ Obróć" onPress={() => setFlipped((f) => !f)} />
        {helpers && <ActionBtn label="↶ Cofnij" onPress={undo} />}
        {(bot && !helpers) || (bot && fogMode) ? null : bot ? (
          <ActionBtn label={hintBusy ? '…' : '💡 Podpowiedź'} highlight onPress={askHint} />
        ) : (
          <ActionBtn label="½ Remis" onPress={() => !result && setResult({ result: '½-½', reason: 'Remis za zgodą' })} />
        )}
        <ActionBtn label="⚑ Poddaj" onPress={resign} />
      </View>
      {!result && autoSystems.length > 0 && (
        <View style={[styles.actions, { marginTop: 0, flexWrap: 'wrap' }]}>
          {auto ? (
            <ActionBtn label="⏹ Zatrzymaj auto-debiut" highlight onPress={stopAuto} />
          ) : autoPick ? (
            <>
              {autoSystems.map((x) => <ActionBtn key={x.id} label={'▶ ' + x.name} onPress={() => startAuto(x)} />)}
              <ActionBtn label="✕" onPress={() => setAutoPick(false)} />
            </>
          ) : (
            <ActionBtn label="⚡ Auto-debiut" onPress={() => setAutoPick(true)} />
          )}
        </View>
      )}
      {!result && (auto || autoNote) && (
        <View style={[styles.coachBox, { borderLeftColor: UI.gold }]}>
          <Text style={[styles.coachText, { flex: 1 }]}>
            {auto ? `⚡ ${auto.name}` : autoNote}
          </Text>
        </View>
      )}
      {result && history.length > 0 && (
        <View style={[styles.actions, { marginTop: 0 }]}>
          <ActionBtn label={fogMode ? '🎞 Powtórka partii' : '📊 Analiza partii'} highlight onPress={analyzeGame} />
          <ActionBtn label="↻ Nowa" onPress={onNew} />
        </View>
      )}
    </View>
  );

  return (
    <View style={{ flex: 1, paddingTop: TOP_PAD }}>
      <View style={[styles.rowBetween, { paddingHorizontal: 16, marginBottom: 10 }]}>
        <Pressable onPress={leave}><Text style={styles.back}>‹ Menu</Text></Pressable>
        <Text style={styles.gameTitle} numberOfLines={1}>
          {campaign ? `${campaign.mode === 'tournament' ? '🏆' : '🏰'} ${campaign.title}` : coach ? `${coach.name} · ${trainer ? `trening ${bot.elo}` : `bot ${bot.elo}`}` : bot ? `Komputer · poziom ${bot.level}` : `${tc.name} · ${tc.label}`}
          {vinfo.id !== 'standard' ? ` · ${vinfo.icon} ${vinfo.name}` : ''}
          {start.odds ? ` · fora: ${C.oddsById(start.odds.piece).name.toLowerCase()}` : ''}
        </Text>
        <View style={{ flexDirection: 'row', gap: 16, alignItems: 'center' }}>
          <Pressable onPress={() => { S.setSoundOn(!soundOn); setSoundOn(!soundOn); }}>
            <Text style={[styles.back, !soundOn && { color: UI.muted }]}>{soundOn ? '🔊' : '🔇'}</Text>
          </Pressable>
          <Pressable onPress={onNew}><Text style={styles.back}>Nowa ↻</Text></Pressable>
        </View>
      </View>

      {wide ? (
        <View style={{ flex: 1, flexDirection: 'row', justifyContent: 'center', gap: 24, paddingHorizontal: 16 }}>
          {boardBlock}
          <View style={[styles.card, { width: 340, marginBottom: 16 }]}>
            <Text style={styles.cardTitle}>Ruchy</Text>
            <ScrollView ref={moveScroll} onContentSizeChange={() => moveScroll.current && moveScroll.current.scrollToEnd()} style={{ flex: 1 }}>
              {pairs.map(([w, b, gw, gb], i) => (
                <View key={i} style={[styles.moveRow, i % 2 && { backgroundColor: UI.card2 }]}>
                  <Text style={styles.moveNum}>{i + 1}.</Text>
                  <Text style={styles.moveSan}>{w}{gradeTag(gw)}</Text>
                  <Text style={styles.moveSan}>{b || ''}{gradeTag(gb)}</Text>
                </View>
              ))}
            </ScrollView>
            {actions}
          </View>
        </View>
      ) : (
        <View style={{ flex: 1, alignItems: 'center', gap: 10 }}>
          <ScrollView
            horizontal
            ref={moveScroll}
            onContentSizeChange={() => moveScroll.current && moveScroll.current.scrollToEnd()}
            style={{ flexGrow: 0, width: '100%' }}
            contentContainerStyle={{ paddingHorizontal: 12, gap: 10, alignItems: 'center', minHeight: 28 }}
          >
            {pairs.map(([w, b, gw, gb], i) => (
              <Text key={i} style={styles.moveInline}>
                <Text style={{ color: UI.muted }}>{i + 1}. </Text>{w}{gradeTag(gw)} {b || ''}{gradeTag(gb)}
              </Text>
            ))}
          </ScrollView>
          {boardBlock}
          <View style={{ width: boardSize }}>{actions}</View>
        </View>
      )}

      <Modal transparent visible={askLeave && running} animationType="fade" onRequestClose={() => setAskLeave(false)}>
        <View style={styles.modalBg}>
          <View style={styles.modal}>
            <Text style={styles.modalTitle}>Na pewno wyjść z partii?</Text>
            <Text style={{ color: UI.muted, marginBottom: 18, textAlign: 'center' }}>Partia nie zostanie dokończona.</Text>
            <Pressable style={[styles.bigBtn, { alignSelf: 'stretch', backgroundColor: UI.danger }]} onPress={() => { setAskLeave(false); onBack(); }}>
              <Text style={styles.bigBtnText}>Wyjdź</Text>
            </Pressable>
            <Pressable style={[styles.bigBtn, styles.bigBtnGhost, { alignSelf: 'stretch' }]} onPress={() => setAskLeave(false)}>
              <Text style={[styles.bigBtnText, { color: UI.text }]}>Graj dalej</Text>
            </Pressable>
          </View>
        </View>
      </Modal>

      <Modal transparent visible={!!promo} animationType="fade">
        <View style={styles.modalBg}>
          <View style={styles.modal}>
            <Text style={styles.modalTitle}>Promocja piona</Text>
            <View style={{ flexDirection: 'row', gap: 10 }}>
              {'QRBN'.split('').map((t) => (
                <Pressable key={t} style={styles.promoBtn} onPress={() => commit(promo.find((m) => m.promo === t))}>
                  <Piece type={t} color={state.turn} size={60} />
                </Pressable>
              ))}
            </View>
          </View>
        </View>
      </Modal>

      {matePause && result && !result.hidden && <MateBanner />}
      <Modal transparent visible={!!result && !result.hidden && !matePause} animationType="fade">
        <View style={styles.modalBg}>
          {iWon && <Confetti />}
          <View style={styles.modal}>
            <Text style={styles.resultScore}>{result && result.result}</Text>
            <Text style={styles.modalTitle}>
              {result &&
                (result.result === '½-½'
                  ? 'Remis'
                  : bot
                  ? (result.result === '1-0') === (bot.color === 'b') ? 'Wygrałeś! 🎉' : coach ? `${coach.name} wygrywa` : 'Komputer wygrywa'
                  : result.result === '1-0' ? 'Wygrywają białe' : 'Wygrywają czarne')}
            </Text>
            <Text style={{ color: UI.muted, marginBottom: 18 }}>{result && result.reason}</Text>
            {campaign && campaign.mode !== 'tournament' && result && (() => {
              const won = result.result !== '½-½' && (result.result === '1-0') === (bot.color === 'b');
              return (
                <View style={[styles.coachBox, { borderLeftColor: won ? UI.accent : UI.danger, marginBottom: 14, alignSelf: 'stretch' }]}>
                  <Text style={[styles.coachText, { flex: 1, fontWeight: '800' }]}>
                    {won
                      ? `✅ Etap zaliczony!${campaign.reward ? ` Odblokowany motyw planszy: ${campaign.reward} (Ustawienia).` : ' Następny etap jest już otwarty.'}`
                      : '❌ Etap niezaliczony — trzeba wygrać. Spróbuj ponownie!'}
                  </Text>
                </View>
              );
            })()}
            {coach && say && (
              <View style={[styles.coachBox, { borderLeftColor: coach.color, marginBottom: 14, alignSelf: 'stretch' }]}>
                <Avatar coach={coach} size={52} talking={talking} mood={mood} moodKey={moodKey} />
                <Text style={[styles.coachText, { flex: 1 }]}>{say}</Text>
              </View>
            )}
            {history.length > 0 && (
              <Pressable style={[styles.bigBtn, { alignSelf: 'stretch', backgroundColor: UI.blue }]} onPress={analyzeGame}>
                <Text style={styles.bigBtnText}>{fogMode ? '🎞 Powtórka partii' : coach ? `📊 Analiza z: ${coach.name}` : '📊 Analiza partii z trenerem'}</Text>
              </Pressable>
            )}
            <Pressable style={[styles.bigBtn, styles.bigBtnGhost, { alignSelf: 'stretch' }]} onPress={onNew}>
              <Text style={[styles.bigBtnText, { color: UI.text }]}>{campaign ? (campaign.mode === 'tournament' ? '🏆 Wróć do turnieju' : 'Zagraj etap jeszcze raz') : 'Rewanż'}</Text>
            </Pressable>
            {gifSupported() && history.length > 0 && (
              <Pressable style={[styles.bigBtn, styles.bigBtnGhost, { alignSelf: 'stretch' }]} onPress={exportGif}>
                {gifBusy === 'busy' ? <ActivityIndicator color={UI.text} /> : <Text style={[styles.bigBtnText, { color: UI.text }]}>🎞 Zapisz partię jako GIF</Text>}
              </Pressable>
            )}
            {gifBusy && gifBusy !== 'busy' && <Text style={{ color: UI.muted, marginBottom: 6 }}>{gifBusy}</Text>}
            <Pressable style={[styles.bigBtn, styles.bigBtnGhost, { alignSelf: 'stretch' }]} onPress={() => setResult((r) => r && { ...r, hidden: true })}>
              <Text style={[styles.bigBtnText, { color: UI.text }]}>Zobacz planszę</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </View>
  );
}


/* ---------------------------- LOGOWANIE ---------------------------- */

function Auth({ onBack, onDone }) {
  const [mode, setMode] = useState('login');
  const [name, setName] = useState('');
  const [pass, setPass] = useState('');
  const [err, setErr] = useState(null);
  const [busy, setBusy] = useState(false);

  async function submit() {
    if (busy) return;
    setErr(null);
    setBusy(true);
    try {
      const r = mode === 'login' ? await Net.login(name.trim(), pass) : await Net.register(name.trim(), pass);
      onDone(r.token, r.user);
    } catch (e) {
      setErr(e.message);
      setBusy(false);
    }
  }

  return (
    <ScrollView contentContainerStyle={[styles.page, { paddingTop: TOP_PAD }]} keyboardShouldPersistTaps="handled">
      <View style={[styles.homeInner, { maxWidth: 420 }]}>
        <Pressable onPress={onBack}><Text style={styles.back}>‹ Wróć</Text></Pressable>
        <View style={{ alignItems: 'center', marginVertical: 24 }}><Logo /></View>
        <View style={styles.card}>
          <View style={styles.tabs}>
            {[['login', 'Logowanie'], ['register', 'Nowe konto']].map(([k, l]) => (
              <Pressable key={k} onPress={() => { setMode(k); setErr(null); }} style={[styles.chip, { flex: 1 }, mode === k && styles.chipActive]}>
                <Text style={[styles.chipLabel, { fontSize: 15 }, mode === k && { color: UI.bg }]}>{l}</Text>
              </Pressable>
            ))}
          </View>
          <TextInput
            style={styles.input}
            placeholder={tr('Nick')}
            placeholderTextColor={UI.muted}
            autoCapitalize="none"
            autoCorrect={false}
            value={name}
            onChangeText={setName}
          />
          <TextInput
            style={styles.input}
            placeholder={tr('Hasło')}
            placeholderTextColor={UI.muted}
            secureTextEntry
            value={pass}
            onChangeText={setPass}
            onSubmitEditing={submit}
          />
          {err && <Text style={styles.error}>{err}</Text>}
          <Pressable onPress={submit} style={[styles.bigBtn, busy && { opacity: 0.6 }]}>
            {busy ? <ActivityIndicator color={UI.bg} /> : <Text style={styles.bigBtnText}>{mode === 'login' ? 'Zaloguj się' : 'Załóż konto'}</Text>}
          </Pressable>
          {mode === 'register' && (
            <Text style={{ color: UI.muted, marginTop: 14, fontSize: 13 }}>
              Tylko prawdziwi ludzie: jedno konto na osobę. Konta botów i korzystające z silników są blokowane.
            </Text>
          )}
        </View>
      </View>
    </ScrollView>
  );
}

/* ----------------------------- RANKING ----------------------------- */

function Leaderboard({ user, onBack }) {
  const [cat, setCat] = useState('blitz');
  const [players, setPlayers] = useState(null);
  const [err, setErr] = useState(null);

  useEffect(() => {
    setPlayers(null);
    setErr(null);
    Net.leaderboard(cat).then((d) => setPlayers(d.players)).catch((e) => setErr(e.message));
  }, [cat]);

  return (
    <ScrollView contentContainerStyle={[styles.page, { paddingTop: TOP_PAD }]}>
      <View style={styles.homeInner}>
        <Pressable onPress={onBack}><Text style={styles.back}>‹ Wróć</Text></Pressable>
        <Text style={[styles.hero, { marginTop: 16 }]}>🏆 Ranking</Text>
        <View style={styles.tabs}>
          {[['bullet', 'Bullet'], ['blitz', 'Blitz'], ['rapid', 'Rapid'], ['puzzle', 'Zadania']].map(([k, l]) => (
            <Pressable key={k} onPress={() => setCat(k)} style={[styles.chip, { flex: 1 }, cat === k && styles.chipActive]}>
              <Text style={[styles.chipLabel, { fontSize: 15 }, cat === k && { color: UI.bg }]}>{l}</Text>
            </Pressable>
          ))}
        </View>
        <View style={styles.card}>
          {err && <Text style={styles.error}>{err}</Text>}
          {!players && !err && <ActivityIndicator color={UI.accent} />}
          {players && !players.length && <Text style={{ color: UI.muted }}>Nikt jeszcze nie grał.</Text>}
          {players && players.map((p, i) => (
            <View key={p.id} style={[styles.lbRow, i % 2 === 1 && { backgroundColor: UI.card2 }, user && p.id === user.id && { backgroundColor: UI.accentDark }]}>
              <Text style={{ color: i < 3 ? UI.gold : UI.muted, width: 36, fontWeight: '900' }}>{i + 1}.</Text>
              <Text style={{ color: UI.text, flex: 1, fontWeight: '700' }}>{p.username}</Text>
              <Text style={{ color: UI.muted, width: 80, fontSize: 12 }}>{p.games} {p.games === 1 ? 'partia' : p.games % 10 >= 2 && p.games % 10 <= 4 && (p.games % 100 < 12 || p.games % 100 > 14) ? 'partie' : 'partii'}</Text>
              <Text style={{ color: UI.text, fontWeight: '900', width: 50, textAlign: 'right' }}>{p.rating}</Text>
            </View>
          ))}
        </View>
      </View>
    </ScrollView>
  );
}

/* --------------------------- PARTIA ONLINE --------------------------- */

const EMOTES = ['👏', '😮', '😂', '🤔', '🔥', '😭', 'GG']; // ta sama lista jest na serwerze

const soundFor = (m, ns) =>
  C.inCheck(ns) ? 'check' : m.captured ? 'capture' : m.flag === 'K' || m.flag === 'Q' ? 'castle' : 'move';

function OnlineGame({ tc, user, theme, onBack, onNew, onAnalyze }) {
  const { width, height } = useWindowDimensions();
  const wide = width >= 900;
  const boardSize = Math.floor(
    wide ? Math.min(height - 170, width - 440, 760) : Math.min(width - 16, height - TOP_PAD - 300, 640)
  );

  const [game, setGame] = useState(null);
  const [recvAt, setRecvAt] = useState(0);
  const [, rerender] = useState(0);
  const [sel, setSel] = useState(-1);
  const [promo, setPromo] = useState(null);
  const [flip, setFlip] = useState(false);
  const [now, setNow] = useState(Date.now());
  const [showResult, setShowResult] = useState(true);
  const [error, setError] = useState(null);
  const [searchStart] = useState(Date.now());
  const L = useRef({ id: null, state: C.initialState(), count: 0, lastMove: null, pending: false, premove: null }).current;
  const [premoveView, setPremoveView] = useState(null);
  const [bubbles, setBubbles] = useState({ w: null, b: null }); // emotki nad paskami graczy
  const setPremove = (p) => { L.premove = p; setPremoveView(p); };
  const selBeforeDown = useRef(-1);
  const moveScroll = useRef(null);

  // Odbiór stanu partii z serwera i odtworzenie ruchów lokalnie (żeby bierki płynnie się przesuwały).
  useEffect(() => {
    const s = Net.getSocket();
    if (!s) { setError('Brak połączenia z serwerem'); return; }
    const onState = (g) => {
      if (!g.reset && L.pending && g.moves.length === L.count - 1 && L.id === g.id) {
        // Serwer jeszcze nie przetworzył naszego ruchu — tylko aktualizujemy zegary itd.
      } else {
        if (L.id !== g.id || g.moves.length < L.count) {
          L.id = g.id; L.state = C.initialState(g.variant, g.pos); L.count = 0; L.lastMove = null;
        }
        const added = g.moves.length - L.count;
        let sound = null;
        while (L.count < g.moves.length) {
          const mv = g.moves[L.count];
          const m = C.legalMoves(L.state, mv.from).find((x) => x.to === mv.to && (x.promo || null) === (mv.promo || null));
          if (!m) break;
          const ns = C.applyMove(L.state, m);
          sound = soundFor(m, ns);
          L.state = ns; L.count++; L.lastMove = m;
        }
        L.pending = false;
        if (added > 0) setSel(-1);
        if (added === 1 && sound && !g.result) S.play(sound);
        // Premove: przeciwnik się ruszył — od razu wysyłamy zaplanowany ruch (jeśli nadal legalny).
        if (added > 0 && L.premove) {
          const pm = L.premove;
          L.premove = null;
          setPremoveView(null);
          const mine = g.white.id === user.id ? 'w' : 'b';
          const m = added === 1 && !g.result && L.state.turn === mine
            ? C.legalMoves(L.state, pm.from).find((x) => x.to === pm.to && (!x.promo || x.promo === 'Q'))
            : null;
          if (m) {
            s.emit('game:move', { id: g.id, from: m.from, to: m.to, promo: m.promo || null });
            const ns = C.applyMove(L.state, m);
            setTimeout(() => S.play(soundFor(m, ns)), 90);
            L.state = ns; L.count++; L.lastMove = m; L.pending = true;
          }
        }
      }
      if (g.result && !L.ended) {
        L.ended = true;
        S.play('end');
        setShowResult(true);
        // Zapis do historii (bez anulowanych partii).
        if (g.result.result !== 'aborted' && g.moves.length) {
          const mine = g.white.id === user.id ? 'w' : 'b';
          const opp = mine === 'w' ? g.black : g.white;
          const change = g.result.change ? g.result.change[mine] : 0;
          L.savedId = addGame({
            mode: g.casual ? 'friend' : 'online', opponent: opp.username, opponentElo: opp.rating, myColor: mine,
            result: g.result.result, outcome: outcomeFor(g.result.result, mine), reason: g.result.reason,
            tc: g.tc.label, cat: g.tc.cat, variant: g.variant, pos: g.pos,
            ...(g.casual ? {} : { rating: (mine === 'w' ? g.white : g.black).rating + change, change }),
            moves: g.moves,
          });
        }
      }
      setGame(g);
      setRecvAt(Date.now());
    };
    // Reakcje przeciwnika (i nasze, odbite przez serwer): dymek przy pasku gracza na ~3 s.
    const onEmote = (e) => {
      if (e.id !== L.id) return;
      const key = Date.now();
      setBubbles((b) => ({ ...b, [e.color]: { emote: e.emote, key } }));
      setTimeout(() => setBubbles((b) => (b[e.color] && b[e.color].key === key ? { ...b, [e.color]: null } : b)), 3000);
    };
    s.on('game:state', onState);
    s.on('game:error', setError);
    s.on('game:emote', onEmote);
    s.emit('queue:join', { tc: tc.label });
    return () => {
      s.off('game:state', onState);
      s.off('game:error', setError);
      s.off('game:emote', onEmote);
      s.emit('queue:leave');
    };
  }, []);

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 100);
    return () => clearInterval(id);
  }, []);

  const state = L.state;
  const myColor = game ? (game.white.id === user.id ? 'w' : 'b') : 'w';
  const oppColor = C.opp(myColor);
  const canMove = !!game && !game.result && state.turn === myColor && !L.pending;
  // Tura przeciwnika (albo nasz ruch czeka na serwer) — można zaplanować premove.
  const preMode = !!game && !game.result && state.turn !== myColor;
  const targets = useMemo(
    () => (sel < 0 ? [] : preMode ? C.premoveTargets(state.board, sel, state.variant) : C.legalMoves(state, sel)),
    [state, sel, L.count, preMode]
  );

  function send(m) {
    Net.getSocket().emit('game:move', { id: game.id, from: m.from, to: m.to, promo: m.promo || null });
    const ns = C.applyMove(L.state, m);
    S.play(soundFor(m, ns));
    L.state = ns; L.count++; L.lastMove = m; L.pending = true;
    setSel(-1);
    setPromo(null);
    rerender((x) => x + 1);
  }

  function tryMove(from, to) {
    const ms = C.legalMoves(state, from).filter((m) => m.to === to);
    if (ms.length > 1) { setPromo(ms); return true; }
    if (ms.length === 1) { send(ms[0]); return true; }
    return false;
  }

  function setPre(from, to) {
    if (!C.premoveTargets(state.board, from, state.variant).some((m) => m.to === to)) return false;
    setPremove({ from, to });
    setSel(-1);
    S.tick();
    return true;
  }

  function onDown(sq) {
    if ((!canMove && !preMode) || promo) return false;
    const p = state.board[sq];
    const isTarget = sel >= 0 && targets.some((m) => m.to === sq);
    if (isTarget && !(preMode && p && p.c === myColor)) return false;
    if (p && p.c === myColor) {
      if (preMode) setPremove(null);
      selBeforeDown.current = sel;
      setSel(sq);
      S.tick();
      return true;
    }
    return false;
  }
  function onTap(sq, picked) {
    if ((!canMove && !preMode) || promo) return;
    if (picked) { if (selBeforeDown.current === sq) setSel(-1); return; }
    if (preMode) {
      if (sel >= 0 && setPre(sel, sq)) return;
      setPremove(null);
      setSel(-1);
      return;
    }
    if (sel >= 0 && tryMove(sel, sq)) return;
    setSel(-1);
  }
  function onDrop(from, to) {
    if (promo) return;
    if (preMode) setPre(from, to);
    else if (canMove) tryMove(from, to);
  }

  const emit = (ev) => game && Net.getSocket() && Net.getSocket().emit(ev, { id: game.id });

  /* ---- ekran szukania przeciwnika ---- */
  if (!game) {
    const secs = Math.floor((now - searchStart) / 1000);
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 20 }}>
        <View style={[styles.card, { alignItems: 'center', width: '100%', maxWidth: 380, paddingVertical: 32 }]}>
          {error ? (
            <Text style={styles.error}>{error}</Text>
          ) : (
            <>
              <ActivityIndicator size="large" color={UI.accent} />
              <Text style={[styles.modalTitle, { marginTop: 18 }]}>{Net.FRIEND ? 'Łączę…' : 'Szukam przeciwnika…'}</Text>
              {!Net.FRIEND && <Text style={{ color: UI.muted }}>{tc.name} · {tc.label} · Twój ranking {user[tc.cat]}</Text>}
              <Text style={{ color: UI.muted, marginTop: 6 }}>{secs} s</Text>
            </>
          )}
          <Pressable onPress={onBack} style={[styles.bigBtn, styles.bigBtnGhost, { alignSelf: 'stretch', marginTop: 24 }]}>
            <Text style={[styles.bigBtnText, { color: UI.text }]}>Anuluj</Text>
          </Pressable>
        </View>
      </View>
    );
  }

  /* ---- partia ---- */
  const players = { w: game.white, b: game.black };
  const clockOf = (col) =>
    game.clocks[col] - (game.running && !game.result && game.turn === col ? Math.max(0, now - recvAt) : 0);
  const flipped = (myColor === 'b') !== flip;
  const bottom = flipped ? 'b' : 'w';
  const top = C.opp(bottom);
  const checkSq = C.inCheck(state) ? C.kingSq(state.board, state.turn) : -1;
  const running = game.running && !game.result;

  const pairs = [];
  for (let i = 0; i < game.moves.length; i += 2) pairs.push([game.moves[i].san, game.moves[i + 1] && game.moves[i + 1].san]);

  const bar = (col) => (
    <View>
      <PlayerBar
        name={players[col].username + (col === myColor ? ' (Ty)' : '')}
        rating={players[col].rating}
        away={game.away[col]}
        color={col}
        clock={clockOf(col)}
        timed
        active={running && game.turn === col}
        board={state.board}
      />
      {bubbles[col] && (
        <View key={bubbles[col].key} style={styles.emoteBubble} pointerEvents="none">
          <Text style={styles.emoteBubbleText}>{bubbles[col].emote}</Text>
        </View>
      )}
    </View>
  );
  const sendEmote = (e) => game && Net.getSocket() && Net.getSocket().emit('game:emote', { id: game.id, emote: e });

  const drawOffered = !game.result && game.drawOffer === oppColor;
  const actions = (
    <View style={{ gap: 8, marginTop: 12 }}>
      {drawOffered && (
        <View style={styles.drawBanner}>
          <Text style={{ color: UI.text, flex: 1, fontWeight: '700' }}>Przeciwnik proponuje remis</Text>
          <ActionBtn label="Przyjmij" highlight onPress={() => emit('game:draw')} />
          <ActionBtn label="Odrzuć" onPress={() => emit('game:drawDecline')} />
        </View>
      )}
      <VariantInfo state={state} />
      <View style={styles.emoteRow}>
        {EMOTES.map((e) => (
          <Pressable key={e} onPress={() => sendEmote(e)} style={({ pressed }) => [styles.emoteBtn, pressed && { opacity: 0.5 }]}>
            <Text style={styles.emoteText}>{e}</Text>
          </Pressable>
        ))}
      </View>
      <View style={styles.actions}>
        <ActionBtn label="⇅ Obróć" onPress={() => setFlip((f) => !f)} />
        <ActionBtn
          label={game.drawOffer === myColor ? '½ Wysłano' : '½ Remis'}
          onPress={() => !game.result && game.drawOffer !== myColor && emit('game:draw')}
        />
        <ActionBtn label={game.moves.length < 2 ? '✕ Anuluj' : '⚑ Poddaj'} onPress={() => !game.result && emit('game:resign')} />
      </View>
      {game.result && (
        <View style={styles.actions}>
          {game.moves.length > 0 && <ActionBtn label="📊 Analiza" highlight onPress={() => onAnalyze(game.moves, myColor, null, L.savedId, 'home', { variant: game.variant, pos: game.pos })} />}
          <ActionBtn label="↻ Nowa partia" highlight onPress={onNew} />
          <ActionBtn label="‹ Menu" onPress={onBack} />
        </View>
      )}
    </View>
  );

  const boardBlock = (
    <View style={{ width: boardSize, gap: 8 }}>
      {bar(top)}
      <Board
        state={state}
        size={boardSize}
        flipped={flipped}
        selected={sel}
        targets={targets}
        lastMove={L.lastMove}
        checkSq={checkSq}
        theme={theme}
        onDown={onDown}
        onTap={onTap}
        onDrop={onDrop}
        premove={premoveView}
      />
      {bar(bottom)}
    </View>
  );

  const r = game.result;
  let title = '', sub = '', change = 0;
  if (r) {
    change = r.change ? r.change[myColor] : 0;
    if (r.result === 'aborted') title = 'Partia anulowana';
    else if (r.result === '½-½') title = 'Remis';
    else title = (r.result === '1-0') === (myColor === 'w') ? 'Wygrałeś! 🎉' : 'Przegrałeś';
    sub = r.reason;
  }

  return (
    <View style={{ flex: 1, paddingTop: TOP_PAD }}>
      <View style={[styles.rowBetween, { paddingHorizontal: 16, marginBottom: 10 }]}>
        <Pressable onPress={() => (game.result ? onBack() : null)}>
          <Text style={[styles.back, !game.result && { color: UI.muted }]}>{game.result ? '‹ Menu' : '● Online'}</Text>
        </Pressable>
        <Text style={styles.gameTitle} numberOfLines={1}>
          {game.tc.label} · {game.casual ? '🤝 towarzyska' : 'rankingowa'}
          {game.variant && game.variant !== 'standard' ? ` · ${C.variantById(game.variant).icon} ${C.variantById(game.variant).name}` : ''}
        </Text>
        <Text style={{ width: 60 }} />
      </View>

      {wide ? (
        <View style={{ flex: 1, flexDirection: 'row', justifyContent: 'center', gap: 24, paddingHorizontal: 16 }}>
          {boardBlock}
          <View style={[styles.card, { width: 340, marginBottom: 16 }]}>
            <Text style={styles.cardTitle}>Ruchy</Text>
            <ScrollView ref={moveScroll} onContentSizeChange={() => moveScroll.current && moveScroll.current.scrollToEnd()} style={{ flex: 1 }}>
              {pairs.map(([w, b], i) => (
                <View key={i} style={[styles.moveRow, i % 2 && { backgroundColor: UI.card2 }]}>
                  <Text style={styles.moveNum}>{i + 1}.</Text>
                  <Text style={styles.moveSan}>{w}</Text>
                  <Text style={styles.moveSan}>{b || ''}</Text>
                </View>
              ))}
              {!pairs.length && (
                <Text style={{ color: UI.muted }}>{myColor === 'w' ? 'Grasz białymi — Twój ruch.' : 'Grasz czarnymi — czekaj na ruch białych.'}</Text>
              )}
            </ScrollView>
            {actions}
          </View>
        </View>
      ) : (
        <View style={{ flex: 1, alignItems: 'center', gap: 10 }}>
          <ScrollView
            horizontal
            ref={moveScroll}
            onContentSizeChange={() => moveScroll.current && moveScroll.current.scrollToEnd()}
            style={{ flexGrow: 0, width: '100%' }}
            contentContainerStyle={{ paddingHorizontal: 12, gap: 10, alignItems: 'center', minHeight: 28 }}
          >
            {pairs.map(([w, b], i) => (
              <Text key={i} style={styles.moveInline}><Text style={{ color: UI.muted }}>{i + 1}. </Text>{w} {b || ''}</Text>
            ))}
          </ScrollView>
          {boardBlock}
          <View style={{ width: boardSize }}>{actions}</View>
        </View>
      )}

      <Modal transparent visible={!!promo} animationType="fade">
        <View style={styles.modalBg}>
          <View style={styles.modal}>
            <Text style={styles.modalTitle}>Promocja piona</Text>
            <View style={{ flexDirection: 'row', gap: 10 }}>
              {'QRBN'.split('').map((t) => (
                <Pressable key={t} style={styles.promoBtn} onPress={() => send(promo.find((m) => m.promo === t))}>
                  <Piece type={t} color={myColor} size={60} />
                </Pressable>
              ))}
            </View>
            <Pressable onPress={() => setPromo(null)}><Text style={{ color: UI.muted, marginTop: 14 }}>Anuluj</Text></Pressable>
          </View>
        </View>
      </Modal>

      <Modal transparent visible={!!r && showResult} animationType="fade">
        <View style={styles.modalBg}>
          <View style={styles.modal}>
            <Text style={styles.modalTitle}>{title}</Text>
            <Text style={{ color: UI.muted, marginBottom: 12 }}>{sub}</Text>
            {r && r.result !== 'aborted' && !game.casual && (
              <Text style={[styles.resultScore, { fontSize: 34, color: change > 0 ? UI.accent : change < 0 ? UI.danger : UI.muted }]}>
                {players[myColor].rating + change} ({change >= 0 ? '+' : ''}{change})
              </Text>
            )}
            {r && game.moves.length > 0 && (
              <Pressable style={[styles.bigBtn, { alignSelf: 'stretch', backgroundColor: UI.blue }]} onPress={() => onAnalyze(game.moves, myColor, null, L.savedId, 'home', { variant: game.variant, pos: game.pos })}>
                <Text style={styles.bigBtnText}>📊 Analiza partii z trenerem</Text>
              </Pressable>
            )}
            <Pressable style={[styles.bigBtn, { alignSelf: 'stretch' }]} onPress={onNew}><Text style={styles.bigBtnText}>Nowa partia</Text></Pressable>
            <Pressable style={[styles.bigBtn, styles.bigBtnGhost, { alignSelf: 'stretch' }]} onPress={() => setShowResult(false)}>
              <Text style={[styles.bigBtnText, { color: UI.text }]}>Zobacz planszę</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </View>
  );
}

/* -------------------------------- STYLE -------------------------------- */

const styles = StyleSheet.create({
  page: { padding: 16, paddingBottom: 40, alignItems: 'center' },
  homeInner: { width: '100%', maxWidth: 760 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  logoBox: { width: 50, height: 50 },
  logoText: { color: UI.text, fontSize: 26, fontWeight: '800', letterSpacing: 0.5 },
  hero: { color: UI.text, fontSize: 34, fontWeight: '800', marginTop: 28, marginBottom: 12 },
  badge: { backgroundColor: UI.accentDark, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999 },
  badgeText: { color: UI.accent, fontWeight: '700' },
  card: { backgroundColor: UI.card, borderRadius: 18, padding: 18, marginBottom: 16, borderWidth: 1, borderColor: UI.border },
  cardTitle: { color: UI.text, fontSize: 17, fontWeight: '800', marginBottom: 12 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  chip: { backgroundColor: UI.card2, borderRadius: 14, paddingVertical: 10, paddingHorizontal: 16, alignItems: 'center', minWidth: 78 },
  chipActive: { backgroundColor: UI.accent },
  chipLabel: { color: UI.text, fontSize: 18, fontWeight: '800' },
  chipSub: { color: UI.muted, fontSize: 12, marginTop: 2 },
  bigBtn: { backgroundColor: UI.accent, borderRadius: 14, paddingVertical: 15, alignItems: 'center', marginTop: 14 },
  bigBtnGhost: { backgroundColor: UI.card2 },
  bigBtnText: { color: UI.bg, fontSize: 16, fontWeight: '800' },
  themeSwatch: { borderRadius: 12, overflow: 'hidden', borderWidth: 3, borderColor: 'transparent', alignItems: 'center', backgroundColor: UI.card2 },
  swatchLabel: { color: UI.muted, fontSize: 11, paddingVertical: 4 },
  back: { color: UI.accent, fontSize: 16, fontWeight: '700' },
  gameTitle: { color: UI.text, fontSize: 16, fontWeight: '800' },
  playerBar: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  avatar: { width: 40, height: 40, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  playerName: { color: UI.text, fontWeight: '700', fontSize: 15 },
  diff: { color: UI.muted, fontSize: 12, fontWeight: '700' },
  clock: { backgroundColor: UI.card2, borderRadius: 10, paddingHorizontal: 14, paddingVertical: 8, minWidth: 92, alignItems: 'flex-end' },
  clockActive: { backgroundColor: UI.text },
  clockText: { color: UI.muted, fontSize: 22, fontWeight: '800', fontVariant: ['tabular-nums'] },
  moveRow: { flexDirection: 'row', paddingVertical: 6, paddingHorizontal: 8, borderRadius: 6 },
  moveNum: { color: UI.muted, width: 36 },
  moveSan: { color: UI.text, width: 90, fontWeight: '700' },
  moveInline: { color: UI.text, fontWeight: '700' },
  actions: { flexDirection: 'row', gap: 8, marginTop: 12 },
  actionBtn: { flex: 1, backgroundColor: UI.card2, borderRadius: 12, paddingVertical: 12, alignItems: 'center' },
  actionText: { color: UI.text, fontWeight: '700', fontSize: 13 },
  modalBg: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', alignItems: 'center', justifyContent: 'center', padding: 20 },
  fogCover: { backgroundColor: '#141924', borderRadius: 10, alignItems: 'center', justifyContent: 'center', padding: 20, zIndex: 20 },
  modal: { backgroundColor: UI.card, borderRadius: 22, padding: 24, alignItems: 'center', minWidth: 290, borderWidth: 1, borderColor: UI.border },
  modalTitle: { color: UI.text, fontSize: 20, fontWeight: '800', marginBottom: 8 },
  resultScore: { color: UI.accent, fontSize: 42, fontWeight: '900' },
  promoBtn: { backgroundColor: UI.card2, borderRadius: 14, padding: 6 },
  statBox: { flex: 1, backgroundColor: UI.card2, borderRadius: 12, paddingVertical: 10, alignItems: 'center' },
  statNum: { color: UI.text, fontSize: 22, fontWeight: '900' },
  input: { backgroundColor: UI.card2, color: UI.text, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 13, fontSize: 16, marginBottom: 10, borderWidth: 1, borderColor: UI.border },
  error: { color: UI.danger, marginBottom: 6, fontWeight: '600' },
  tabs: { flexDirection: 'row', gap: 8, marginBottom: 12 },
  lbRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 10, paddingHorizontal: 10, borderRadius: 10 },
  coachBox: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: UI.card2, borderRadius: 12, padding: 12, borderLeftWidth: 4, borderLeftColor: UI.blue },
  emoteRow: { flexDirection: 'row', gap: 6, justifyContent: 'space-between' },
  emoteBtn: { flex: 1, backgroundColor: UI.card2, borderRadius: 10, paddingVertical: 8, alignItems: 'center' },
  emoteText: { fontSize: 18, color: UI.text, fontWeight: '900' },
  emoteBubble: { position: 'absolute', right: 108, top: -6, backgroundColor: UI.text, borderRadius: 16, paddingHorizontal: 12, paddingVertical: 6, shadowColor: '#000', shadowOpacity: 0.4, shadowRadius: 6, elevation: 6 },
  emoteBubbleText: { fontSize: 22, color: UI.bg, fontWeight: '900' },
  toast: { position: 'absolute', top: 14, alignSelf: 'center', backgroundColor: '#2b2410', borderColor: UI.gold, borderWidth: 1, borderRadius: 14, paddingVertical: 10, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', gap: 10, maxWidth: 420, shadowColor: '#000', shadowOpacity: 0.5, shadowRadius: 10, elevation: 10 },
  homeTile: { flex: 1, minWidth: 220, marginBottom: 0 },
  pill: { backgroundColor: UI.card, borderWidth: 1, borderColor: UI.border, borderRadius: 999, paddingVertical: 8, paddingHorizontal: 14, maxWidth: 170 },
  pillText: { color: UI.text, fontWeight: '800' },
  heroCard: { flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: UI.card, borderRadius: 22, padding: 16, marginTop: 16, borderWidth: 1.5 },
  heroTitle: { color: UI.text, fontSize: 24, fontWeight: '900' },
  heroBtn: { backgroundColor: UI.accent, borderRadius: 14, paddingVertical: 14, paddingHorizontal: 12, alignItems: 'center' },
  section: { color: UI.muted, fontSize: 13, fontWeight: '900', letterSpacing: 1.5, textTransform: 'uppercase', marginTop: 22, marginBottom: 10 },
  tileGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  tile: { backgroundColor: UI.card, borderRadius: 18, padding: 12, gap: 6, borderWidth: 1, borderColor: UI.border, overflow: 'hidden' },
  tileWide: { flexBasis: 300 },
  tileIcon: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center', borderWidth: 1 },
  tileLabel: { color: UI.text, fontSize: 15, fontWeight: '900' },
  tileSub: { fontSize: 12, fontWeight: '800', marginTop: -4 },
  tileGlow: { position: 'absolute', right: -26, top: -26, width: 70, height: 70, borderRadius: 35, opacity: 0.12 },
  sheetBg: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'flex-end', alignItems: 'center' },
  sheet: { width: '100%', maxWidth: 560, backgroundColor: UI.card, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 18, paddingBottom: 28, borderWidth: 1, borderColor: UI.border },
  sheetLabel: { color: UI.muted, fontWeight: '800', marginTop: 10 },
  quickGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 14, marginBottom: 18 },
  quickTile: { flexGrow: 1, flexBasis: 150, minWidth: 140, minHeight: 96, backgroundColor: UI.card, borderRadius: 16, borderWidth: 1.5, paddingVertical: 12, paddingHorizontal: 12, justifyContent: 'center' },
  quickIcon: { fontSize: 30, marginBottom: 4 },
  quickLabel: { color: UI.text, fontSize: 16, fontWeight: '900' },
  quickSub: { color: UI.muted, fontSize: 12, marginTop: 1 },
  coachText: { color: UI.text, flex: 1, fontWeight: '600' },
  levelChip: { backgroundColor: UI.card2, borderRadius: 12, paddingVertical: 8, paddingHorizontal: 12, alignItems: 'center', minWidth: 86 },
  drawBanner: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: UI.accentDark, borderRadius: 12, padding: 10 },
  plan: { flexGrow: 1, flexBasis: 220 },
  popular: { color: UI.gold, fontSize: 11, fontWeight: '800', letterSpacing: 1, marginBottom: 6 },
  planName: { color: UI.text, fontSize: 20, fontWeight: '800' },
  planPrice: { color: UI.text, fontSize: 26, fontWeight: '900', marginVertical: 10 },
  planFeature: { color: UI.muted, marginBottom: 6, fontSize: 14 },
});
