// Aplikacja na telefon (Capacitor): systemowy przycisk „wstecz” i odstęp od paska stanu.
import { Platform } from 'react-native';

export const isNative = typeof window !== 'undefined' && !!window.Capacitor && !!window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform();

// Odstęp od góry ekranu: na telefonie (APK) gra zaczyna się tuż pod paskiem stanu z godziną i baterią,
// więc przyciski „‹ Menu” / „‹ Wróć” trzeba przesunąć niżej, żeby dało się je wygodnie nacisnąć.
export const TOP_PAD = Platform.OS !== 'web' ? 52 : isNative ? 44 : 16;

// Przycisk „wstecz” Androida: wywołuje podaną funkcję (cofnięcie o ekran) zamiast zamykać aplikację.
// handler() zwraca false, gdy nie ma dokąd wrócić (ekran główny) — wtedy aplikacja się minimalizuje.
let current = null;
export const setBackHandler = (fn) => { current = fn; };
// Strażnik ekranu (np. trwająca partia): jeśli zwróci true, sam obsłużył „wstecz” (pokazał pytanie).
let guard = null;
export const setBackGuard = (fn) => { guard = fn; };
if (isNative) {
  import('@capacitor/app').then(({ App }) => {
    App.addListener('backButton', () => {
      if (guard && guard()) return;
      if (current && current() !== false) return;
      App.minimizeApp();
    });
  }).catch(() => {});
}
