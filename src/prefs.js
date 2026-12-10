// Ustawienia aplikacji zapisywane na urządzeniu: motyw planszy, zestaw bierek, głosy postaci.
import AsyncStorage from '@react-native-async-storage/async-storage';

const KEY = 'roszada.settings';
export const DEFAULT_SETTINGS = { themeId: 'grafit', pieces: 'auto', voice: true, server: '', lang: 'en' };

export async function loadSettings() {
  try {
    return { ...DEFAULT_SETTINGS, ...JSON.parse((await AsyncStorage.getItem(KEY)) || '{}') };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export const saveSettings = (s) => AsyncStorage.setItem(KEY, JSON.stringify(s));
