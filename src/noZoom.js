// Blokada powiększania ekranu na telefonie (szczypanie i podwójne stuknięcie).
// Działa w przeglądarce, w aplikacji na Androida (WebView) i na iPhonie (Safari ignoruje
// user-scalable=no, więc dodatkowo blokujemy gesty).
import { Platform } from 'react-native';

export function disableZoom() {
  if (Platform.OS !== 'web' || typeof document === 'undefined') return;
  const content = 'width=device-width, initial-scale=1, maximum-scale=1, minimum-scale=1, user-scalable=no, viewport-fit=cover';
  let meta = document.querySelector('meta[name="viewport"]');
  if (!meta) {
    meta = document.createElement('meta');
    meta.name = 'viewport';
    document.head.appendChild(meta);
  }
  meta.setAttribute('content', content);

  const style = document.createElement('style');
  // manipulation = bez powiększania podwójnym stuknięciem; bez podświetlania przy dotyku.
  style.textContent = 'html, body, #root { touch-action: manipulation; -webkit-text-size-adjust: 100%; } * { -webkit-tap-highlight-color: transparent; }';
  document.head.appendChild(style);

  // iPhone: gesty szczypania.
  const stop = (e) => e.preventDefault();
  document.addEventListener('gesturestart', stop, { passive: false });
  document.addEventListener('gesturechange', stop, { passive: false });
  document.addEventListener('touchmove', (e) => { if (e.scale !== undefined && e.scale !== 1) e.preventDefault(); }, { passive: false });
  // Szczypanie dwoma palcami (Android/Chrome) i ctrl + kółko myszy.
  document.addEventListener('touchstart', (e) => { if (e.touches.length > 1) e.preventDefault(); }, { passive: false });
  document.addEventListener('wheel', (e) => { if (e.ctrlKey) e.preventDefault(); }, { passive: false });
}
