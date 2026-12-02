// Run-Dashboard, Chronik: Fenster mit Zeitleiste, Momente festhalten, Run beenden, Bild erzeugen, letzter Kampf = gewonnen,
// Zeitpunkte beim Sterben, ältere Runs ohne Zeitpunkte.
import { startServer, launch, openPage, waitFor, sleep, check, failed } from './harness.mjs';

const port = 8793;
const server = await startServer(port);
const { browser } = await launch();
const SPR = id => `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/${id}.png`;
const mon = (id, de, en) => ({ id, name: en.toLowerCase(), displayName: de, germanName: de, englishName: en, sprite: SPR(id) });
const T = (d, h) => new Date(2026, 10, d, h).getTime();
const run = over => Object.assign({
  runName: 'Testrun', game: 'platin', checkpoint: 11, randomizer: false, eeveeException: false, graveyard: [], notes: '',
  startedAt: T(13, 18), cpAt: Array.from({ length: 11 }, (_, i) => T(14, 10 + i)), moments: [], ended: null,
  encounters: [
    { place: 'Route 202', pokemon: mon(19, 'Rattfratz', 'Rattata'), method: 'grass', status: 'dead', createdAt: T(13, 20), cp: 0, diedAt: T(14, 9), deathCp: 0, death: 'Rivale' },
    { place: 'Route 201', pokemon: mon(16, 'Taubsi', 'Pidgey'), method: 'grass', status: 'caught', createdAt: T(13, 19), cp: 0 },
  ],
}, over || {});
const stored = page => page.evaluate(() => { const d = JSON.parse(localStorage.getItem('pokemon-run-dashboard-runs')); return d.runs[d.active]; });
const url = `http://localhost:${port}/RunDashboard/index.html`;

try {
  const { page, errors } = await openPage(browser, url, { storage: { 'hub-lang': 'de', 'pokemon-run-dashboard-runs': { active: 0, runs: [run()] } } });
  await page.setViewport({ width: 1400, height: 950 });

  await page.click('#run-chron-btn');
  await waitFor(page, () => !document.querySelector('.chron').hidden);
  const rows = await page.$$eval('.chron-ev', list => list.map(li => li.className.replace('chron-ev is-', '') + ':' + li.querySelector('.chron-txt').textContent));
  check('Chronik: Beginn, Fänge, Tod und 11 Kämpfe stehen in der Zeitleiste', rows.length === 15 && rows[0].startsWith('start:Run gestartet'), rows.slice(0, 4).join(' | '));
  check('Chronik: der Tod nennt Ursache und anstehenden Kampf', rows.some(r => r.startsWith('death:Rattfratz ist gefallen') && r.includes('Rivale') && r.includes('vor dem Kampf gegen')));
  check('Chronik: erster Fang und erster Verlust sind markiert', (await page.$$eval('.chron-tag', t => t.map(x => x.textContent))).join() === 'Erster Fang,Erster Verlust');

  await page.type('.chron-add input', 'Fast-Wipe');
  await page.click('.chron-add button');
  check('Chronik: Moment festgehalten und gespeichert', (await page.$$eval('.chron-ev.is-moment', l => l.length)) === 1 && (await stored(page)).moments[0].text === 'Fast-Wipe');
  await page.click('.chron-del');
  check('Chronik: Moment wieder gelöscht', (await page.$$eval('.chron-ev.is-moment', l => l.length)) === 0 && (await stored(page)).moments.length === 0);

  await page.click('[data-chron-end="lost"]');
  check('Chronik: „Verloren“ beendet den Run', (await stored(page)).ended.result === 'lost' && (await page.$eval('.chron-state', e => e.textContent)).includes('Verloren am'));
  await page.click('[data-chron-tab="pic"]');
  await waitFor(page, () => document.querySelector('.chron-pic img')?.naturalWidth > 0, null, 15000);
  const size = await page.$eval('.chron-pic img', im => [im.naturalWidth, im.naturalHeight]);
  check('Chronik: Bild wird erzeugt (1200 px breit)', size[0] === 1200 && size[1] > 900, size.join('×'));
  await page.click('[data-chron-end="open"]');
  check('Chronik: „Run läuft weiter“ nimmt das Ende zurück', (await stored(page)).ended === null);
  await page.keyboard.press('Escape');
  check('Chronik: Esc schließt das Fenster', await page.$eval('.chron', e => e.hidden));

  // Letzter Kampf: bisher blieb die Seite hier hängen (kein Zustand „alles geschafft“)
  await page.click('[data-cp-index="11"]');
  await page.click('[data-cp-index="12"]');
  await waitFor(page, () => !document.querySelector('.chron').hidden && document.querySelector('.chron-pic img')?.naturalWidth > 0, null, 15000);
  let s = await stored(page);
  check('Letzter Kampf geschafft: Run gewonnen, Bild öffnet sich', s.ended?.result === 'win' && s.checkpoint === 13 && s.cpAt.length === 13);
  check('Letzter Kampf geschafft: Karte „Nächster Kampf“ zeigt den Abschluss', (await page.$eval('#checkpoint-name', e => e.textContent)) === 'Alle Kämpfe geschafft');
  await page.keyboard.press('Escape');
  await page.reload({ waitUntil: 'networkidle0' });
  check('Gewonnener Run übersteht das Neuladen', (await page.$eval('#checkpoint-name', e => e.textContent)) === 'Alle Kämpfe geschafft' && (await page.$$eval('.cp-item.is-done', l => l.length)) === 13);
  await page.click('[data-cp-index="12"]');
  s = await stored(page);
  check('Letzten Kampf zurücknehmen: Run läuft wieder', s.ended === null && s.checkpoint === 12 && s.cpAt.length === 12);

  // † am gefangenen Pokémon: Zeitpunkt und anstehender Kampf werden gemerkt
  await page.click('[data-kill-index="1"]');
  await page.type('#death-cause', 'Champion');
  await page.keyboard.press('Enter');
  s = await stored(page);
  check('Tod eintragen: Zeitpunkt und anstehender Kampf gemerkt', s.encounters[1].status === 'dead' && s.encounters[1].diedAt > T(17, 0) && s.encounters[1].deathCp === 12);
  check('Run-Dashboard mit Chronik: keine Fehler', errors.length === 0, errors.join(' | '));
  await page.close();

  // Älterer Run: nichts hat einen Zeitpunkt außer den Begegnungen
  const old = run({ startedAt: null, cpAt: [], checkpoint: 3 });
  old.encounters.forEach(e => { delete e.diedAt; delete e.deathCp; delete e.cp; });
  delete old.moments; delete old.ended;
  const o = await openPage(browser, url, { storage: { 'hub-lang': 'de', 'pokemon-run-dashboard-runs': { active: 0, runs: [old] } } });
  await o.page.click('#run-chron-btn');
  await sleep(200);
  const heads = await o.page.$$eval('.chron-list h3', h => h.map(x => x.textContent));
  check('Älterer Run: Kämpfe und Tod stehen unter „Ohne Datum“', heads.length === 2 && heads[1].startsWith('Ohne Datum') && (await o.page.$$eval('.chron-list ol:last-of-type .chron-ev', l => l.length)) === 4, heads.join(' | '));
  await o.page.click('[data-chron-tab="pic"]');
  await waitFor(o.page, () => document.querySelector('.chron-pic img')?.naturalWidth > 0, null, 15000);
  check('Älterer Run: Bild entsteht, keine Fehler', o.errors.length === 0, o.errors.join(' | '));
  await o.page.close();
} finally {
  await browser.close();
  await new Promise(resolve => server.close(resolve));
}

process.exitCode = failed() ? 1 : 0;
