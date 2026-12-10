# Brilliant Rook

Darmowe szachy w przeglądarce: bez reklam i bez instalowania.

## Co jest w grze
- Gra z komputerem (8 poziomów) i we dwóch na jednym urządzeniu, także w wariantach
- Siedem postaci z własnym stylem, debiutami i komentarzami: Tom, Cosmo, Ben, Nina, Henry, Redragon i Claude
- Kampania, turniej, pojedynki postaci, osiągnięcia
- Lekcje od zera, zadania, Puzzle Rush, zadanie dnia, trening debiutów, słynne partie
- Analiza partii silnikiem Stockfish

Wszystko liczy się w przeglądarce gracza. Postępy zapisują się na jego urządzeniu, a po włączeniu kont także w chmurze.

## Budowanie strony
Potrzebny jest Node.js LTS.

```powershell
npm install
```

```powershell
npm run build:site
```

```powershell
npm run preview
```

Gotowa strona jest w folderze `site/`.

## Nagrania głosów
1. Wrzuć pliki do `assets/voices/` pod nazwą `<postać>_<sytuacja>_<numer>.mp3`, np. `jezynka_greet_1.mp3`.
   Postacie: `puchacz` (Tom), `kosmo` (Cosmo), `borzymir` (Ben), `blysk` (Nina), `kasjan` (Henry), `jezynka` (Redragon), `zgrzyt` (Claude).
2. Uruchom `node scripts/make-voices.mjs`. Skrypt utworzy też listy kwestii do nagrania.

Głosy Toma, Bena, Niny, Henry’ego, Redragona i Claude’a pochodzą z [Kokoro](https://huggingface.co/hexgrad/Kokoro-82M) (Apache 2.0). Postać bez nagrań mówi syntezatorem przeglądarki. Do publicznej wersji dodawaj tylko własne głosy albo takie, na które masz zgodę.

## Konta graczy (kod z e-maila)
Logowanie jest wyłączone, dopóki `src/cloudConfig.js` jest pusty. Żeby je włączyć:
1. Utwórz projekt w [Supabase](https://supabase.com) i uruchom `supabase/setup.sql` w SQL Editor.

Gra ze znajomym: uruchom potem tak samo `supabase/games.sql`.
2. W Authentication ustaw własny SMTP. Wbudowana poczta Supabase wysyła tylko do członków projektu.
3. W szablonach „Magic Link” i „Confirm signup” wstaw kod `{{ .Token }}` zamiast linku.
4. Wpisz adres projektu i klucz publishable do `src/cloudConfig.js`. Klucza secret / service_role nigdy tu nie dawaj.

## Gra online
Konta, ranking i gra online wymagają serwera z folderu `server/` (patrz `DEPLOY.md`). W wersji na stronę są ukryte. Pojawią się, gdy gra zostanie zbudowana ze zmienną `EXPO_PUBLIC_SERVER_URL`.

## Licencje
- Gra: GPL-3.0 (plik `LICENSE`)
- [Stockfish](https://stockfishchess.org): GPL-3.0
- Zadania i nazwy debiutów: [Lichess](https://lichess.org), CC0
