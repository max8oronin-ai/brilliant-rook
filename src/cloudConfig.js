// Konta graczy (Supabase). Dopóki pola są puste, gra działa bez logowania.
// Klucz „publishable” / „anon” jest jawny z założenia: dane chronią reguły z supabase/setup.sql.
// Nigdy nie wpisuj tu klucza „secret” ani „service_role”.
export const CLOUD_URL = process.env.EXPO_PUBLIC_CLOUD_URL || 'https://poisepgntgurqtnkmjbu.supabase.co';
export const CLOUD_KEY = process.env.EXPO_PUBLIC_CLOUD_KEY || 'sb_publishable_6ICrOW2PUWJ89I5KQ-PYvA_Vgwn1kRk';
