// Run-Dashboard, Statistik über alle Runs (RunDashboard/stats.js): Schnitt der geschafften Kämpfe, wo am meisten
// stirbt (auch Endstation verlorener Runs), wer am längsten dabei war, ältere Einträge ohne Kampf.
const test = require('node:test');
const assert = require('node:assert');
const Stats = require('../RunDashboard/stats.js');

const GAMES = {
  a: [{ name: 'A1' }, { name: 'A2' }, { name: 'A3' }, { name: 'A4' }],
  b: [{ name: 'B1' }, { name: 'B2' }],
};
const H = { entries: g => GAMES[g] || [], cpName: (g, i) => GAMES[g][i].name, monName: p => (p && p.displayName) || String(p || '') };
const T = (day, hour) => new Date(2026, 10, day, hour || 12).getTime();
const mon = (id, name) => ({ id, displayName: name, sprite: 's/' + id + '.png' });
const NOW = T(20);

// Verloren vor A3: zwei Tote auf dem Weg zu A2, einer vor A3
const lost = {
  runName: 'Erster', game: 'a', checkpoint: 2, startedAt: T(1), ended: { result: 'lost', at: T(5) }, graveyard: [],
  encounters: [
    { pokemon: mon(4, 'Vier'), status: 'dead', cp: 1, createdAt: T(3), diedAt: T(4), deathCp: 2, death: 'Volltreffer' },
    { pokemon: mon(3, 'Drei'), status: 'dead', cp: 0, createdAt: T(2), diedAt: T(2, 18), deathCp: 1, death: 'volltreffer' },
    { pokemon: mon(2, 'Zwei'), status: 'failed', createdAt: T(1, 14) },
    { pokemon: mon(1, 'Eins'), status: 'dead', cp: 0, createdAt: T(1, 13), diedAt: T(3), deathCp: 1, death: 'Rivale' },
  ],
};
// Gewonnen: der Starter war von Anfang bis Ende dabei
const won = {
  runName: 'Zweiter', game: 'a', checkpoint: 4, startedAt: T(6), ended: { result: 'win', at: T(10) }, graveyard: [],
  encounters: [
    { pokemon: mon(6, 'Sechs'), status: 'caught', cp: 2, createdAt: T(8) },
    { pokemon: mon(5, 'Fünf'), status: 'caught', cp: 0, createdAt: T(6) },
  ],
};
// Läuft noch, anderes Spiel
const running = {
  runName: '', game: 'b', checkpoint: 1, startedAt: T(15), ended: null, graveyard: [],
  encounters: [{ pokemon: mon(7, 'Sieben'), status: 'caught', cp: 0, createdAt: T(15) }],
};

test('Runs zählen: gewonnen, verloren, läuft – und der Schnitt kommt aus den beendeten', () => {
  const s = Stats.compute([lost, won, running], H, NOW);
  assert.deepStrictEqual(s.count, { all: 3, won: 1, lost: 1, running: 1 });
  assert.strictEqual(s.progress.basis, 'ended');
  assert.strictEqual(s.progress.n, 2);
  assert.strictEqual(s.progress.avg, (2 / 4 + 4 / 4) / 2, 'Ø 75 % der Kämpfe');
  assert.strictEqual(s.progress.sameTotal, 4);
  assert.strictEqual(s.progress.avgDone, 3);
  assert.strictEqual(s.best.name, 'Zweiter');
  assert.strictEqual(s.games, 2);
});

test('Ohne beendeten Run zählt der Schnitt alle Runs', () => {
  const s = Stats.compute([running, Object.assign({}, won, { ended: null, checkpoint: 1 })], H, NOW);
  assert.strictEqual(s.progress.basis, 'all');
  assert.strictEqual(s.progress.avg, (1 / 2 + 1 / 4) / 2);
  assert.strictEqual(s.progress.sameTotal, null, 'verschieden lange Spiele: keine „x von y“-Angabe');
});

