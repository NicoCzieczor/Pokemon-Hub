// Konter-Finder (Bosse/counter.js): Spielverlauf je Kampf, fangbare Arten, Entwicklungen per Level; dazu das Lesen der
// Entwicklungen aus einer ROM (Bosse/rando.js). Grunddaten: Bosse/counter-pt.json. Ausführen: node --test "tests/*.test.*"
const test = require('node:test');
const assert = require('node:assert/strict');
global.window = global.window || global;
global.document = global.document || { currentScript: null, addEventListener() {} };
global.addEventListener = global.addEventListener || (() => {});
require('../SaveViewer/data-pt.js');
require('../Karte/encounter-areas.js');
require('../rando-state.js');
const C = require('../Bosse/counter.js');
const Rando = require('../Bosse/rando.js');
const D = require('../Bosse/counter-pt.json');
const B = require('../Bosse/bosses.json');
const AREAS = window.PT_ENCOUNTER_AREAS, table = window.PokeHubRando.wildTable;
const N = window.PT_DATA.text.de.species;
const opts = (step, level, extra) => Object.assign({ step, level, wild: D.wild, areas: AREAS, table, evo: D.evo, starter: 387 }, extra);
const names = list => list.map(c => N[c.species]);

test('Jeder Story-Kampf hat einen Schritt, die Schritte gehen der Reihe nach, nach der Liga ist alles offen', () => {
  B.story.forEach(g => assert.ok(C.FIGHT_STEP[g.key] != null, g.key));
  const all = new Set(Object.values(AREAS).flatMap(a => a.enc));
  assert.equal(C.unlocked(C.POST).tables, 'all');
  // vor der Liga: alle Tabellen bis auf die Gebiete danach (Kahlberg, Höhle der Umkehr, Blizzach-Tempel, Pokémon-Landgut, Routen 224–230)
  const story = C.unlocked(19).tables, later = [...all].filter(t => !story.has(t));
  assert.deepEqual(later.filter(t => ![56, 57, 58, 106, 107, 108, 109, 110, 111, 117, 171, 172, 173, 174, 175, 178, 181, 182].includes(t) && !(t >= 60 && t <= 80)), []);
  for (let i = 1; i <= 19; i++) C.unlocked(i - 1).tables.forEach(t => assert.ok(C.unlocked(i).tables.has(t), `Tabelle ${t} bleibt offen`));
});

test('Kraterberg nach Teilen, Wasser nach Angel/Surfer', () => {
  const at = key => C.unlocked(C.FIGHT_STEP[key]);
  assert.ok(at('LEADER_FANTINA').tables.has(10), 'Kraterberg Süd vor Lamina');
  assert.ok(!at('LEADER_FANTINA').tables.has(22) && at('LEADER_CANDICE').tables.has(22), 'Kraterberg B1F erst vor Frida');
  assert.ok(!at('LEADER_CANDICE').tables.has(18) && at('COMMANDER_MARS_SPEAR_PILLAR').tables.has(18), '6F erst vor der Speersäule');
  assert.deepEqual(['RIVAL_ROUTE_203', 'LEADER_ROARK', 'LEADER_MAYLENE', 'RIVAL_CANALAVE_CITY', 'CHAMPION_CYNTHIA'].map(k => { const u = at(k); return [u.old, u.good, u.surf, u.super]; }),
    [[false, false, false, false], [true, false, false, false], [true, true, false, false], [true, true, true, false], [true, true, true, false]]);
});

test('Vor Veit: 11 Arten, Staralili schon als Staravia, Karpador nur mit der Angel', () => {
  const list = C.candidates(opts(C.FIGHT_STEP.LEADER_ROARK, 14));
  assert.equal(list.length, 11);
  assert.ok(names(list).includes('Staravia') && !names(list).includes('Staralili'));
  const karp = list.find(c => c.species === 129);
  assert.ok(karp.from.every(f => f.how === 'old'));
  assert.deepEqual(list.find(c => c.species === 387).from, [{ species: 387, place: null, how: 'starter' }]);
  // vor dem ersten Rivalen gibt es nur den Starter
  assert.deepEqual(C.candidates(opts(0, 5)).map(c => c.species), [387]);
});

test('Entwicklungen: nur per Level, Verzweigungen alle, Tausch nicht – gewürfelt zählt die ROM', () => {
  assert.deepEqual(C.evolve(396, 13, D.evo), [396]);
  assert.deepEqual(C.evolve(396, 14, D.evo), [397]);
  assert.deepEqual(C.evolve(396, 34, D.evo), [398]);
  assert.deepEqual(C.evolve(265, 7, D.evo).sort(), [266, 268]);
  assert.deepEqual(C.evolve(265, 10, D.evo).sort(), [267, 269]);
  assert.deepEqual(C.evolve(236, 20, D.evo).sort((a, b) => a - b), [106, 107, 237]);
  assert.deepEqual(C.evolve(64, 60, D.evo), [64], 'Kadabra nur per Tausch');
  assert.deepEqual(C.evolve(133, 60, D.evo), [133], 'Evoli nur mit Stein, Freundschaft oder Ort');
  const evo = D.evo.slice(); evo[64] = [[4, 37, 65]];   // „unmögliche Entwicklungen ändern“ im Randomizer
  assert.deepEqual(C.evolve(64, 41, evo), [65]);
});

test('rando.js: Entwicklungen aus evo.narc lesen, nur Abweichungen merken', () => {
  const { evolutionsFrom, changedFrom } = Rando._internal;
  const e = new Uint8Array(44);
  [[4, 18, 388], [7, 84, 999]].forEach(([m, p, t], i) => { e[i * 6] = m; e[i * 6 + 2] = p; e[i * 6 + 4] = t & 0xFF; e[i * 6 + 5] = t >> 8; });
  assert.deepEqual(evolutionsFrom([e, new Uint8Array(44)]), [[[4, 18, 388], [7, 84, 999]], []]);
  assert.deepEqual(changedFrom([[[4, 18, 388]], [], [[5, 0, 65]]], [[[4, 18, 388]], [], [[4, 37, 65]]]), { 2: [[5, 0, 65]] });
  assert.equal(D.evo.length, 508);
  assert.deepEqual(D.evo[387], [[4, 18, 388]], 'Chelast mit Lv. 18 (aus der Platin-ROM)');
  assert.deepEqual(D.learn[387].slice(0, 4), [[1, 33], [5, 110], [9, 71], [13, 75]], 'Tackle, Panzerschutz, Absorber, Rasierblatt');
});
