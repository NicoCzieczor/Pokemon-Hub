// Konter-Finder im Boss-Planer (Platin): fangbare Pokémon vor dem Kampf, gerechnet gegen das Gegner-Team.
// Original (counter-pt.json), Starter-Wechsel, Kandidat aufklappen und ins eigene Team, gewürfelter Stand (wilde
// Pokémon und Entwicklungen aus dem Randomizer-Stand), älterer Stand ohne Entwicklungen, ORAS ohne, Englisch.
import fs from 'node:fs';
import { startServer, launch, openPage, waitFor, sleep, check, failed, ROOT } from './harness.mjs';

const BASE = 'http://localhost:8774';
const server = await startServer(8774);
const { browser } = await launch();
const ROARK = 246, BYRON = 250;
const ready = page => waitFor(page, () => !!document.querySelector('#counter-body .counter-list'), undefined, 30000);
const view = page => page.evaluate(() => ({
  sum: document.getElementById('counter-sum').textContent,
  how: document.querySelector('.counter-how')?.textContent || '',
  rows: [...document.querySelectorAll('.counter-main')].map(b => ({ name: b.querySelector('.counter-mon b').textContent, small: b.querySelector('.counter-mon small').textContent,
    beats: b.querySelector('.counter-beats').textContent, where: b.querySelector('.counter-where').textContent, foes: b.querySelectorAll('.counter-foe').length })),
}));

// Gewürfelter Stand: Route 201 voller Pikachu, Pikachu entwickelt sich mit Lv. 10 (wie „Entwicklungen leichter“)
const D = JSON.parse(fs.readFileSync(`${ROOT}/Bosse/counter-pt.json`, 'utf8'));
const wild = JSON.parse(JSON.stringify(D.wild));
wild[140].land = wild[140].land.map(s => [s[0], 25]);
wild[140].day = wild[140].day.map(() => 25); wild[140].night = wild[140].night.map(() => 25);
const RANDO = { name: 'Platin-Random-Test.nds', loadedAt: 1, trainers: {}, personal: {}, starters: null, wild, learn: {}, evo: { 25: [[4, 10, 26]] } };