test('Wo am meisten stirbt: Tode je anstehendem Kampf, dazu die Endstation verlorener Runs', () => {
  const s = Stats.compute([lost, won, running], H, NOW);
  assert.deepStrictEqual(s.bosses.map(b => [b.name, b.deaths, b.ends]), [['A2', 2, 0], ['A3', 1, 1]]);
  assert.strictEqual(s.unassigned, 0);
  assert.strictEqual(s.runs[0].endBoss, 'A3');
});

test('Todesursachen werden ohne Groß-/Kleinschreibung zusammengefasst', () => {
  const s = Stats.compute([lost], H, NOW);
  assert.deepStrictEqual(s.causes.map(c => [c.text.toLowerCase(), c.n]), [['volltreffer', 2], ['rivale', 1]]);
});

test('Am längsten dabei: überstandene Kämpfe, bei Gleichstand die Tage', () => {
  const s = Stats.compute([lost, won, running], H, NOW);
  const top = s.survivors.map(m => [m.mon.name, m.fights, m.days, m.alive]);
  assert.deepStrictEqual(top[0], ['Fünf', 4, 5, true], 'Starter des gewonnenen Runs: alle 4 Kämpfe, 6.–10. = 5 Tage');
  assert.deepStrictEqual(top[1], ['Sechs', 2, 3, true]);
  assert.deepStrictEqual(top.find(m => m[0] === 'Vier'), ['Vier', 1, 2, false]);
  assert.deepStrictEqual(top.find(m => m[0] === 'Sieben'), ['Sieben', 1, 6, true], 'läuft noch: bis heute (15.–20.)');
  assert.ok(!top.some(m => m[0] === 'Zwei'), 'Verpasste zählen nicht');
});

test('Zahlen: gefangen, gefallen, am Leben, verpasst', () => {
  const s = Stats.compute([lost, won, running], H, NOW);
  assert.deepStrictEqual(s.totals, { caught: 6, alive: 3, fallen: 3, deadCaught: 3, missed: 1 });
  assert.deepStrictEqual(s.runs.map(r => [r.caught, r.alive, r.fallen, r.missed]), [[3, 0, 3, 1], [2, 2, 0, 0], [1, 1, 0, 0]]);
});

test('Ältere Runs: Tode ohne Kampf zählen getrennt, Pokémon ohne Kampf nur mit Tagen, nichts stürzt ab', () => {
  const old = {
    game: 'a', checkpoint: 3, graveyard: ['Alt', mon(9, 'Neun')],
    encounters: [
      { pokemon: 'Ohne Objekt', status: 'dead', createdAt: T(2) },
      { pokemon: mon(8, 'Acht'), status: 'caught', createdAt: T(18) },
      null,
    ],
  };
  const s = Stats.compute([old, null, { game: 'unbekannt' }], H, NOW);
  assert.strictEqual(s.unassigned, 3, 'zwei im Graveyard, ein gestorbener Encounter');
  assert.deepStrictEqual(s.bosses, []);
  assert.deepStrictEqual(s.survivors.map(m => [m.mon.name, m.fights, m.days]), [['Acht', null, 3]]);
  assert.strictEqual(s.runs[0].from, T(2), 'Beginn = frühester Eintrag, wenn startedAt fehlt');
  assert.strictEqual(s.count.all, 2, 'kaputter Eintrag zählt nicht');
});

test('Tod nach dem letzten Kampf wird keinem Kampf angelastet', () => {
  const r = Object.assign({}, won, { encounters: [{ pokemon: mon(5, 'Fünf'), status: 'dead', cp: 0, createdAt: T(6), diedAt: T(11), deathCp: 4 }] });
  const s = Stats.compute([r], H, NOW);
  assert.deepStrictEqual(s.bosses, []);
  assert.strictEqual(s.unassigned, 0);
  assert.strictEqual(s.survivors[0].fights, 4);
});
