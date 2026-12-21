# COMMITTED ($COMMITTED): Is the dev actually shipping?

Klistra in en CA. COMMITTED hittar GitHub-repot bakom coinet och ger betyg A–F på riktig data.

Live: https://comitted.fun (www.comitted.fun skickas vidare dit; DNS hos Porkbun pekar på Vercel).

## Vad som finns
| Del | Fil | Källa |
|---|---|---|
| Sajten | `index.html` (byggs från `src/` med `python3 build.py`) | – |
| Checkern | `api/check.js` → `/api/check?ca=…` | DexScreener, pump.fun, coinets sajt, GitHub |
| Dagens repo-coins | `api/coins.js` → `/api/coins` | DexScreener-profiler/boosts + pump.fun, betygsatta live |
| Grafik | `grafik/` (pfp, banner, launch), `og.png`, `fav.png`, `logo.png`. Pfp:n (pixel-commit-nod i bläck med grön bock på sajtens papper, vald 21 dec) ritas i `grafik/pfp_paper.py`, resten i `graphics.html` | – |

Allt cachas (check 5 min, dagens lista 10 min) så GitHubs gräns inte slår i.

## Fyll i efter launch
Öppna `src/part_app.js` och sök efter `const CONFIG`:
- `ca`: $COMMITTED:s CA. Då visas den i heron, token-delen och footern, och Buy-knapparna går till pump.fun.
- `x`: länken till coinets X-konto.

Kör sedan `python3 build.py` och pusha. Vercel deployar själv.

## GitHub-nyckel (rekommenderas)
Utan nyckel får sajten bara 60 anrop i timmen mot GitHub. Lägg en gratis GitHub-token i Vercel som miljövariabeln `GITHUB_TOKEN` (inga behörigheter behövs, bara läsning av publika repon).

## Betyget
Ägaren postade CA:n 30 · Repot äldre än coinet 20 · Senaste commit 15 · Commits 26 veckor 15 · Bidragare 10 · Stjärnor 5 · Sajten uppe 5.
A ≥ 85 %, B ≥ 70 %, C ≥ 55 %, D ≥ 40 %, annars F. Inget repo = F. Kontroller utan data (t.ex. ingen sajt) räknas bort.

## Snapshot
`src/snapshot.json` är GopherTube-rapporten från 18 dec 2026 07:40 UTC (riktig data). Den visas bara tills live-API:t svarat, och är då märkt "snapshot".
