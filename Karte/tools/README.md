# Karten neu bauen

Hier steht, aus welchen Schritten jede Karte der Seite „Karte“ entsteht und was danach im Projekt nachzuziehen ist.
Die Einzelheiten (Formate, Sonderfälle, alle Schalter) stehen im Kopf des jeweiligen Skripts, die Quellen in der
`SOURCE.txt` im Kachelordner der Karte.

- **ROMs und Checkouts kommen nie ins Projekt.** Die Skripte lesen sie nur. Arbeitsordner (`<render>`, `<gefüllt>`,
  `<arbeit>`) liegen ebenfalls außerhalb, sie werden mehrere hundert MB groß.
- Alle Befehle laufen vom Projektordner aus.
- Gebraucht werden Node 18 oder neuer und Python 3 mit Pillow. `fill-oras.py`, `fill-xy.py` und `compose-unova.py`
  brauchen zusätzlich numpy.
- Einige Skripte laden Dateien aus dem Netz (pret auf GitHub, PokeAPI-CSV, PKHeX) und legen sie in einem Cache-Ordner
  ab. Standard ist der Temp-Ordner, ein zweiter Lauf geht dann schnell.

## Überblick

| Spiel | Ansicht | Daten | Kacheln | Quelle | Schritte |
| --- | --- | --- | --- | --- | --- |
| Rot / Blau | kanto.js | `kanto.json` | `tiles-kanto` | pret/pokered | 1 |
| Gelb | kanto.js | `yellow.json` | `tiles-yellow` | pret/pokeyellow | 1 |
| Gold / Silber | kanto.js | `gold-silver.json` | `tiles-gold-silver` | pret/pokegold | 1 |
| Kristall | kanto.js | `crystal.json` | `tiles-crystal` | pret/pokecrystal | 1 |
| Rubin / Saphir | kanto.js | `ruby-sapphire.json` | `tiles-ruby-sapphire` | pret/pokeruby | 1 |
| Feuerrot / Blattgrün | app.js | `frlg.json` | `tiles-frlg` | deutsche Feuerrot-ROM + pret/pokefirered | 4 |
| Smaragd | app.js | `emerald.json` | `tiles-emerald` | deutsche Smaragd-ROM + pret/pokeemerald | 4 |
| Diamant / Perl | kanto.js | `diamond-pearl.json` | `tiles-diamond-pearl` | pret/pokediamond, PokeAPI | 3 |
| Platin | app.js | `platin.json`, `encounter-areas.js` | `tiles` | pret/pokeplatinum, PokeAPI-CSV (aus dem Netz) | 3 |
| HeartGold / SoulSilver | app.js | `hgss.json` | `tiles-hgss` | pret/pokeheartgold + deutsche HG/SS-ROM | 4 |
| Schwarz / Weiß | kanto.js | `unova.json` | `tiles-unova/black`, `/white` | deutsche Weiß-ROM, PokeAPI | 7 |
| Schwarz 2 / Weiß 2 | kanto.js | `unova-b2w2.json` | `tiles-unova-b2w2` | deutsche Weiß-2-ROM + fuddlesworth/pokebw2 | 3 |
| X / Y | kanto.js | `kalos-xy.json` | `tiles-kalos-xy` | eigene X- und Y-ROM | 4 |
| Omega Rubin / Alpha Saphir | hoenn.js | `oras.json`, `encounter-areas-oras.js` | `tiles-oras` | Omega-Rubin-ROM, pret/pokeemerald, PKHeX | 4 |
| Sonne / Mond | kanto.js | `alola-sm.json` | `tiles-alola-sm` | Ultra-Sonne-ROM, USUMStudio, PokeAPI-CSV | 3 |

Ansicht: `app.js` ist die Platin-Karte mit Innenkarten, Items und Trainern; `hoenn.js` die Hoenn-Karte von ORAS;
`kanto.js` die einfache Karte (Orte und wilde Pokémon). Daten und Kacheln liegen in `Karte/`.

## Nach jedem Neubau

1. In `sw.js` die `TILE_VERSION` hochzählen (z. B. `t34` → `t35`). Sonst behalten Geräte die alten Kartenblätter.
2. `node tools/build-sw-version.js` – neue Version der Seite.
3. Die Tests der Karte laufen lassen: `node --test tests/<spiel>-map.test.cjs` und in `tests/e2e` die passende
   `map-*.mjs` (Liste in `tests/README.md`). Ändert sich die Zahl der Orte, steht sie dort im Test.
4. In der `SOURCE.txt` des Kachelordners Commit und ROM nachtragen, falls sich etwas geändert hat.
5. Größe im Blick behalten: `Karte/` hatte am 17. 11. 2026 rund 270 MB, und jeder Neubau der Kacheln legt etwas auf die
   Git-Historie. Nach bisherigem Stand erlaubt GitHub Pages etwa 1 GB.

## Die Karten im Einzelnen

### Rot/Blau, Gelb, Gold/Silber, Kristall, Rubin/Saphir

