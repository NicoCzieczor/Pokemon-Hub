// Run-Dashboard, Chronik (RunDashboard/chronicle.js): Ereignisse und Zusammenfassung werden aus dem Run abgeleitet –
// Reihenfolge, „Erster Fang / Erster Verlust“, Einträge ohne Zeitpunkt (ältere Runs), Zahlen fürs Bild.
const test = require('node:test');
const assert = require('node:assert');
const Chron = require('../RunDashboard/chronicle.js');

const ENTRIES = [{ name: 'A', cap: 14 }, { name: 'B', cap: 16 }, { name: 'C', cap: 21 }];
const H = { entries: ENTRIES, cpName: i => 'Leiter ' + ENTRIES[i].name, monName: p => (p && p.displayName) || String(p || ''), place: p => p || '' };
const T = (day, hour) => new Date(2026, 10, day, hour).getTime();
const mon = (id, name) => ({ id, displayName: name, sprite: 'sprite/' + id + '.png' });
// Gespeichert wird wie im Dashboard: neueste Begegnung zuerst
function run(over) {
  return Object.assign({
    game: 'x', checkpoint: 2, startedAt: T(13, 18), cpAt: [T(14, 19), T(15, 19)], moments: [{ at: T(14, 21), text: 'knapp' }], ended: null, graveyard: [],
    encounters: [
      { place: 'Route 3', pokemon: mon(3, 'Drei'), status: 'failed', createdAt: T(15, 20), cp: 2 },
      { place: 'Route 2', pokemon: mon(2, 'Zwei'), status: 'dead', createdAt: T(13, 20), cp: 0, diedAt: T(14, 20), deathCp: 1, death: 'Volltreffer' },
      { place: 'Starter', pokemon: mon(1, 'Eins'), method: 'starter', status: 'caught', createdAt: T(13, 19), cp: 0 },
    ],
  }, over || {});
}
const types = list => list.map(e => e.type);

test('Ereignisse stehen in zeitlicher Reihenfolge, der Tod nach dem Fang', () => {
  const ev = Chron.build(run(), H);
  assert.deepStrictEqual(types(ev.dated), ['start', 'catch', 'catch', 'boss', 'death', 'moment', 'boss', 'miss']);
  assert.deepStrictEqual(ev.undated, []);
  const death = ev.dated.find(e => e.type === 'death');
  assert.strictEqual(death.mon.name, 'Zwei');
  assert.strictEqual(death.cause, 'Volltreffer');
  assert.strictEqual(death.before, 'Leiter B', 'gestorben, als Kampf 2 als Nächstes anstand');
});

test('Erster Fang und erster Verlust sind markiert', () => {
  const ev = Chron.build(run(), H);
  assert.deepStrictEqual(ev.dated.filter(e => e.first).map(e => e.type + ':' + e.mon.name), ['catch:Eins', 'death:Zwei']);
});

test('Später gefangen: es zählt der Zeitpunkt des Fangs, nicht der des Eintrags', () => {
  const r = run();
  r.encounters[0] = { place: 'Route 3', pokemon: mon(3, 'Drei'), status: 'caught', createdAt: T(13, 19) - 1000, caughtAt: T(16, 10) };
  const ev = Chron.build(r, H);
  assert.strictEqual(ev.dated[ev.dated.length - 1].mon.name, 'Drei');
  assert.strictEqual(ev.dated.find(e => e.first && e.type === 'catch').mon.name, 'Eins');
});

test('Ältere Runs: Kämpfe und Tode ohne Zeitpunkt stehen getrennt, nichts wird erfunden', () => {
  const r = run({ startedAt: null, cpAt: [], moments: [] });
  r.encounters.forEach(e => { delete e.diedAt; delete e.deathCp; delete e.cp; });
  r.graveyard = ['Alt'];
  const ev = Chron.build(r, H);
  assert.deepStrictEqual(types(ev.dated), ['catch', 'catch', 'miss']);
  assert.deepStrictEqual(types(ev.undated), ['boss', 'boss', 'death', 'death']);
  assert.ok(!ev.dated.concat(ev.undated).some(e => e.type === 'death' && e.first), 'kein „Erster Verlust“, wenn Tode ohne Datum davorliegen können');
  const sum = Chron.summary(r, H, T(17, 12));
  assert.strictEqual(sum.from, T(13, 19), 'Beginn = frühester bekannter Zeitpunkt');
  assert.strictEqual(sum.fallen.length, 2);
});

test('Zusammenfassung fürs Bild: Zahlen, Überlebende, Verluste je Kampf, Dauer', () => {
  const sum = Chron.summary(run(), H, T(17, 12));
  assert.strictEqual(sum.caught, 2);
  assert.strictEqual(sum.missed, 1);
  assert.deepStrictEqual(sum.alive.map(a => a.mon.name), ['Eins']);
  assert.deepStrictEqual(sum.fallen.map(f => f.mon.name), ['Zwei']);
  assert.strictEqual(sum.done, 2);
  assert.strictEqual(sum.total, 3);
  assert.deepStrictEqual(sum.bosses.map(b => [b.done, b.deaths]), [[true, 0], [true, 1], [false, 0]]);
  assert.strictEqual(sum.days, 5, '13. bis 17. = 5 Tage');
  assert.strictEqual(sum.result, null);
});

test('Beendeter Run: Ergebnis und Dauer bis zum Ende', () => {
  const sum = Chron.summary(run({ checkpoint: 3, cpAt: [T(14, 19), T(15, 19), T(16, 19)], ended: { result: 'win', at: T(16, 19) } }), H, T(30, 12));
  assert.strictEqual(sum.result, 'win');
  assert.strictEqual(sum.days, 4);
  assert.strictEqual(sum.events.dated[sum.events.dated.length - 1].type, 'end');
  assert.ok(sum.events.dated.find(e => e.type === 'boss' && e.last), 'letzter Kampf ist als solcher markiert');
});

test('Leerer Run: keine Ereignisse, keine Dauer', () => {
  const sum = Chron.summary({ game: 'x', checkpoint: 0, encounters: [], graveyard: [] }, H, 0);
  assert.deepStrictEqual(sum.events, { dated: [], undated: [] });
  assert.strictEqual(sum.days, null);
});
