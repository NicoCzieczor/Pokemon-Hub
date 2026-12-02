// Boss-Planer, Gelb (Bosse/bosses-yellow.json aus pret/pokeyellow, Bosse/tools/build-bosses-rb.js): Story-Reihenfolge,
// Rivale je nach Evolis Entwicklung, Sonderattacken aus SpecialTrainerMoves, Jessie & James, Level-Caps passend zu
// Run-Dashboard und Duo.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const Y = JSON.parse(fs.readFileSync(path.join(ROOT, 'Bosse/bosses-yellow.json'), 'utf8'));
const RB = JSON.parse(fs.readFileSync(path.join(ROOT, 'Bosse/bosses-rb.json'), 'utf8'));
const byKey = k => Object.values(Y.trainers).find(t => t.k === k);
const team = k => byKey(k).p.map(p => [p[0], p[2], p[4]]);
const group = key => Y.story.find(g => g.key === key);
const cap = id => Math.max(...Y.trainers[id].p.map(p => p[2]));
// Attacken (Nummern wie im Spiel)
const M = { THUNDERBOLT: 85, MEGA_PUNCH: 5, MEGA_KICK: 25, GROWL: 45, BIND: 20, BIDE: 117, FLASH: 148, EARTHQUAKE: 89, KINESIS: 134,
  LEECH_SEED: 73, ICE_BEAM: 58, CONFUSE_RAY: 109, FIRE_SPIN: 83, QUICK_ATTACK: 98, FISSURE: 90, HORN_DRILL: 32 };

test('Quelle und Umfang: pokeyellow, 26 Story-Kämpfe, Gen 1', () => {
  assert.match(Y.source, /^pret\/pokeyellow@/);
  assert.strictEqual(Y.gen, 1);
  assert.strictEqual(Y.story.length, 26);
  assert.strictEqual(Y.personal.length, 152);
  assert.deepStrictEqual(Y.badgeLeaders, RB.badgeLeaders);
});

test('Story-Reihenfolge mit Jessie & James', () => {
  assert.deepStrictEqual(Y.story.map(g => g.key), [
    'RIVAL_OAKS_LAB', 'RIVAL_ROUTE_22', 'BROCK', 'JESSIE_JAMES_MT_MOON', 'RIVAL_CERULEAN', 'MISTY', 'RIVAL_SS_ANNE', 'LT_SURGE',
    'RIVAL_POKEMON_TOWER', 'ERIKA', 'JESSIE_JAMES_HIDEOUT', 'GIOVANNI_HIDEOUT', 'JESSIE_JAMES_TOWER', 'KOGA', 'RIVAL_SILPH',
    'JESSIE_JAMES_SILPH', 'GIOVANNI_SILPH', 'SABRINA', 'BLAINE', 'GIOVANNI', 'RIVAL_ROUTE_22_2', 'LORELEI', 'BRUNO', 'AGATHA', 'LANCE', 'CHAMPION']);
});

test('Rivale: bis zur M.S. Anne ein Team, danach je Entwicklung (Team-Nummer = Start + wRivalStarter)', () => {
  for (const k of ['RIVAL_OAKS_LAB', 'RIVAL_ROUTE_22', 'RIVAL_CERULEAN', 'RIVAL_SS_ANNE']) {
    assert.deepStrictEqual(Object.keys(group(k).ids), ['all'], k);
    assert.ok(!Y.trainers[group(k).ids.all].r, `${k}: kein Hinweis auf Evolis Entwicklung`);
  }
  const want = { RIVAL_POKEMON_TOWER: ['RIVAL2', 1], RIVAL_SILPH: ['RIVAL2', 4], RIVAL_ROUTE_22_2: ['RIVAL2', 7], CHAMPION: ['RIVAL3', 0] };
  for (const [k, [cls, first]] of Object.entries(want)) {
    const ids = group(k).ids;
    assert.deepStrictEqual(Object.keys(ids), ['jolteon', 'flareon', 'vaporeon'], k);
    Object.values(ids).forEach((id, i) => {
      assert.strictEqual(Y.trainers[id].k, `${cls}_${first + i + 1}`, k);
      assert.strictEqual(Y.trainers[id].r, 1);
    });
  }
  // Ab Silph steht die Entwicklung als Letztes im Team
  const last = k => Object.values(group(k).ids).map(id => Y.trainers[id].p.at(-1)[0]);
  assert.deepStrictEqual(last('RIVAL_POKEMON_TOWER'), [133, 133, 133], 'im Turm noch Evoli');
  for (const k of ['RIVAL_SILPH', 'RIVAL_ROUTE_22_2', 'CHAMPION']) assert.deepStrictEqual(last(k), [135, 136, 134], k);
});

