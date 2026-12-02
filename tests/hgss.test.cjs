// HeartGold / SoulSilver: Spielstand lesen und ändern (pt-save/-edit/-bag.js mit LAYOUTS.hgss), Erkennung (hub-save.js).
// Der Spielstand wird hier künstlich gebaut – mit den Positionen aus PKHeX (SAV4HGSS.cs). Geprüft wurde der Leser
// außerdem an 9 echten HG/SS-Spielständen (nicht im Projekt). Ausführen: node --test "tests/*.test.*"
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
const H = PtSave.LAYOUTS.hgss;

const w16 = (b, o, v) => { b[o] = v & 0xFF; b[o + 1] = (v >>> 8) & 0xFF; };
const w32 = (b, o, v) => { w16(b, o, v & 0xFFFF); w16(b, o + 2, (v >>> 16) & 0xFFFF); };
const u16 = (b, o) => b[o] | (b[o + 1] << 8);
const u32 = (b, o) => (b[o] | (b[o + 1] << 8) | (b[o + 2] << 16) | (b[o + 3] << 24)) >>> 0;
const seeded = s => () => { s = (Math.imul(s, 1103515245) + 12345) >>> 0; return s / 4294967296; };

// Footer wie im Spiel: Speicher-Nummer, Größe, Magic, Block-Nummer, CRC über den Block ohne die 0x10 Byte
function footer(b, start, size, count, slot) {
  const f = start + size - 0x10;
  w32(b, f, count); w32(b, f + 4, size); w32(b, f + 8, 0x20060623); w16(b, f + 12, slot);
  w16(b, start + size - 2, crc16(b, start, start + size - 0x10));
}
// Leerer Spielstand: beide Hälften gültig, die zweite (0x40000) ist die neuere
function emptySave(version = 8) {
  const b = new Uint8Array(0x80000);
  for (const [p, count] of [[0, 1], [0x40000, 2]]) {
    const T = p + H.trainer;
    'GOLD'.split('').forEach((c, i) => w16(b, T + i * 2, D.chars.indexOf(c)));   // Zeichentabelle des Spiels
    w16(b, T + 8, 0xFFFF);
    w16(b, T + 0x10, 12345); w16(b, T + 0x12, 54321);
    b[T + 0x19] = 5;                         // deutsch
    b[T + 0x1A] = 0b00001111;                // Johto: Flügel-, Insekten-, Basis-, Phantomorden
    b[T + 0x1C] = version;                   // 7 HeartGold, 8 SoulSilver
    b[T + 0x1F] = 0b10000001;                // Kanto: Fels- und Erdorden
    const empty = PtSave.encryptPK4(new Uint8Array(136));
    for (let bx = 0; bx < 18; bx++) for (let sl = 0; sl < 30; sl++) b.set(empty, p + H.storageStart + PtSave.boxOffset(H, bx, sl));
    footer(b, p, H.generalSize, count, 0);
    footer(b, p + H.storageStart, H.storageSize, count, 1);
  }
  return b;
}
const add = (b, opts, to = { area: 'party', slot: 0 }) =>
  PtEdit.addMon(b, to, PtEdit.createMon(b, Object.assign({ rand: seeded(3), level: 10 }, opts), D), D).bytes;
const blockOk = (b, start, size) => crc16(b, start, start + size - 0x10) === u16(b, start + size - 2);

test('HG/SS wird erkannt und gelesen: Edition, 16 Orden, Johto-Pokédex', () => {
  const b = emptySave(8);
  assert.equal(PtSave._internal.detect(b), 'hgss');
  const r = PtSave.parse(b, D);
  assert.equal(r.ok, true);
  assert.equal(r.game, 'hgss');
  assert.equal(r.version, 'ss');
  assert.equal(r.trainer.name, 'GOLD');
  assert.equal(r.trainer.tid, 12345);
  assert.equal(r.trainer.badges.length, 16);
  assert.deepEqual(r.trainer.badges.map(Number).join(''), '1111000010000001');
  assert.equal(r.trainer.badgeCount, 6);
  assert.equal(r.dex.regionalTotal, 256, 'Johto-Pokédex von HG/SS');
  assert.equal(r.checksums.general && r.checksums.storage, true);
  assert.equal(PtSave.parse(emptySave(7), D).version, 'hg');
});

test('HubSave: HG/SS-Eintrag mit eigener Tasche, 16 Orden und Aprikoko-Bällen', () => {
  const b = emptySave();
  const g = HubSave.of(b);
  assert.equal(g.key, 'hgss');
  assert.equal(g.hubGame, 'heartgold-soulsilver');
  assert.equal(g.badges.length, 16);
  assert.equal(g.maxBall, 24);
  assert.equal(g.Bag, PtBag.hgss);
  assert.equal(HubSave.parse(b).kind, 'hgss');
  assert.ok(g.catchLocs().includes(126) && !g.catchLocs().includes(16), 'Johto/Kanto statt Sinnoh');
});

test('Neues Pokémon: Edition aus dem Spielstand, Aprikoko-Ball, Johto-Fangort für Diamant/Perl als Fernes Land', () => {
  const b = emptySave(7);
  const d = PtEdit.createMon(b, { species: 25, level: 5, ball: 17, location: 126, rand: seeded(1) }, D);
  assert.equal(d[0x5F], 7, 'HeartGold');
  assert.equal(d[0x86], 17, 'Turboball in HG/SS');
  assert.equal(d[0x83], 4, 'Diamant/Perl/Platin sehen einen Pokéball');
  assert.equal(u16(d, 0x46), 126, 'Neuborkia');
  assert.equal(u16(d, 0x80), 3002, 'Fernes Land');
  const n = PtEdit.createMon(b, { species: 25, level: 5, ball: 3, location: 126, rand: seeded(1) }, D);
  assert.equal(n[0x83], 3);
  assert.equal(n[0x86], 3);
});

