// Spiel teilen im Randomizer: Teilen-Code und Spoiler-Log (Randomizer/share.js), BPS-Patches (Randomizer/bps.js).
// Geprüft wurde bps.js außerdem an echten Würfen (Platin, SoulSilver: Patch 0,2–0,7 MB, Ziel Byte für Byte gleich) und
// gegen einen unabhängig nach der BPS-Beschreibung geschriebenen Leser. Ausführen: node --test "tests/*.test.*"
const test = require('node:test');
const assert = require('node:assert/strict');
global.window = global.window || {};
global.self = global.window;
global.atob = global.atob || (s => Buffer.from(s, 'base64').toString('binary'));
global.btoa = global.btoa || (s => Buffer.from(s, 'binary').toString('base64'));
require('../Randomizer/rnqs.js');
require('../Randomizer/options.js');
const Share = require('../Randomizer/share.js');
const Bps = require('../Randomizer/bps.js');
const R = window.Rnqs, O = window.RandoOptions;

const SS = { game: 'hgss', english: false, code: 'IPGD', romName: 'Pokemon SoulSilver (G)' };
function settings(ctx) {
  const d = O.blank(ctx), F = {};
  O.FIELDS.forEach(x => { F[x.k] = x.f; });
  R.set(d, F.wildPokemonMod, 'RANDOM'); O.normalize(d, ctx);
  R.set(d, F.useTimeBasedEncounters, true); O.normalize(d, ctx);
  return R.build(d);
}
const seeded = s => () => { s = (Math.imul(s, 1103515245) + 12345) >>> 0; return s >>> 24; };

test('Teilen-Code: enthält Spiel, Sprache, Seed und die Einstellungen – übersteht Zeilenumbrüche aus dem Chat', () => {
  const rnqs = settings(SS);
  const code = Share.code({ game: 'ss', region: 'D', seed: '488176739014' }, rnqs);
  assert.match(code, /^PH1:ss-D:488176739014:322[A-Za-z0-9+/]+=*$/);
  assert.ok(code.length < 160, 'kurz genug für den Chat: ' + code.length);
  const back = Share.parse(' ' + code.slice(0, 40) + '\n  ' + code.slice(40) + ' ');
  assert.deepEqual([back.game, back.region, back.seed], ['ss', 'D', '488176739014']);
  assert.deepEqual([...back.rnqs], [...rnqs], 'genau dieselbe .rnqs-Datei');
  assert.equal(Share.gameOf(back.rnqs), 'ss');
  // negative Seeds (Java long) gehen auch
  assert.equal(Share.parse(Share.code({ game: 'pt', region: '', seed: '-42' }, rnqs)).seed, '-42');
});

test('Teilen-Code: Kaputtes und andere Randomizer-Versionen werden erkannt', () => {
  const code = Share.code({ game: 'pt', region: 'D', seed: '1' }, settings(SS));
  assert.throws(() => Share.parse('hallo'), /format/);
  assert.throws(() => Share.parse(code.replace('PH1:pt', 'PH1:xx')), /format/);
  assert.throws(() => Share.parse(code.slice(0, -6)), /format/, 'abgeschnitten → Prüfsumme falsch');
  assert.throws(() => Share.parse(code.replace(':322', ':321')), /version/);
});

test('Spoiler-Log: Seed und „Settings String“ werden gelesen, das Spiel steht im ROM-Namen', () => {
  const rnqs = settings(SS);
  const log = '﻿Randomizer Version: 4.6.1\r\nRandom Seed: 5555123\r\nSettings String: ' + Share.settingsString(rnqs) + '\r\n\r\n--Pokemon Base Stats & Types--\r\n';
  const x = Share.fromLog(log);
  assert.deepEqual([x.game, x.seed], ['ss', '5555123']);
  assert.deepEqual([...x.rnqs], [...rnqs]);
  assert.throws(() => Share.fromLog('Randomizer Version: 4.5.0\nRandom Seed: 1\n'), e => e.message === 'logVersion' && e.version === '4.5.0');
  assert.throws(() => Share.fromLog('Ein ganz anderer Text'), /format/);
});

test('BPS: Patch gegen die Quelle ergibt Byte für Byte das Ziel und ist klein, wenn nur Teile neu sind', () => {
  const rnd = seeded(7), src = new Uint8Array(400000);
  for (let i = 0; i < src.length; i++) src[i] = rnd();
  // Ziel: Stücke verschoben, ein Stück neu, ein paar Bytes geändert, Ende abgeschnitten – wie bei einer gewürfelten ROM
  const parts = [src.subarray(0, 50000), src.subarray(120000, 200000), Uint8Array.from({ length: 3000 }, () => rnd()),
    src.subarray(50000, 120000), src.subarray(200000, 380000)];
  const tgt = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let o = 0;
  parts.forEach(p => { tgt.set(p, o); o += p.length; });
  tgt[10] ^= 0xFF; tgt[260000] ^= 0x55;
  const patch = Bps.create(src, tgt, '{"file":"Platin-Random.nds"}');
  assert.ok(patch.length < 8000, 'nur die neuen Daten: ' + patch.length + ' Byte');
  const r = Bps.apply(src, patch);
  assert.deepEqual(Buffer.compare(Buffer.from(r.target), Buffer.from(tgt)), 0);
  assert.equal(r.meta, '{"file":"Platin-Random.nds"}');
  const inf = Bps.info(patch);
  assert.deepEqual([inf.sourceSize, inf.targetSize, inf.sourceCrc, inf.targetCrc], [src.length, tgt.length, Bps.crc32(src), Bps.crc32(tgt)]);
});

test('BPS: falsche Original-ROM und kaputte Patches werden abgelehnt', () => {
  const src = Uint8Array.from({ length: 5000 }, (_, i) => (i * 7) & 0xFF), tgt = src.slice();
  tgt[100] = 1; tgt[4000] = 2;
  const patch = Bps.create(src, tgt, '');
  const other = src.slice(); other[3] ^= 1;
  assert.throws(() => Bps.apply(other, patch), /source/);
  assert.throws(() => Bps.apply(src.subarray(0, 4000), patch), /source/);
  const broken = patch.slice(); broken[10] ^= 0xFF;
  assert.throws(() => Bps.apply(src, broken), /format/);
  assert.throws(() => Bps.apply(src, new Uint8Array([1, 2, 3])), /format/);
});

test('BPS: von Hand gebauter Patch mit TargetCopy wird gelesen (andere Programme erzeugen den Befehl)', () => {
  const enc = s => Array.from(s, c => c.charCodeAt(0));
  const src = new Uint8Array(enc('ABCDEFGH')), want = enc('ABCDABCDXY');
  // SourceRead 4 · TargetCopy 4 ab Ziel-Stelle 0 · TargetRead „XY“
  const body = [...enc('BPS1'), 0x88, 0x8A, 0x80, 0x8C, 0x8F, 0x80, 0x85, ...enc('XY')];
  const u32 = v => [v & 0xFF, (v >>> 8) & 0xFF, (v >>> 16) & 0xFF, v >>> 24];
  const withCrc = body.concat(u32(Bps.crc32(src)), u32(Bps.crc32(new Uint8Array(want))));
  const patch = new Uint8Array(withCrc.concat(u32(Bps.crc32(new Uint8Array(withCrc)))));
  assert.deepEqual([...Bps.apply(src, patch).target], want);
});
