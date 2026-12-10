# Wgranie serwera do internetu

Serwer jest gotowy do wgrania: `Dockerfile` w głównym folderze buduje go na każdym hostingu z Dockerem.
Potrzebne ustawienia na hostingu:

| Ustawienie | Wartość | Po co |
|---|---|---|
| Trwały dysk (volume) | podpięty pod `/data` | tu są konta, ranking i partie — bez tego znikną przy restarcie |
| `PORT` | zwykle ustawia go hosting sam | port serwera |
| `JWT_SECRET` (opcjonalnie) | długi losowy tekst | klucz do logowania; bez niego serwer sam go utworzy w `/data` |

## Railway (polecane)

1. Załóż konto na https://railway.com (to musisz zrobić sam).
2. W PowerShell, w folderze projektu:

```powershell
npm install -g @railway/cli
```

```powershell
railway login
```

```powershell
railway init
```

```powershell
railway up
```

3. W panelu Railway: projekt → usługa → **Settings → Networking → Generate Domain** (dostaniesz adres typu `https://roszada-production.up.railway.app`).
4. Tamże: **+ New → Volume**, podepnij go pod ścieżkę `/data`.
5. Sprawdź w przeglądarce adres z punktu 3 — powinno być „Serwer Brilliant Rook działa ♞”.

## Render (darmowy, tylko do testów)

Render wymaga repozytorium na GitHubie. Darmowy plan nie ma trwałego dysku (konta znikają przy restarcie) i usypia serwer po ~15 min bez ruchu.
New → Web Service → wybierz repozytorium → Runtime: **Docker**.

## Podłączenie aplikacji do serwera w internecie

Utwórz w głównym folderze projektu plik `.env` z adresem serwera:

```
EXPO_PUBLIC_SERVER_URL=https://TWOJ-ADRES.up.railway.app
```

i uruchom aplikację ponownie (`npx expo start`). Od teraz telefon i komputer łączą się z serwerem w internecie — można grać z każdym, nie tylko w domowym Wi-Fi.
Żeby wrócić do serwera lokalnego, usuń ten plik.

## Test serwera w internecie

```powershell
node server/smoke-test.mjs https://TWOJ-ADRES.up.railway.app
```

(tworzy dwa konta testowe `testA_…` / `testB_…` i rozgrywa nimi jedną partię)
