// Dźwięki ruchów i wibracje.
import { Platform } from 'react-native';
import { createAudioPlayer, setAudioModeAsync } from 'expo-audio';
import * as Haptics from 'expo-haptics';
import { isNative } from './native';

const SOURCES = {
  move: require('../assets/sounds/move.wav'),
  capture: require('../assets/sounds/capture.wav'),
  castle: require('../assets/sounds/castle.wav'),
  check: require('../assets/sounds/check.wav'),
  end: require('../assets/sounds/end.wav'),
};

let players = null;
let soundOn = true;

function init() {
  if (players) return;
  players = {};
  for (const k of Object.keys(SOURCES)) players[k] = createAudioPlayer(SOURCES[k]);
  setAudioModeAsync({ playsInSilentMode: true }).catch(() => {});
}

export function setSoundOn(v) {
  soundOn = v;
}

// Na telefonie lekka wibracja przy ważnych momentach (bicie, szach, koniec partii).
const BUZZ = { capture: 18, check: [20, 40, 20], end: [40, 60, 80] };
export function play(name) {
  if (BUZZ[name] && isNative && typeof navigator !== 'undefined' && navigator.vibrate) {
    try { navigator.vibrate(BUZZ[name]); } catch {}
  }
  if (soundOn) {
    try {
      init();
      const p = players[name];
      p.seekTo(0);
      p.play();
    } catch (e) {}
  }
  if (Platform.OS !== 'web') {
    const heavy = name === 'capture' || name === 'end' || name === 'check';
    Haptics.impactAsync(heavy ? Haptics.ImpactFeedbackStyle.Medium : Haptics.ImpactFeedbackStyle.Light).catch(() => {});
  }
}

// Lekka wibracja przy podniesieniu bierki.
export function tick() {
  if (Platform.OS !== 'web') Haptics.selectionAsync().catch(() => {});
}
