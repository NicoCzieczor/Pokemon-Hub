// X / Y: Spielstand lesen und ändern (oras-save/-edit/-bag.js mit LAYOUTS.xy), Erkennung (hub-save.js).
// Der Spielstand wird hier künstlich gebaut – mit den Blocklängen aus PKHeX (SaveBlockAccessor6XY, gleich wie in echten
// Spielständen). Geprüft wurde der Leser außerdem an einem echten X- und Y-Spielstand (nicht im Projekt).
// Ausführen: node --test "tests/*.test.*"
const test = require('node:test');
const assert = require('node:assert/strict');
global.window = global;
require('../SaveViewer/data-pt.js');
require('../SaveViewer/data-oras.js');
global.PtSave = require('../SaveViewer/pt-save.js');
global.OrasSave = require('../SaveViewer/oras-save.js');
global.OrasEdit = require('../SaveViewer/oras-edit.js');
global.OrasBag = require('../SaveViewer/oras-bag.js');
require('../SaveViewer/hub-save.js');
const D = window.ORAS_DATA;
const X = OrasSave.LAYOUTS.xy;

const LENGTHS = [0x2C8, 0xB88, 0x2C, 0x38, 0x150, 0x4, 0x8, 0x1C0, 0xBE, 0x24, 0x2100, 0x140, 0x440, 0x574, 0x4E28, 0x4E28,
  0x4E28, 0x170, 0x61C, 0x504, 0x6A0, 0x644, 0x104, 0x4, 0x420, 0x64, 0x3F0, 0x70C, 0x180, 0x4, 0xC, 0x48, 0x54, 0x644,
  0x5C8, 0x2F8, 0x1B40, 0x1F4, 0x1F0, 0x216, 0x390, 0x1A90, 0x308, 0x618, 0x25C, 0x834, 0x318, 0x7D0, 0xC48, 0x78, 0x200,
  0xC84, 0x628, 0x34AD0, 0xE058];
const u16 = (b, o) => b[o] | (b[o + 1] << 8);
const seeded = s => () => { s = (Math.imul(s, 1103515245) + 12345) >>> 0; return s / 4294967296; };
function emptySave(version = 25) {
  const b = new Uint8Array(OrasSave.SIZE_XY), T = OrasSave.SIZE_XY - 0x200;
  b.set([0x46, 0x45, 0x45, 0x42], T + 0x10);                  // 'BEEF'
  LENGTHS.forEach((len, i) => { const o = T + 0x14 + i * 8; b[o] = len & 0xFF; b[o + 1] = (len >> 8) & 0xFF; b[o + 2] = len >> 16; b[o + 4] = i; });
  b[0x14000] = 0x39; b[0x14001] = 0x30;                       // ID 12345
  b[0x14004] = version; b[0x1402D] = 5;                       // Y, deutsch
  'Serena'.split('').forEach((c, i) => { b[0x14048 + i * 2] = c.charCodeAt(0); });
  b[0x4200 + 0x0C] = 0b00000111;                              // Käfer-, Felsen-, Kampforden
  const empty = OrasSave.encryptPK6(new Uint8Array(232));
  for (let i = 0; i < 31 * 30; i++) b.set(empty, X.box + i * 232);
  OrasSave.blocks(b).forEach(k => OrasSave.writeChecksum(b, k));
  return b;
}
const valid = b => OrasSave.blocks(b).every(k => k.valid);
const add = (b, opts, to = { area: 'party', slot: 0 }) =>
  OrasEdit.addMon(b, to, OrasEdit.createMon(b, Object.assign({ rand: seeded(5), level: 10 }, opts), D), D).bytes;

test('X/Y wird erkannt und gelesen: Edition, Orden, Kalos-Dex, ORAS bleibt ORAS', () => {
  const b = emptySave(25);
  assert.equal(OrasSave.detect(b), 'xy');
  assert.equal(OrasSave.blocks(b).length, 55);
  const r = OrasSave.parse(b, D);
  assert.equal(r.ok, true);
  assert.equal(r.game, 'y');
  assert.equal(r.trainer.name, 'Serena');
  assert.equal(r.trainer.badgeCount, 3);
  assert.equal(r.dex.regionalTotal, 457, 'Zentral-, Küsten- und Berg-Kalos');
  assert.equal(r.checksums.general && r.checksums.storage, true);
  assert.equal(OrasSave.parse(emptySave(24), D).game, 'x');
});

