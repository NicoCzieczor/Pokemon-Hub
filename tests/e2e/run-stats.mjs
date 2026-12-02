// Run-Dashboard, Statistik über alle Runs: Fenster mit Zahlen, „Wo am meisten stirbt“, „Am längsten dabei“,
// Laufend + Archiv (Klick öffnet den Run), Abzeichen beendeter Runs an der Run-Leiste, Handy-Breite, Englisch.
import { startServer, launch, openPage, waitFor, sleep, check, failed } from './harness.mjs';

const port = 8794;
const server = await startServer(port);
const { browser } = await launch();
const SPR = id => `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/${id}.png`;
const mon = (id, de, en) => ({ id, name: en.toLowerCase(), displayName: de, germanName: de, englishName: en, sprite: SPR(id) });
const T = (d, h, m = 0) => new Date(2026, 10, d, h, m).getTime();
const times = (n, d) => Array.from({ length: n }, (_, i) => T(d, 10 + i));
const base = { randomizer: false, eeveeException: false, graveyard: [], notes: '', moments: [], game: 'platin' };

// Platin: 0 Veit, 1 Silvana, 2 Lamina, 3 Hilda, 4 Marinus, 5 Adam, … 11 Lucian, 12 Cynthia
const lost = Object.assign({}, base, {
  runName: 'Nuzlocke 1', checkpoint: 2, startedAt: T(1, 18), cpAt: times(2, 2), ended: { result: 'lost', at: T(4, 22) },
  encounters: [
    { place: 'Route 205', pokemon: mon(77, 'Ponita', 'Ponyta'), method: 'grass', status: 'caught', cp: 2, createdAt: T(4, 19) },
    { place: 'Route 204', pokemon: mon(406, 'Knospi', 'Budew'), method: 'grass', status: 'dead', cp: 1, createdAt: T(3, 10), diedAt: T(4, 21), deathCp: 2, death: 'Lamina' },
    { place: 'Route 203', pokemon: mon(403, 'Sheinux', 'Shinx'), method: 'grass', status: 'dead', cp: 1, createdAt: T(2, 21), diedAt: T(4, 22), deathCp: 2, death: 'Lamina' },
    { place: 'Route 202', pokemon: mon(396, 'Staralili', 'Starly'), method: 'grass', status: 'dead', cp: 0, createdAt: T(1, 19), diedAt: T(2, 9), deathCp: 0, death: 'Volltreffer' },
    { place: 'Route 201', pokemon: mon(399, 'Bidiza', 'Bidoof'), method: 'grass', status: 'failed', createdAt: T(1, 18, 30) },
    { place: 'Starter', pokemon: mon(390, 'Panflam', 'Chimchar'), method: 'starter', status: 'dead', cp: 0, createdAt: T(1, 18), diedAt: T(4, 22), deathCp: 2, death: 'Lamina' },
  ],
});
const won = Object.assign({}, base, {
  runName: 'Nuzlocke 2', checkpoint: 13, startedAt: T(5, 17), cpAt: times(13, 6), ended: { result: 'win', at: T(12, 23) },
  encounters: [
    { place: 'Route 210', pokemon: mon(443, 'Kaumalat', 'Gible'), method: 'cave', status: 'caught', cp: 6, createdAt: T(9, 20) },
    { place: 'Route 208', pokemon: mon(281, 'Kirlia', 'Kirlia'), method: 'grass', status: 'caught', cp: 3, createdAt: T(7, 19) },
    { place: 'Route 207', pokemon: mon(66, 'Machollo', 'Machop'), method: 'grass', status: 'dead', cp: 2, createdAt: T(7, 10), diedAt: T(12, 21), deathCp: 11, death: 'Lucian' },
    { place: 'Route 205', pokemon: mon(418, 'Bamelin', 'Buizel'), method: 'grass', status: 'failed', createdAt: T(6, 20) },
    { place: 'Route 203', pokemon: mon(397, 'Staravia', 'Staravia'), method: 'grass', status: 'dead', cp: 1, createdAt: T(6, 12), diedAt: T(8, 22), deathCp: 4, death: 'Volltreffer' },
    { place: 'Starter', pokemon: mon(387, 'Chelast', 'Turtwig'), method: 'starter', status: 'caught', cp: 0, createdAt: T(5, 17) },
  ],
});
const running = Object.assign({}, base, {
  runName: 'Randomizer', checkpoint: 6, startedAt: T(14, 18), cpAt: times(6, 15), ended: null,
  encounters: [
    { place: 'Route 209', pokemon: mon(54, 'Enton', 'Psyduck'), method: 'surf', status: 'caught', cp: 4, createdAt: T(16, 20) },
    { place: 'Route 206', pokemon: mon(74, 'Kleinstein', 'Geodude'), method: 'cave', status: 'dead', cp: 1, createdAt: T(15, 9), diedAt: T(16, 22), deathCp: 5, death: 'Adam' },
    { place: 'Route 203', pokemon: mon(63, 'Abra', 'Abra'), method: 'grass', status: 'caught', cp: 1, createdAt: T(15, 8) },
    { place: 'Route 202', pokemon: mon(396, 'Staralili', 'Starly'), method: 'grass', status: 'dead', cp: 0, createdAt: T(14, 19), diedAt: T(15, 7), deathCp: 1, death: 'volltreffer' },
    { place: 'Starter', pokemon: mon(393, 'Plinfa', 'Piplup'), method: 'starter', status: 'caught', cp: 0, createdAt: T(14, 18) },
  ],
});
const storage = { 'hub-lang': 'de', 'pokemon-run-dashboard-runs': { active: 2, runs: [lost, won, running] } };
const stored = page => page.evaluate(() => JSON.parse(localStorage.getItem('pokemon-run-dashboard-runs')));
const texts = (page, sel) => page.$$eval(sel, l => l.map(x => x.textContent.replace(/\s+/g, ' ').trim()));
const url = `http://localhost:${port}/RunDashboard/index.html`;