Ein Befehl je Karte, keine ROM. Das Skript schreibt Kacheln und Daten direkt nach `Karte/`.

```
python Karte/tools/build-kanto.py <pokered>
python Karte/tools/build-yellow.py <pokeyellow>          (nutzt build-kanto.py)
python Karte/tools/build-gold-silver.py <pokegold>
python Karte/tools/build-crystal.py <pokecrystal>        (nutzt build-gold-silver.py)
python Karte/tools/build-ruby-sapphire.py <pokeruby>
```

Außer bei Rot/Blau speichert `--preview <bild.png>` zusätzlich eine Übersicht außerhalb des Kachelordners.
Die verwendeten Commits stehen in den `SOURCE.txt`.

### Feuerrot / Blattgrün

```
node Karte/tools/render-frlg.js <feuerrot.gba> <render> --decomp=<pokefirered> --no-interiors
node Karte/tools/build-frlg.js <pokefirered> <render>/render.json <feuerrot.gba>
node Karte/tools/render-frlg.js <feuerrot.gba> <render> --decomp=<pokefirered> --interiors-only --data=Karte/frlg.json
python Karte/tools/make-tiles.py <render> Karte/tiles-frlg --interiors <render> --lossless
```

Die ROM liefert Grafik und deutsche Namen, die Unterschiede von Blattgrün kommen aus dem Checkout.

### Smaragd

```
node Karte/tools/render-emerald.js <smaragd.gba> <render> --decomp=<pokeemerald>
node Karte/tools/build-emerald.js <pokeemerald> <render>/render.json <smaragd.gba>
node Karte/tools/render-emerald.js <smaragd.gba> <render> --decomp=<pokeemerald> --interiors-only --data=Karte/emerald.json
python Karte/tools/make-tiles.py <render> Karte/tiles-emerald --interiors <render> --lossless
```

### Diamant / Perl

```
node Karte/tools/render-diamond-pearl.js <pokediamond> <render>
node Karte/tools/build-diamond-pearl.js <pokediamond> <render>/render.json
python Karte/tools/make-tiles.py <render> Karte/tiles-diamond-pearl
```

Die wilden Pokémon kommen aus der PokeAPI.

### Platin

```
node Karte/tools/build-platin.js Karte [<cache>]
node Karte/tools/render-platin.js <render> [<cache>] --data=Karte/platin.json --ref=c6689696d5fb51a644239702cb556eb52012a46a
python Karte/tools/make-tiles.py <render> Karte/tiles
```

`--ref` ist nötig: Seit dem 4. 11. 2026 liegen Kopf-Tabelle und Matrizen auf dem `main` von pret/pokeplatinum anders,
`c6689696…` ist der letzte Stand mit dem alten Aufbau. `build-platin.js` liest noch vom `main`; scheitert es dort, ist
vermutlich derselbe Umbau schuld. Die Innenkarten rendert `render-platin.js` aus `platin.json` mit, deshalb zuerst
`build-platin.js`.

### HeartGold / SoulSilver

```
node Karte/tools/render-hgss.js <pokeheartgold> <render> --no-interiors
node Karte/tools/build-hgss.js <pokeheartgold> <render>/render.json <deutsche-hgss.nds>
node Karte/tools/render-hgss.js <pokeheartgold> <render> --interiors-only --data=Karte/hgss.json
python Karte/tools/make-tiles.py <render> Karte/tiles-hgss
```

Ein Teil-Checkout reicht. `build-hgss.js` nennt in seinem Kopf, was es braucht. Der Renderer braucht dazu
`files/fielddata/`, `files/data/arealight.narc`, `files/a/0/4/0`, `4/2`, `4/3`, `4/4`, `6/5`, `7/0` und
`files/a/1/0/7`, `0/8`, `4/8`.

### Omega Rubin / Alpha Saphir

```
node Karte/tools/build-oras.js <omega-rubin.3ds> [<cache>]        → Karte/oras.json, Karte/encounter-areas-oras.js
node Karte/tools/render-oras.js <omega-rubin.3ds> <render>         → Blöcke + Karte/tiles-oras/places.json   (3–4 min)
python Karte/tools/fill-oras.py <render> <gefüllt>                 (etwa 1 min)
python Karte/tools/make-tiles.py <gefüllt> Karte/tiles-oras        (etwa 8 min)
```

Die ROM muss entschlüsselt sein (`.3ds` oder `.cxi`) und darf nicht randomisiert sein. Die Abweichungen von Alpha Saphir
kommen aus den Tabellen von PKHeX. Nur die Orte, Items und Trainer neu (ohne Bild, etwa 1 s):
`node Karte/tools/render-oras.js <omega-rubin.3ds> <render> --places-only`.

### X / Y