test('Ins Team und in Box 2: richtige Stellen, Prüfsummen mit 0x10-Footer, Box als geändert markiert', () => {
  let b = add(emptySave(), { species: 152 });
  b = add(b, { species: 155 }, { area: 'box', box: 1, slot: 4 });
  const r = PtSave.parse(b, D);
  assert.deepEqual(r.party.map(m => m.species), [152]);
  assert.equal(r.boxes[1].slots[4].species, 155);
  assert.equal(r.party[0].version, 8);
  const S = 0x40000 + H.storageStart;
  assert.equal(PtSave.decryptPK4(b, S + 0x1000 + 4 * 136, 136).data[0x08], 155, 'Box 2 beginnt 0x1000 Byte nach Box 1');
  assert.equal(u32(b, S + H.boxFlags), 1 << 1, 'nur Box 2 geändert');
  assert.ok(blockOk(b, 0x40000, H.generalSize) && blockOk(b, S, H.storageSize), 'Prüfsummen stimmen');
  assert.equal(r.dex.caught.join(), '152,155');
  // die ältere Hälfte bleibt unberührt
  assert.deepEqual(Array.from(b.subarray(0, 0x40000)), Array.from(emptySave().subarray(0, 0x40000)));
});

test('Verschieben Box → Team und zurück: Laune beim Spaziergang wird beim Ablegen gelöscht', () => {
  let b = add(emptySave(), { species: 152 });
  b = add(b, { species: 158 }, { area: 'box', box: 0, slot: 0 });
  b = PtEdit.moveMon(b, { area: 'box', box: 0, slot: 0 }, { area: 'party', slot: 1 }, D).bytes;
  let r = PtSave.parse(b, D);
  assert.deepEqual(r.party.map(m => m.species), [152, 158]);
  assert.equal(r.boxes[0].slots[0], null);
  // Laune setzen und ablegen
  b = PtEdit.editMon(b, { area: 'party', slot: 1 }, d => { d[0x87] = 5; });
  b = PtEdit.moveMon(b, { area: 'party', slot: 1 }, { area: 'box', box: 3, slot: 0 }, D).bytes;
  r = PtSave.parse(b, D);
  assert.equal(r.boxes[3].slots[0].species, 158);
  const S = 0x40000 + H.storageStart;
  assert.equal(PtSave.decryptPK4(b, S + 3 * 0x1000, 136).data[0x87], 0);
  assert.equal(u32(b, S + H.boxFlags), (1 << 0) | (1 << 3));
});

test('Tasche: eigene Positionen, Aprikoko-Ball in der Ball-Tasche, Platin-Tasche lehnt HG/SS ab', () => {
  const b = emptySave();
  assert.equal(PtBag.read(b), null);
  const bag = PtBag.hgss.read(b);
  bag[6].push({ id: 492, count: 3 });          // Turboball
  bag[4].push({ id: 50, count: 10 });          // Sonderbonbon (Medizin-Tasche)
  bag[0].push({ id: 485, count: 1 });          // Aprikoko: liegt nicht im Beutel → wird aussortiert
  const out = PtBag.hgss.write(b, bag);
  const again = PtBag.hgss.read(out);
  assert.deepEqual(again[6], [{ id: 492, count: 3 }]);
  assert.deepEqual(again[4], [{ id: 50, count: 10 }]);
  assert.deepEqual(again[0], [], 'Aprikoko aussortiert');
  assert.equal(u16(out, 0x40000 + 0xD04), 492, 'Ball-Tasche ab 0xD04');
  assert.ok(blockOk(out, 0x40000, H.generalSize));
  assert.equal(PtBag.hgss.POCKETS[6].slots, 24);
  assert.equal(PtBag.hgss.POCKETS[2].slots, 101);
});

test('Wie im Spiel: General und Storage aus derselben Hälfte (gleiche Speicher-Nummer)', () => {
  const b = emptySave();
  // Neuere Hälfte: Storage mit anderer Speicher-Nummer (Abbruch beim Speichern) → das Spiel lädt die ältere
  footer(b, 0x40000 + H.storageStart, H.storageSize, 5, 1);
  const r = PtSave.parse(b, D);
  assert.equal(r.checksums.fallback, true);
  assert.equal(PtSave.generalBlock(b).offset, 0);
  assert.equal(PtSave.storageBlock(b).offset, H.storageStart);
});

test('Platin bleibt unverändert: Positionen und Footer', () => {
  const P = PtSave.LAYOUTS.pt;
  assert.deepEqual([P.generalSize, P.storageStart, P.storageSize, P.footer, P.trainer, P.party, P.dex], [0xCF2C, 0xCF2C, 0x121E4, 0x14, 0x68, 0xA0, 0x1328]);
  assert.equal(PtSave.boxOffset(P, 2, 3), 4 + (2 * 30 + 3) * 136);
  assert.deepEqual([PtSave.LAYOUT.party, PtSave.LAYOUT.trainer, PtSave.LAYOUT.dex], [0xA0, 0x68, 0x1328]);
});
