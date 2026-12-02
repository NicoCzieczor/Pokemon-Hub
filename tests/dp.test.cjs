// Diamant / Perl: Spielstand lesen und ändern (pt-save/-edit/-bag.js mit LAYOUTS.dp), Erkennung (hub-save.js).
// Der Spielstand wird hier künstlich gebaut – mit den Positionen aus PKHeX (SAV4DP.cs). Geprüft wurde der Leser
// außerdem an 5 echten D/P-Spielständen (nicht im Projekt). Ausführen: node --test "tests/*.test.*"
const test = require('node:test');
const assert = require('node:assert/strict');
global.window = global;
require('../SaveViewer/data-pt.js');
global.PtSave = require('../SaveViewer/pt-save.js');
global.PtEdit = require('../SaveViewer/pt-edit.js');
global.PtBag = require('../SaveViewer/pt-bag.js');
require('../SaveViewer/hub-save.js');
const { crc16 } = PtSave._internal;
const D = window.PT_DATA;
const L = PtSave.LAYOUTS.dp;

const w16 = (b, o, v) => { b[o] = v & 0xFF; b[o + 1] = (v >>> 8) & 0xFF; };
const w32 = (b, o, v) => { w16(b, o, v & 0xFFFF); w16(b, o + 2, (v >>> 16) & 0xFFFF); };
const u16 = (b, o) => b[o] | (b[o + 1] << 8);
const seeded = s => () => { s = (Math.imul(s, 1103515245) + 12345) >>> 0; return s / 4294967296; };

// Footer wie Platin: Speicher-Zähler, Block-Zähler, Größe, Magic, Block-Nummer, CRC über den Block ohne 0x14 Byte
function footer(b, start, size, count, id) {
  const f = start + size - 0x14;
  w32(b, f, count); w32(b, f + 4, count); w32(b, f + 8, size); w32(b, f + 12, 0x20060623); b[f + 16] = id;
  w16(b, start + size - 2, crc16(b, start, start + size - 0x14));
}
function emptySave() {
  const b = new Uint8Array(0x80000);
  for (const [p, count] of [[0, 3], [0x40000, 4]]) {
    const T = p + L.trainer;
    'PAUL'.split('').forEach((c, i) => w16(b, T + i * 2, D.chars.indexOf(c)));
    w16(b, T + 8, 0xFFFF);
    w16(b, T + 0x10, 11111); w16(b, T + 0x12, 22222);
    b[T + 0x19] = 5;
    b[T + 0x1A] = 0b00010011;                // Kohle-, Wald-, Reliktorden
    const empty = PtSave.encryptPK4(new Uint8Array(136));
    for (let bx = 0; bx < 18; bx++) for (let sl = 0; sl < 30; sl++) b.set(empty, p + L.storageStart + PtSave.boxOffset(L, bx, sl));
    footer(b, p, L.generalSize, count, 0);
    footer(b, p + L.storageStart, L.storageSize, count, 1);
  }
  return b;
}
const blockOk = (b, start, size) => crc16(b, start, start + size - 0x14) === u16(b, start + size - 2);

test('Diamant/Perl wird erkannt und gelesen: Orden, Sinnoh-Dex von D/P (151)', () => {
  const b = emptySave();
  assert.equal(PtSave._internal.detect(b), 'dp');
  const r = PtSave.parse(b, D);
  assert.equal(r.ok, true);
  assert.equal(r.game, 'dp');
  assert.equal(r.trainer.name, 'PAUL');
  assert.equal(r.trainer.badges.length, 8);
  assert.equal(r.trainer.badgeCount, 3);
  assert.equal(r.dex.regionalTotal, 151);
  assert.equal(r.version, null, 'ohne eigene Pokémon unbekannt');
});

test('HubSave: D/P-Eintrag mit eigener Tasche, Orden in der Arena-Reihenfolge von D/P', () => {
  const b = emptySave();
  const g = HubSave.of(b);
  assert.equal(g.key, 'dp');
  assert.equal(g.hubGame, 'diamant-perl');
  assert.equal(g.Bag, PtBag.dp);
  assert.deepEqual(g.badges.map(x => x.bit), [0, 1, 2, 3, 4, 5, 6, 7]);
  assert.equal(g.maxBall, 16);
  assert.ok(g.catchLocs().includes(16) && !g.catchLocs().includes(112), 'ohne die Orte, die erst Platin hat');
  assert.equal(HubSave.parse(b).kind, 'dp');
});

test('Neues Pokémon wie in D/P: Fangort und Ball nur auf den alten Plätzen, Edition wie das eigene Team', () => {
  let b = emptySave();
  const d = PtEdit.createMon(b, { species: 387, level: 5, ball: 4, location: 16, rand: seeded(1) }, D);
  assert.equal(u16(d, 0x80), 16);
  assert.equal(u16(d, 0x46), 0);
  assert.equal(d[0x83], 4);
  assert.equal(d[0x86], 0);
  assert.equal(d[0x5F], 10, 'ohne eigenes Team: Diamant');
  // eigenes Perl-Pokémon ins Team → neue Pokémon bekommen Perl
  const pearl = PtEdit.createMon(b, { species: 393, level: 5, location: 16, rand: seeded(2) }, D);
  pearl[0x5F] = 11;
  b = PtEdit.addMon(b, { area: 'party', slot: 0 }, pearl, D).bytes;
  assert.equal(PtEdit.createMon(b, { species: 396, level: 3, rand: seeded(3) }, D)[0x5F], 11);
  assert.equal(PtSave.parse(b, D).version, 'p');
});

test('Box wie Platin (lückenlos), Prüfsummen mit 0x14-Footer, ältere Hälfte unberührt', () => {
  let b = emptySave();
  b = PtEdit.addMon(b, { area: 'box', box: 2, slot: 5 }, PtEdit.createMon(b, { species: 399, level: 4, rand: seeded(4) }, D), D).bytes;
  const S = 0x40000 + L.storageStart;
  assert.equal(u16(PtSave.decryptPK4(b, S + 4 + (2 * 30 + 5) * 136, 136).data, 0x08), 399);
  assert.equal(PtSave.parse(b, D).boxes[2].slots[5].species, 399);
  assert.ok(blockOk(b, 0x40000, L.generalSize) && blockOk(b, S, L.storageSize));
  assert.deepEqual(Array.from(b.subarray(0, 0x40000)), Array.from(emptySave().subarray(0, 0x40000)));
});

test('Tasche: 12 Byte vor Platin, ohne die Platin-Items', () => {
  const b = emptySave();
  assert.equal(PtBag.read(b), null);
  assert.equal(PtBag.hgss.read(b), null);
  const bag = PtBag.dp.read(b);
  bag[4].push({ id: 50, count: 5 });          // Sonderbonbon
  bag[1].push({ id: 112, count: 1 });         // Platinum-Orb gibt es in D/P nicht → aussortiert
  const out = PtBag.dp.write(b, bag);
  assert.deepEqual(PtBag.dp.read(out)[4], [{ id: 50, count: 5 }]);
  assert.deepEqual(PtBag.dp.read(out)[1], []);
  assert.equal(u16(out, 0x40000 + 0xB40), 50, 'Medizin-Tasche ab 0xB40');
  assert.equal(PtBag.dp.pocketOf(465), -1);
  assert.ok(blockOk(out, 0x40000, L.generalSize));
});