try {
  const { page, errors } = await openPage(browser, url, { storage });
  await page.setViewport({ width: 1400, height: 950 });

  check('Run-Leiste: Abzeichen für den gewonnenen und den verlorenen Run',
    (await page.$$eval('.run-tab-end.is-win', l => l.length)) === 1 && (await page.$$eval('.run-tab-end.is-lost', l => l.length)) === 1 &&
    (await page.$eval('[data-run-idx="2"]', b => !b.querySelector('.run-tab-end'))));

  await page.click('#run-stats-btn');
  await waitFor(page, () => !document.querySelector('.rstat').hidden);
  const tiles = await texts(page, '.rstat-tile');
  check('Zahlen: 3 Runs (1 gewonnen, 1 verloren, 1 läuft)', tiles[0].startsWith('3') && tiles[0].includes('1 gewonnen · 1 verloren · 1 läuft'), tiles[0]);
  check('Zahlen: Ø 58 % der Kämpfe aus den 2 beendeten Runs', tiles[1].startsWith('58 %') && tiles[1].includes('Ø 7,5 von 13 Kämpfen') && tiles[1].includes('aus 2 beendeten Runs'), tiles[1]);
  check('Zahlen: 15 gefangen, 2 verpasst; 8 gefallen = 53 %', tiles[2].startsWith('15') && tiles[2].includes('2 verpasst') && tiles[3].startsWith('8') && tiles[3].includes('53 %'), tiles[2] + ' | ' + tiles[3]);
  check('Weitester Run: der gewonnene', (await page.$eval('.rstat-best', e => e.textContent)).includes('Nuzlocke 2'));

  const deadly = await texts(page, '.rstat-bars li');
  check('Wo am meisten stirbt: Lamina mit 3 Verlusten und Endstation vorn', deadly[0].includes('Lamina') && deadly[0].includes('3 Verluste') && deadly[0].includes('1× Endstation'), deadly[0]);
  check('Wo am meisten stirbt: 6 Kämpfe, kein Spielname (nur Platin)', deadly.length === 6 && !(await page.$('.rstat-bars small')), deadly.length);

  const longest = await texts(page, '.rstat-mons li');
  check('Am längsten dabei: Chelast (13 Kämpfe, Sieger) vor Kirlia und Machollo', longest.length === 5 &&
    longest[0].includes('Chelast') && longest[0].includes('Sieger') && longest[0].includes('13 Kämpfe') &&
    longest[1].includes('Kirlia') && longest[2].includes('Machollo') && longest[2].includes('gefallen: Lucian'), longest.slice(0, 3).join(' | '));

  const causes = await texts(page, '.rstat-chips span');
  check('Todesursachen: Lamina und Volltreffer je 3×', causes[0] === 'Lamina ×3' && causes[1] === 'Volltreffer ×3', causes.join(', '));

  const heads = await texts(page, '.rstat-body h3');
  const runs = await page.$$eval('.rstat-run', l => l.map(b => b.dataset.rstatRun + ':' + b.className.replace('rstat-run ', '')));
  check('Laufend und Archiv getrennt, Archiv: zuletzt beendet zuerst', heads.includes('Laufende Runs') && heads.includes('Archiv – beendete Runs') &&
    runs.join() === '2:is-running is-active,1:is-win,0:is-lost', runs.join());
  check('Archiv: verlorener Run nennt die Endstation', (await page.$eval('[data-rstat-run="0"]', b => b.textContent)).includes('Ende vor Lamina'));

  await page.click('[data-rstat-run="1"]');
  await sleep(150);
  check('Klick auf einen Run im Archiv öffnet ihn', (await page.$eval('.rstat', e => e.hidden)) && (await stored(page)).active === 1 &&
    (await page.$eval('.run-tab.is-active', b => b.dataset.runIdx)) === '1');

  // Laufenden Run in der Chronik beenden → Abzeichen und Archiv
  await page.click('[data-run-idx="2"]');
  await page.click('#run-chron-btn');
  await page.click('[data-chron-end="lost"]');
  check('Chronik „Verloren“: Abzeichen erscheint sofort an der Run-Leiste', await page.$eval('[data-run-idx="2"]', b => !!b.querySelector('.run-tab-end.is-lost')));
  await page.keyboard.press('Escape');
  await page.click('#run-stats-btn');
  await waitFor(page, () => !document.querySelector('.rstat').hidden);
  check('Danach: alle 3 im Archiv, Schnitt aus 3 Runs', !(await texts(page, '.rstat-body h3')).includes('Laufende Runs') &&
    (await texts(page, '.rstat-tile'))[1].includes('aus 3 beendeten Runs'));
  await page.keyboard.press('Escape');
  check('Esc schließt die Statistik', await page.$eval('.rstat', e => e.hidden));

  // Englisch
  await page.click('#lang-toggle');
  await page.click('#run-stats-btn');
  await waitFor(page, () => !document.querySelector('.rstat').hidden);
  check('Englisch: Titel und Abschnitte übersetzt', (await page.$eval('#rstat-title', e => e.textContent)) === 'Statistics across all runs' &&
    (await texts(page, '.rstat-body h3')).includes('Where most die') && (await page.$eval('#run-stats-btn', b => b.textContent.trim())) === 'Stats');
  await page.keyboard.press('Escape');
  await page.click('#lang-toggle');

  // Handy: Vollbild, nichts ragt seitlich heraus
  await page.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true });
  await page.click('#run-stats-btn');
  await waitFor(page, () => !document.querySelector('.rstat').hidden);
  const fit = await page.evaluate(() => {
    const body = document.querySelector('.rstat-body'), dlg = document.querySelector('.rstat-dialog').getBoundingClientRect();
    const wide = [...body.querySelectorAll('*')].filter(e => e.getBoundingClientRect().right > dlg.right + 1).map(e => e.className || e.tagName);
    return { over: body.scrollWidth - body.clientWidth, w: Math.round(dlg.width), wide: wide.slice(0, 3) };
  });
  check('Handy: Fenster füllt die Breite, nichts ragt heraus', fit.w === 390 && fit.over <= 0 && !fit.wide.length, JSON.stringify(fit));
  const headBtn = await page.$eval('#run-stats-btn', b => getComputedStyle(b.querySelector('span')).display);
  check('Handy: Knopf zeigt nur das Symbol', headBtn === 'none');
  check('Run-Dashboard mit Statistik: keine Fehler', errors.length === 0, errors.join(' | '));
  await page.close();

  // Nur ein älterer Run ohne Kampf-Angaben: Hinweise statt Ranglisten, keine Fehler
  const old = Object.assign({}, base, { runName: 'Alt', checkpoint: 3, startedAt: null, cpAt: [], ended: null,
    encounters: running.encounters.map(e => { const c = Object.assign({}, e); delete c.cp; delete c.deathCp; delete c.diedAt; return c; }) });
  delete old.moments;
  const o = await openPage(browser, url, { storage: { 'hub-lang': 'de', 'pokemon-run-dashboard-runs': { active: 0, runs: [old] } } });
  await o.page.click('#run-stats-btn');
  await waitFor(o.page, () => !document.querySelector('.rstat').hidden);
  const hints = (await texts(o.page, '.rstat-hint, .rstat-empty')).join(' | ');
  check('Älterer Run: Verluste ohne Kampf und Pokémon nur mit Tagen werden erklärt', hints.includes('2 Verluste ohne Kampf') &&
    hints.includes('nur mit Tagen') && hints.includes('Noch kein Run beendet'), hints);
  check('Älterer Run: Schnitt aus allen Runs, keine Fehler', (await texts(o.page, '.rstat-tile'))[1].includes('noch kein Run beendet') && o.errors.length === 0, o.errors.join(' | '));
  await o.page.close();
} finally {
  await browser.close();
  await new Promise(resolve => server.close(resolve));
}

process.exitCode = failed() ? 1 : 0;