test('HubSave: X/Y-Eintrag mit Kalos-Orden, -Fangorten und eigener Tasche', () => {
  const b = emptySave();
  const g = HubSave.of(b);
  assert.equal(g.key, 'xy');
  assert.equal(g.hubGame, 'x-y');
  assert.equal(g.Bag, OrasBag.xy);
  assert.equal(HubSave.locName(g.D, 'de', g.badges[0].city), 'Nouvaria City');
  assert.ok(g.catchLocs().includes(10) && !g.catchLocs().includes(170), 'Kalos statt Hoenn');
  assert.deepEqual(g.starterMet, { location: 10, level: 5 });
  assert.equal(HubSave.parse(b).kind, 'xy');
});

test('Neues Pokémon ins Team und in Box 3: X/Y-Stellen, Edition Y, Pokédex mit Sprache an der X/Y-Stelle', () => {
  let b = add(emptySave(), { species: 650 });
  b = add(b, { species: 653, location: 10 }, { area: 'box', box: 2, slot: 7 });
  const r = OrasSave.parse(b, D);
  assert.deepEqual(r.party.map(m => m.species), [650]);
  assert.equal(r.boxes[2].slots[7].species, 653);
  assert.equal(r.boxes[2].slots[7].version, 25);
  assert.equal(r.boxes[2].slots[7].metLocation, 10);
  assert.equal(u16(OrasSave.decryptPK6(b, X.box + (2 * 30 + 7) * 232, 232).data, 0x08), 653, 'Boxen ab 0x22600');
  assert.deepEqual(r.dex.caught, [650, 653]);
  const li = (653 - 1) * 7 + 4;                                 // Deutsch = Bit 4
  assert.ok(b[X.dex + 0x3C8 + (li >> 3)] & (1 << (li & 7)), 'Sprache im X/Y-Pokédex ab 0x3C8');
  assert.ok(valid(b), 'alle Prüfsummen stimmen');
});

test('Verschieben, Freilassen und Geld wie bei ORAS', () => {
  let b = add(emptySave(), { species: 650 });
  b = add(b, { species: 656 }, { area: 'box', box: 0, slot: 0 });
  b = OrasEdit.moveMon(b, { area: 'box', box: 0, slot: 0 }, { area: 'party', slot: 1 }, D).bytes;
  let r = OrasSave.parse(b, D);
  assert.deepEqual(r.party.map(m => m.species), [650, 656]);
  b = OrasEdit.releaseMon(b, { area: 'party', slot: 1 }).bytes;
  b = OrasEdit.setMoney(b, 123456);
  r = OrasSave.parse(b, D);
  assert.deepEqual(r.party.map(m => m.species), [650]);
  assert.equal(r.trainer.money, 123456);
  assert.ok(valid(b));
});

test('Tasche: 106 TM-Plätze, Medizin 8 Byte früher, keine ORAS-Items, ORAS-Tasche lehnt X/Y ab', () => {
  const b = emptySave();
  assert.equal(OrasBag.read(b), null);
  const bag = OrasBag.xy.read(b);
  bag[3].push({ id: 50, count: 7 });            // Sonderbonbon (Medizin)
  bag[1].push({ id: 718, count: 1 });           // erst in ORAS → aussortiert
  const out = OrasBag.xy.write(b, bag);
  assert.deepEqual(OrasBag.xy.read(out)[3], [{ id: 50, count: 7 }]);
  assert.deepEqual(OrasBag.xy.read(out)[1], []);
  assert.equal(u16(out, 0x400 + 0x968), 50);
  assert.equal(OrasBag.xy.POCKETS[2].slots, 106);
  assert.equal(OrasBag.xy.pocketOf(718), -1);
  assert.ok(valid(out));
});