test('Sonderattacken aus SpecialTrainerMoves: Feld wird überschrieben', () => {
  assert.deepStrictEqual(team('LT_SURGE_1'), [[26, 28, [M.THUNDERBOLT, M.MEGA_PUNCH, M.MEGA_KICK, M.GROWL]]]);
  const onix = team('BROCK_1')[1];
  assert.strictEqual(onix[0], 95);
  assert.strictEqual(onix[2][2], M.BIND);
  assert.strictEqual(onix[2][3], M.BIDE);
  assert.deepStrictEqual(team('SABRINA_1')[0][2], [M.FLASH], 'Abra: Teleport wird zu Blitz');
  assert.ok(team('YOUNGSTER_14')[0][2].includes(M.FISSURE), 'auch normale Trainer (Knirps mit Geofissur)');
  const champ = Y.trainers[group('CHAMPION').ids.jolteon].p.map(p => p[4]);
  assert.strictEqual(champ[0][2], M.EARTHQUAKE);
  assert.strictEqual(champ[1][3], M.KINESIS);
  assert.strictEqual(champ[2][3], M.LEECH_SEED);
  assert.strictEqual(champ[3][0], M.ICE_BEAM);
  assert.deepStrictEqual([champ[4][0], champ[4][3]], [M.CONFUSE_RAY, M.FIRE_SPIN]);
  assert.strictEqual(champ[5][2], M.QUICK_ATTACK);
  const gio = team('GIOVANNI_3');
  assert.ok(gio[0][2].includes(M.FISSURE) && gio[4][2].includes(M.HORN_DRILL));
});

test('Jessie & James: vier Kämpfe, eigenes Bild, Orte', () => {
  const jj = ['JESSIE_JAMES_MT_MOON', 'JESSIE_JAMES_HIDEOUT', 'JESSIE_JAMES_TOWER', 'JESSIE_JAMES_SILPH'].map(k => Y.trainers[group(k).ids.all]);
  assert.deepStrictEqual(jj.map(t => t.k), ['ROCKET_42', 'ROCKET_43', 'ROCKET_44', 'ROCKET_45']);
  assert.ok(jj.every(t => t.c === 'JESSIE_JAMES' && t.nd === 'Jessie & James'));
  assert.deepStrictEqual(jj.map(t => t.a), ['Mondberg B2F', 'Rocket-Versteck B4F', 'Pokémon-Turm 7F', 'Silph Co. 11F']);
  assert.deepStrictEqual(jj.map(t => cap(Object.keys(Y.trainers).find(id => Y.trainers[id] === t))), [14, 25, 27, 31]);
  for (const c of new Set(Object.values(Y.trainers).map(t => t.c))) {
    assert.ok(fs.existsSync(path.join(ROOT, 'Bosse/sprites/yellow', c.toLowerCase() + '.png')), 'Sprite fehlt: ' + c);
  }
});

test('Jedes Gegner-Pokémon: Art 1–151, Level 1–100, 1–4 Attacken ohne Lücke', () => {
  for (const t of Object.values(Y.trainers)) {
    assert.ok(t.p.length >= 1 && t.p.length <= 6, t.k);
    for (const p of t.p) {
      assert.ok(p[0] >= 1 && p[0] <= 151 && p[2] >= 1 && p[2] <= 100, t.k);
      assert.ok(p[4].length >= 1 && p[4].length <= 4 && p[4].every(m => m > 0 && m < Y.moveInfo.length), t.k + ' ' + p[4]);
    }
  }
});

test('Level-Caps der Arenaleiter, Top Vier und des Champs passen zu Run-Dashboard und Duo', () => {
  const keys = ['BROCK', 'MISTY', 'LT_SURGE', 'ERIKA', 'KOGA', 'SABRINA', 'BLAINE', 'GIOVANNI', 'LORELEI', 'BRUNO', 'AGATHA', 'LANCE', 'CHAMPION'];
  const real = keys.map(k => { const g = group(k); return cap(g.ids.all ?? g.ids.jolteon); });
  assert.deepStrictEqual(real, [12, 21, 28, 32, 50, 50, 54, 55, 56, 58, 60, 62, 65]);
  const block = (file, re) => re.exec(fs.readFileSync(path.join(ROOT, file), 'utf8'))[1];
  const caps = text => [...text.matchAll(/cap: (\d+)/g)].map(m => +m[1]);
  assert.deepStrictEqual(caps(block('RunDashboard/app.js', /'gelb': \{ label: 'Gelb', entries: \[([\s\S]*?)\]\},/)), real, 'Run-Dashboard');
  const duo = block('Duo/level-caps.js', /'gelb': \{ label: 'Gelb', labelEn: 'Yellow', entries: \[([\s\S]*?)\r?\n {2}\]\},/);
  assert.deepStrictEqual(caps(duo), real, 'Duo');
  // Duo zeigt die Teams: dieselben Arten und Level wie im Spiel
  const duoTeams = [...duo.matchAll(/team: \[([^\]]*)\]/g)].map(m => [...m[1].matchAll(/\{id:(\d+),level:(\d+)\}/g)].map(x => [+x[1], +x[2]]));
  keys.forEach((k, i) => {
    const g = group(k);
    assert.deepStrictEqual(duoTeams[i], Y.trainers[g.ids.all ?? g.ids.jolteon].p.map(p => [p[0], p[2]]), 'Duo-Team ' + k);
  });
});
