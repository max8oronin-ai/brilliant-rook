// Słownik tłumaczeń: klucz = tekst polski, wartość = [angielski, rosyjski].
// Brakujące teksty pokazuje: node scripts/i18n-extract.mjs --missing
import d1 from './d1.js';
import d2 from './d2.js';
import d3 from './d3.js';
import d4 from './d4.js';
import d5 from './d5.js';

export default { ...d1, ...d2, ...d3, ...d4, ...d5 };