try {
  const { page, errors } = await openPage(browser, `${BASE}/Bosse/index.html#t=${ROARK}`, { storage: { 'hub-lang': 'de', 'hub-active-game': 'platin' } });
  await ready(page);
  let v = await view(page);
  check('Veit: 11 fangbare Arten, die besten 5 gezeigt, je 3 Gegner', v.sum.startsWith('11 Arten vor diesem Kampf fangbar') && v.rows.length === 5 && v.rows.every(r => r.foes === 3), v.sum);
  check('Veit: Chelast (Starter) schlägt alle drei', v.rows[0].name === 'Chelast' && v.rows[0].beats === 'schlägt 3 von 3' && v.rows[0].where === 'Starter', JSON.stringify(v.rows[0]));
  check('Rechenweg steht dabei (Lv. 14, Angel ab dem 1. Orden)', v.how.includes('Lv. 14') && v.how.includes('Angel ab dem 1. Orden'), v.how.slice(0, 80));
  await page.click('[data-counter-all]');
  await sleep(150);
  v = await view(page);
  check('„Alle 11 zeigen“', v.rows.length === 11 && v.rows.some(r => r.name === 'Staravia' && r.small.includes('aus Staralili')) &&
    v.rows.some(r => r.name === 'Karpador' && r.where.includes('Angel')), v.rows.map(r => r.name).join(', '));

  // Kandidat aufklappen: Attacken und je Gegner ein Duell; ins eigene Team (kein Spielstand → eigenes Team)
  await page.click('.counter-main');
  await waitFor(page, () => document.querySelectorAll('.counter-detail .vs-row').length === 3);
  const det = await page.evaluate(() => ({ titles: [...document.querySelectorAll('.counter-detail .vs-title')].map(x => x.textContent), moves: document.querySelector('.counter-moves').textContent }));
  check('Aufgeklappt: Attacken und „gegen …“ je Gegner', det.titles.length === 3 && det.titles[0].startsWith('gegen ') && det.moves.includes('Rasierblatt'), det.titles.join(' | '));
  await page.click('[data-counter-add]');
  await sleep(300);
  const team = await page.evaluate(() => JSON.parse(localStorage.getItem('bosse-manual-team') || '[]'));
  check('Ins eigene Team: Chelast mit Lv. 14 und seinen Attacken', team.length === 1 && team[0].species === 387 && team[0].level === 14 && team[0].moves.includes(75), JSON.stringify(team));

  // Anderer Starter: Plinfa statt Chelast
  await page.select('#starter-select', 'piplup');
  await sleep(300);
  await ready(page);
  v = await view(page);
  check('Starter Plinfa: steht in der Liste, Chelast nicht mehr', v.rows.some(r => r.name === 'Plinfa' && r.where === 'Starter') && !v.rows.some(r => r.name === 'Chelast'), v.rows.map(r => r.name).join(', '));
  check('keine Fehler', errors.length === 0, errors.join(' | '));
  await page.close();

  // Gewürfelter Stand: Pikachu von Route 201, mit Lv. 10 schon Raichu
  const r = await openPage(browser, `${BASE}/Bosse/index.html#t=${ROARK}`, { storage: { 'hub-lang': 'de', 'hub-active-game': 'platin', 'bosse-rando': RANDO } });
  await ready(r.page);
  await r.page.click('[data-counter-all]');
  await sleep(150);
  v = await view(r.page);
  const rai = v.rows.find(x => x.name === 'Raichu');
  check('Gewürfelt: Raichu aus Pikachu von Route 201, Hinweis „aus deinem gewürfelten Spiel“', !!rai && rai.small.includes('aus Pikachu') && rai.where.includes('Route 201') &&
    v.how.includes('aus deinem gewürfelten Spiel'), JSON.stringify(rai));
  check('Gewürfelt: Staralili kommt auf Route 201 nicht mehr vor', !v.rows.some(x => x.name === 'Staravia' && x.where.includes('Route 201')));
  check('keine Fehler (gewürfelt)', r.errors.length === 0, r.errors.join(' | '));
  await r.page.close();

  // Älterer Stand ohne Entwicklungen: Pikachu bleibt Pikachu, Hinweis zum Neuladen
  const old = Object.assign({}, RANDO); delete old.evo; delete old.learn;
  const o = await openPage(browser, `${BASE}/Bosse/index.html#t=${ROARK}`, { storage: { 'hub-lang': 'de', 'hub-active-game': 'platin', 'bosse-rando': old } });
  await ready(o.page);
  await o.page.click('[data-counter-all]');
  await sleep(150);
  v = await view(o.page);
  check('Älterer Stand: Pikachu bleibt Pikachu, Hinweis „lade die ROM einmal neu“', v.rows.some(x => x.name === 'Pikachu') && !v.rows.some(x => x.name === 'Raichu') && v.how.includes('lade die ROM einmal neu'), v.how.slice(-120));
  await o.page.close();

  // Englisch, Adam: Überschrift und Zusammenfassung
  const e = await openPage(browser, `${BASE}/Bosse/index.html#t=${BYRON}`, { storage: { 'hub-lang': 'en', 'hub-active-game': 'platin' } });
  await ready(e.page);
  v = await view(e.page);
  const title = await e.page.$eval('.counter-title', x => x.textContent);
  check('Englisch: „Counters to catch“, 59 species', title === 'Counters to catch' && v.sum.startsWith('59 species catchable') && v.rows[0].beats.startsWith('beats '), v.sum);
  await e.page.close();

  // Omega Rubin / Alpha Saphir: (noch) kein Konter-Finder
  const x = await openPage(browser, `${BASE}/Bosse/index.html`, { storage: { 'hub-lang': 'de', 'hub-active-game': 'omega-rot-alpha-saphir' } });
  await waitFor(x.page, () => !!document.querySelector('.fight-head h2'), undefined, 30000);
  check('ORAS: kein Konter-Finder, keine Fehler', !(await x.page.$('#counter')) && x.errors.length === 0, x.errors.join(' | '));
  await x.page.close();
} finally {
  await browser.close();
  await new Promise(resolve => server.close(resolve));
}

process.exitCode = failed() ? 1 : 0;
