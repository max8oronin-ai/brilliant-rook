// Konta graczy (Supabase). Dopóki pola są puste, gra działa bez logowania.
// Klucz „publishable” / „anon” jest jawny z założenia: dane chronią reguły z supabase/setup.sql.
// Nigdy nie wpisuj tu klucza „secret” ani „service_role”.
export const CLOUD_URL = process.env.EXPO_PUBLIC_CLOUD_URL || '';
export const CLOUD_KEY = process.env.EXPO_PUBLIC_CLOUD_KEY || '';
