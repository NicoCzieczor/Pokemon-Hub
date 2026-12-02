/*
 * Grunddaten für den Konter-Finder (Platin) aus der unveränderten Platin-ROM → Bosse/counter-pt.json
 *
 *   node Bosse/tools/build-counter-pt.js <Platin.nds>
 *
 * Gelesen wird mit rando.js – genau so, wie der Hub eine gewürfelte ROM liest. Damit ist das Original die Grundlage,
 * und bei einer gewürfelten ROM merkt sich der Hub nur, was anders ist (learn/evo in „bosse-rando“).
 *   wild   Encounter-Tabellen von pl_enc_data.narc (Format: rando.js readWild; Orte: Karte/encounter-areas.js)
 *   learn  Level-Attacken je Art (wotbl.narc): [[level, attacke], …]
 *   evo    Entwicklungen je Art (evo.narc): [[methode, wert, ziel], …], Methoden wie pret/pokeplatinum EVO_*
 * Die Tabellen sind in allen Sprachfassungen gleich; geprüft wird nur, dass es Platin ist (Spielcode CPU…).
 */
const fs = require('fs');
const path = require('path');
const Rando = require('../rando.js');

const rom = process.argv[2];
if (!rom) { console.error('Aufruf: node Bosse/tools/build-counter-pt.js <Platin.nds>'); process.exit(2); }
const buf = fs.readFileSync(rom);
const read = (s, e) => Promise.resolve(new Uint8Array(buf.subarray(s, e)));

Rando.readTables(read).then(r => {
  if (!/^CPU/.test(r.code || '')) throw new Error('Das ist keine Platin-ROM (Spielcode ' + r.code + ')');
  // Leere Listen am Ende weglassen, Arten ohne Entwicklung als []
  const data = { version: 1, source: 'Pokémon Platin (ROM, unverändert)', wild: r.wild, learn: r.learn, evo: r.evo };
  const json = JSON.stringify(data);
  const out = path.join(__dirname, '..', 'counter-pt.json');
  fs.writeFileSync(out, json);
  console.log('geschrieben:', out, Math.round(json.length / 1024), 'KB –', r.wild.length, 'Tabellen,', r.learn.length, 'Lernlisten,',
    r.evo.filter(e => e.length).length, 'Arten mit Entwicklung');
}).catch(e => { console.error(e.message || e); process.exit(1); });
