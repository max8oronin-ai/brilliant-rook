# Roszada

Darmowe szachy w przeglądarce: bez reklam, bez konta i bez instalowania.

## Co jest w grze
- Gra z komputerem (8 poziomów) i we dwóch na jednym urządzeniu, także w wariantach
- Siedem postaci z własnym stylem, debiutami i komentarzami: Profesor Puchacz, Kosmo, Borzymir, Błysk, Kasjan, Jeżynka i Zgrzyt
- Kampania, turniej, pojedynki postaci, osiągnięcia
- Lekcje od zera, zadania, Puzzle Rush, zadanie dnia, trening debiutów, słynne partie
- Analiza partii silnikiem Stockfish

Wszystko liczy się w przeglądarce gracza. Postępy zapisują się tylko na jego urządzeniu.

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
   Postacie: `puchacz`, `kosmo`, `borzymir`, `blysk`, `kasjan`, `jezynka`, `zgrzyt`.
2. Uruchom `node scripts/make-voices.mjs`. Skrypt utworzy też listy kwestii do nagrania.

Postać bez nagrań mówi syntezatorem przeglądarki. Do publicznej wersji dodawaj tylko własne głosy albo takie, na które masz zgodę.

## Gra online
Konta, ranking i gra online wymagają serwera z folderu `server/` (patrz `DEPLOY.md`). W wersji na stronę są ukryte. Pojawią się, gdy gra zostanie zbudowana ze zmienną `EXPO_PUBLIC_SERVER_URL`.

## Licencje
- Gra: GPL-3.0 (plik `LICENSE`)
- [Stockfish](https://stockfishchess.org): GPL-3.0
- Zadania i nazwy debiutów: [Lichess](https://lichess.org), CC0
