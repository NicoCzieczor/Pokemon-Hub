/*
 * Korrigiert in SaveViewer/data-pt.js die Item-Namen und -Bilder, die dort aus neueren Spielen stammen
 * (die Datei wurde aus PKHeX-Texten erzeugt, die für Gen 4 nachgebessert werden müssen – PKHeX macht das in
 * GameStrings.cs). Betrifft Platin und HeartGold/SoulSilver:
 *  - 426/427 VM07 Kaskade / VM08 Kraxler standen als „???“ da (und ließen sich im Save-Editor nicht hinzufügen)
 *  - 137–148 die Briefe von Gen 4 (Wiesenbrief … Ziegelbrief) statt der aus Gen 5 (Grußbrief …):
 *    PKHeX Resources/text/items/gen4/text_Mail4_{de,en}.txt
 *  - 486/487 gelbe und blaue Aprikoko waren vertauscht (pret/pokeheartgold include/constants/items.h)
 *  - 482/483 englisch wie in HG/SS: Silver Wing, Rainbow Wing (statt Feather), dazu ihre Bilder
 * Bilder: Namen der PokéAPI-Item-Sprites (sprites/items/<name>.png).
 *
 * Außerdem zwei Attacken, bei denen PKHeX Werte späterer Generationen nimmt (geprüft gegen pret/pokeplatinum,
 * res/moves/<name>/data.json – gilt genauso für HG/SS):
 *  - 174 Fluch: Typ ??? (in Gen 4 ein eigener Typ, erst ab Gen 5 Geist) → Typ 18, Name „???“ in text.*.types[18]
 *    (die Farbtabellen TYPE_HEX in SaveViewer, SaveEditor und Bosse haben dafür einen 19. Eintrag)
 *  - 295 Scheinwerfer: Stärke 70 (95 erst ab Gen 7)
 *
 * Aufruf (Node 18+, mehrfach ausführbar):  node SaveViewer/tools/fix-data-pt-gen4.js
 */
const fs = require('fs');
const path = require('path');

const FILE = path.join(__dirname, '..', 'data-pt.js');
const MAIL_DE = ['Wiesenbrief', 'Feuerbrief', 'Wasserbrief', 'Blütenbrief', 'Minenbrief', 'Stahlbrief', 'Rosabrief',
  'Schneebrief', 'Sternbrief', 'Luftbrief', 'Mosaikbrief', 'Ziegelbrief'];
const MAIL_EN = ['Grass Mail', 'Flame Mail', 'Bubble Mail', 'Bloom Mail', 'Tunnel Mail', 'Steel Mail', 'Heart Mail',
  'Snow Mail', 'Space Mail', 'Air Mail', 'Mosaic Mail', 'Brick Mail'];
const FIX = {
  de: { 426: 'VM07', 427: 'VM08', 486: 'Aprikoko Gelb', 487: 'Aprikoko Blau' },
  en: { 426: 'HM07', 427: 'HM08', 486: 'Yellow Apricorn', 487: 'Blue Apricorn', 482: 'Silver Wing', 483: 'Rainbow Wing' },
  sprites: { 426: 'hm07', 427: 'hm08', 486: 'yellow-apricorn', 487: 'blue-apricorn', 482: 'silver-wing', 483: 'rainbow-wing' },
};
// moveInfo[id] = [Typ, AP, Stärke, Genauigkeit, Klasse] → hier: Stelle → richtiger Wert
const TYPE_MYSTERY = 18;
const MOVE_FIX = { 174: { 0: TYPE_MYSTERY }, 295: { 2: 70 } };
MAIL_DE.forEach((n, i) => { FIX.de[137 + i] = n; });
MAIL_EN.forEach((n, i) => {
  FIX.en[137 + i] = n;
  FIX.sprites[137 + i] = n.toLowerCase().replace(' ', '-');
});

const src = fs.readFileSync(FILE, 'utf8');
const start = src.indexOf('window.PT_DATA = ') + 'window.PT_DATA = '.length;
const end = src.lastIndexOf(';');
const json = src.slice(start, end);
const data = JSON.parse(json);
if (JSON.stringify(data) !== json) throw new Error('data-pt.js ist nicht im erwarteten Format');

let changed = 0;
const set = (obj, key, value) => { if (obj[key] !== value) { obj[key] = value; changed++; } };
for (const [id, name] of Object.entries(FIX.de)) set(data.text.de.items, id, name);
for (const [id, name] of Object.entries(FIX.en)) set(data.text.en.items, id, name);
for (const [id, name] of Object.entries(FIX.sprites)) set(data.itemSprites, id, name);
for (const [id, fields] of Object.entries(MOVE_FIX))
  for (const [i, value] of Object.entries(fields)) set(data.moveInfo[id], i, value);
set(data.text.de.types, TYPE_MYSTERY, '???');
set(data.text.en.types, TYPE_MYSTERY, '???');

let head = src.slice(0, start);
const NOTE = ' * Gen-4-Item-Namen und -Attacken nachgebessert: SaveViewer/tools/fix-data-pt-gen4.js */';
if (!head.includes('fix-data-pt-gen4.js')) head = head.replace(/ \*\/(\r?\n)window\.PT_DATA = $/, (m, nl) => nl + NOTE + nl + 'window.PT_DATA = ');
else head = head.replace(' * Gen-4-Item-Namen nachgebessert: SaveViewer/tools/fix-data-pt-gen4.js */', NOTE);
fs.writeFileSync(FILE, head + JSON.stringify(data) + src.slice(end));
console.log(`data-pt.js: ${changed} Einträge korrigiert`);
