# Tests

Regressionstests für die Korrekturen aus dem Prüfbericht. Keiner davon schickt etwas an echte Server.

**Schnelltests** (nur Node, keine Installation):

```
node --test "tests/*.test.*"
```

**Browser-, Funktions- und Datenbanktests** (brauchen Node und Google Chrome):

```
cd tests/e2e
npm install
npm test
```

| Datei | Prüft |
|---|---|
| `map-ruby-sapphire.mjs` | Rubin/Saphir lädt echte GBA-Tiles, 58 Hoenn-Orte, getrennte Editionsdaten und Offline-Dateien |
| `map-unova-b2w2.mjs` | Schwarz 2/Weiß 2 lädt echte Weiß-2-ROM-Tiles, 82 Einall-Orte und getrennte Funddaten |
| `map-kalos-xy.mjs` | X/Y lädt echte 3DS-ROM-Tiles, 74 Kalos-Orte und getrennte Editionsdaten |
| `map-oras.mjs` | Omega Rubin/Alpha Saphir: Hoenn-Karte aus der ROM, Xeneroville auf der Karte, Team-Verstecke je Edition, Orte ohne feste Stelle, Sprache der Kartenlabels |
| `map-drawer.mjs` | Seitenfenster der Karte: beim Start zu, Filter über der Karte, Griff öffnet/schließt, Ort aus Liste oder Karte öffnet es (Karte rückt in den freien Teil), Esc, Direktlink, Suche, Handy von unten, Englisch, Kanto |
| `map-alola-sm.mjs` | Sonne/Mond lädt echte gerenderte Gen-7-Szenen, 63 Alola-Orte und getrennte Editionsdaten |
| `functions.mjs` | Save-Editor-Konflikt, Service Worker, Zeitball |
| `catch.mjs` | Fangformeln Gen 1–4 gegen nachgerechnete Fälle |
| `sql.mjs` | `supabase/*.sql` in einem echten Postgres (PGlite) mit nachgebauten Supabase-Teilen |
| `pages.mjs` | alle Seiten starten fehlerfrei, Laden mit Platzhaltern, Backup, verspätete Antworten, Töne des Spielautomaten (nur am Hebel, abschaltbar) |
| `randomizer-settings.mjs` | Randomizer-Einstellungen: am Anfang nichts gewählt (Würfeln gesperrt), Optionen je Spiel (Zerrwelt nur Platin, Begegnungen je Tageszeit nur HG/SS, Mega-Optionen nur Omega Rubin / Alpha Saphir), eigene Auswahl je Spiel, `.rnqs` laden und speichern |
| `randomizer-seed.mjs` | Randomizer „Frühere Würfe“ (Java durch eine Attrappe ersetzt): Würfeln über `SeededCli`, Seed aus dem Log gemerkt samt Einstellungen und Dateiname, „genau so nochmal“ mit Seed und gemerkten Einstellungen (gleicher Dateiname), Spoiler-Log eines älteren Wurfs nachträglich, Einträge anderer ROMs nur mit Hinweis, Vergessen, kein doppelter Dateiname; „Spiel teilen“: Code kopieren und beim Freund einfügen (gleicher Seed, gleiche Einstellungen), kaputter Code, Code für ein anderes Spiel, Spoiler-Log einlesen, Patch (.bps) aus einer gewürfelten .nds erstellen und anwenden (Byte für Byte gleich), ungewürfelte bzw. fremde .nds, Patch zu anderer Original-ROM |
| `map.mjs` | Rot/Blau lädt die lokale Kanto-Karte, Ortsdetails und Wechsel zurück zu Platin |
| `map-gold-silver.mjs` | Gold/Silber lädt 72 echte GBC-Außenkarten, Editionsdaten und Offline-Dateien |
| `map-diamond-pearl.mjs` | Diamant/Perl lädt echte DS-3D-Tiles, 61 Sinnoh-Orte, Editionsdaten und Offline-Dateien |
| `map-frlg.mjs` | Feuerrot/Blattgrün über die Platin-Karte: ROM-Tiles, Kanto + Sieben Inseln, Innenkarten, Eingänge, Editionsdaten und Offline-Dateien |
| `map-emerald.mjs` | Smaragd über die Platin-Karte: ROM-Tiles, Hoenn mit Safari-Zone und Kampfzone, Innenkarten, Unterwasser, Xeneroville im Krater, Offline-Dateien |
| `run-chronicle.mjs` | Run-Dashboard, Chronik: Zeitleiste, Momente festhalten, Run beenden, Bild (PNG) erzeugen, letzter Kampf = gewonnen, ältere Runs ohne Zeitpunkte |
| `run-stats.mjs` | Run-Dashboard, Statistik über alle Runs: Zahlen und Schnitt, wo am meisten stirbt, am längsten dabei, Laufend + Archiv (Klick öffnet den Run), Abzeichen an der Run-Leiste, Handy-Breite, Englisch, ältere Runs |
| `bosse-yellow.mjs` | Boss-Planer in Gelb: Story mit Jessie & James, Rivale je nach Evolis Entwicklung, Sonderattacken aus dem Spiel, Gelb-Trainerpass und -Sprites, eigenes Team, Wechsel zu Rot / Blau, Englisch |
| `bosse-counter.mjs` | Konter-Finder im Boss-Planer (Platin): fangbare Arten vor Veit (11, beste 5, „alle zeigen“), Kandidat aufklappen (Attacken, Duell je Gegner) und ins eigene Team, Starter-Wechsel, gewürfelter Stand (wilde Pokémon und Entwicklungen aus dem Randomizer-Stand) und älterer Stand ohne Entwicklungen, Englisch, ORAS ohne Konter-Finder |
| `save-gen4.mjs` | HeartGold/SoulSilver und Diamant/Perl in Save-Viewer und Save-Editor (künstlich gebaute Spielstände): Edition, Orden (HG/SS 16), regionaler Dex, Bälle (HG/SS mit Aprikoko-Bällen) und Fangorte beim neuen Pokémon, Beutel; mit `SAVE_FILE=<Spielstand>` zusätzlich ein echter |
| `save-xy.mjs` | X / Y in Save-Viewer und Save-Editor (künstlich gebauter Spielstand): Edition, Kalos-Orden, Kalos-Dex, Kalos-Fangorte beim neuen Pokémon, Beutel; mit `SAVE_FILE=<main>` zusätzlich ein echter |
| `duo.mjs` | Duo gegen nachgebaute Supabase-Funktionen (`fake-supabase.js`) |
| `update.mjs` | Service Worker echt: Versionsanzeige, Update bei offener Startseite, offline (auf einer Kopie des Projekts) |

Zusätzliche Kartenprüfungen: `map-yellow-crystal.mjs` prüft Gelb und Kristall.

Chrome liegt woanders? `CHROME_PATH` setzen.