```
node Karte/tools/render-xy.js <pokemon-x.3ds> <render> --places=Karte/tiles-kalos-xy/places.json   (etwa 8 min)
python Karte/tools/fill-xy.py <render> <gefüllt>                                                   (etwa 3 min)
python Karte/tools/make-tiles.py <gefüllt> Karte/tiles-kalos-xy --quality 70                       (etwa 12 min)
node Karte/tools/build-xy.js <pokemon-x.3ds> <pokemon-y.3ds> Karte/tiles-kalos-xy/places.json
```

`build-xy.js` liest die wilden Pokémon aus beiden ROMs. Deshalb nur saubere ROMs nehmen: Mit einer randomisierten
`.cxi` stünden gewürfelte Pokémon in der Karte.

### Schwarz / Weiß

```
node Karte/tools/layout-unova.js <weiss.nds> <arbeit>/layout.json
node Karte/tools/render-unova.js <weiss.nds> <arbeit>/renders --layout=<arbeit>/layout.json
python Karte/tools/compose-unova.py <arbeit>/layout.json <arbeit>/renders <arbeit>/black --edition=black
python Karte/tools/compose-unova.py <arbeit>/layout.json <arbeit>/renders <arbeit>/white --edition=white
python Karte/tools/make-tiles.py <arbeit>/black Karte/tiles-unova/black
python Karte/tools/make-tiles.py <arbeit>/white Karte/tiles-unova/white
node Karte/tools/build-unova.js Karte/unova.json --layout=<arbeit>/layout.json [--reuse=Karte/unova.json]
```

Beide Editionen entstehen aus der Weiß-ROM. `--reuse` übernimmt die wilden Pokémon aus der alten `unova.json`, statt
die PokeAPI neu abzufragen. `compose-unova.py … --preview=<bild.png>` speichert nur Stratos City zum Prüfen.
**Stratos City ist seit dem 17. 11. 2026 pausiert** und wird erst wieder angefasst, wenn das neu entschieden ist.

### Schwarz 2 / Weiß 2

Diese Karte stammt noch aus dem ersten Aufbau. Sie wurde vor dem Umbau der Schwarz/Weiß-Werkzeuge gebaut und ist
zusammen mit Stratos City geparkt. Nach `SOURCE.txt` vermutlich so (nicht nachgeprüft):

```
node Karte/tools/render-unova.js <weiss2.nds> <render>
python Karte/tools/make-tiles.py <render> Karte/tiles-unova-b2w2
node Karte/tools/build-unova-b2w2.js <pokebw2>
```

### Sonne / Mond

Hier gibt es keine zusammenhängende Karte. Die Ansicht ist ein Bilderatlas aus einzelnen Feldszenen der Ultra-Sonne-ROM:

```
node Karte/tools/extract-romfs.js <ultra-sonne.3ds> <dump> a/0/8/2 a/0/8/6
python Karte/tools/capture-usum.py <USUMStudio-viewport.exe> <dump> <gebiet> <captures>/area-<gebiet>.png
python Karte/tools/build-alola-sm.py <captures> Karte/tiles-alola-sm --pokeapi-csv <pokeapi>/data/v2/csv
```

`capture-usum.py` läuft einmal je Gebiet; die Gebietsnummern stehen in `PLACES` in `build-alola-sm.py`. Welche Form der
Auszug für USUMStudio genau hatte, ist nicht festgehalten.

## Prüfen, wenn etwas komisch aussieht

- Erst ein Stück rendern statt der ganzen Karte: `--only=…` können `render-platin`, `render-hgss`,
  `render-diamond-pearl`, `render-oras`, `render-xy` und `render-unova`.
- `render-oras.js` und `render-xy.js`: `--probe=x,y` nennt Matrix, Material und Farbe an einer Kartenstelle.
  Dazu gibt es `--mats=…`, `--solo`, `--eqs`, `--noprops`, `--place=…` und `--cull=…`, bei X/Y zusätzlich `--dump` und
  `--probe-old`. Genaueres steht im Kopf der Skripte.
- `make-tiles.py … --preview <bild.png>` speichert die ganze Karte als ein Bild.
- Hilfsskripte aus früheren Runden (Kontaktbögen, Ausschnitte, Lade-Helfer) lagen nur in temporären Arbeitsordnern und
  gibt es nicht mehr. Die Debug-Schalter oben decken das meiste ab.

## Gemeinsame Bausteine

Wer eines dieser Skripte ändert, prüft auch die Karten, die darauf aufbauen:

| Skript | wird benutzt von |
| --- | --- |
| `render-platin.js` | render-hgss, render-diamond-pearl, render-unova, render-frlg und render-emerald (PNG schreiben), `Pokelocke/tools/build-center.py` |
| `render-frlg.js` | render-emerald |
| `render-oras.js` | render-xy |
| `render-unova.js` | layout-unova |
| `Bosse/oras-rom.js` | build-oras, render-oras |
| `build-kanto.py` | build-yellow |
| `build-gold-silver.py` | build-crystal |
| `gba-text.js` | build-frlg, build-emerald |
| `nds-text.js` | build-hgss |
| `make-tiles.py` | alle Karten außer den fünf pret-Python-Karten und Sonne/Mond |
