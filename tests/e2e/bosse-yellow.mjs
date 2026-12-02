// Boss-Planer in Gelb: Story mit Jessie & James, Rivale je nach Evolis Entwicklung, Sonderattacken aus dem Spiel,
// Gelb-Trainerpass und Trainer-Sprites, eigenes Team (Gen-1-Schaden), Wechsel zu Rot / Blau und zurück.
import { startServer, launch, openPage, waitFor, sleep, check, failed } from './harness.mjs';

const port = 8796;
const server = await startServer(port);
const { browser } = await launch();
const url = `http://localhost:${port}/Bosse/index.html`;
// Eigenes Team: Pikachu Lv. 30 mit Donnerblitz und Ruckzuckhieb, Kleinstein Lv. 25 mit Tackle
const manual = [{ species: 25, level: 30, moves: [85, 98] }, { species: 74, level: 25, moves: [33] }];
const texts = (page, sel) => page.$$eval(sel, l => l.map(x => x.textContent.replace(/\s+/g, ' ').trim()));
const pick = async (page, key) => {
  const id = await page.evaluate(k => Object.entries(B.trainers).find(([, t]) => t.k === k)[0], key);
  await page.evaluate(i => selectFight(+i), id);
  await sleep(150);
  return +id;
};
const imgOk = (page, sel) => page.$$eval(sel, l => l.length > 0 && l.every(im => im.complete && im.naturalWidth > 0));

try {
  const { page, errors } = await openPage(browser, url, {
    storage: { 'hub-lang': 'de', 'hub-active-game': 'gelb', 'bosse-manual-team-yellow': JSON.stringify(manual) },
  });
  await page.setViewport({ width: 1500, height: 1000 });
  await waitFor(page, () => document.querySelectorAll('.fight-item').length > 0);

  check('Gelb: Spiel im Titel und eigene Fußnote', (await page.$eval('.game-badge', e => e.textContent)) === 'Gelb' &&
    (await page.$eval('.foot-note', e => e.textContent)).includes('pret/pokeyellow'));
  const story = await texts(page, '.fight-item .fi-main b');
  check('Story: 26 Kämpfe, Jessie & James viermal, Champ am Ende', story.length === 26 &&
    story.filter(s => s.includes('Jessie & James')).length === 4 && /Blau$/.test(story[25]), `${story.length}: ${story[3]} … ${story[25]}`);
  check('Story: Reihenfolge Rocko → Jessie & James (Mondberg) → Rivale (Azuria)', story[2].includes('Rocko') && story[3].includes('Jessie') && story[4].includes('Blau'));

  // Auswahl „Evoli des Rivalen“ statt „Dein Starter“
  const label = await page.$eval('#starter-select', s => s.closest('label').querySelector('[data-i18n]').textContent);
  const opts = await page.$$eval('#starter-select option', o => o.map(x => x.value + '=' + x.textContent));
  check('Auswahl heißt „Evoli des Rivalen“ mit drei Entwicklungen und der Regel dazu', label === 'Evoli des Rivalen' && opts.length === 3 &&
    opts[0] === 'jolteon=Blitza · Labor und Route 22 gewonnen' && opts[2] === 'vaporeon=Aquana · Labor verloren', opts.join(' | '));

  // Rivale im Pokémon-Turm: Team hängt an der Entwicklung
  await pick(page, 'RIVAL2_2');
  const towerJ = await texts(page, '.foe-grid .foe-name, .foe-grid h3');
  await page.select('#starter-select', 'vaporeon');
  await sleep(200);
  const towerV = await page.evaluate(() => B.trainers[state.fight].k);
  const pill = (await texts(page, '.fight-tags .pill')).join(' | ');
  check('Pokémon-Turm: Wechsel auf Aquana zeigt dessen Team', towerV === 'RIVAL2_4' && pill.includes('Team, wenn sein Evoli zu Aquana wird'), `${towerV} · ${pill}`);
  check('Pokémon-Turm: Gegner-Karten sind gefüllt', towerJ.length >= 5 || (await page.$$eval('.foe-grid > *', l => l.length)) === 5);
  await page.select('#starter-select', 'jolteon');

  // Rivale vor der Entwicklung: ein Team, kein Hinweis auf Evoli
  await pick(page, 'RIVAL1_3');
  check('Rivale in Azuria: ein Team ohne Entwicklungs-Hinweis', !(await texts(page, '.fight-tags .pill')).some(p => p.includes('Evoli')));

  // Variante aus „Alle Trainer“ (oder per Link): der Hinweis nennt die gezeigte Entwicklung, nicht die gewählte
  await pick(page, 'RIVAL2_10');
  const shownPill = (await texts(page, '.fight-tags .pill')).join(' | ');
  check('Aquana-Team aus der Liste geöffnet (gewählt: Blitza): Hinweis nennt Aquana', shownPill.includes('zu Aquana wird') && !shownPill.includes('Blitza'), shownPill);

  // Auswahl, solange die Liste noch zum vorigen Spiel gehört (Spielwechsel lädt noch): nichts übernehmen
  const stale = await page.evaluate(() => {
    const sel = document.getElementById('starter-select'), game = sel.dataset.game;
    sel.dataset.game = 'rb';
    sel.value = 'flareon';
    sel.dispatchEvent(new Event('change'));
    sel.dataset.game = game;
    return { starter: state.starter, saved: localStorage.getItem('bosse-starter-yellow') };
  });
  check('Auswahl während des Spielwechsels wird nicht übernommen', stale.starter === 'jolteon' && stale.saved === 'jolteon', JSON.stringify(stale));

  // Sonderattacken aus dem Spiel: Major Bob nur mit Raichu und Donnerblitz/Megahieb/Megakick/Heuler
  await pick(page, 'LT_SURGE_1');
  const surge = await page.evaluate(() => B.trainers[state.fight].p.map(p => [p[0], p[2], p[4]]));
  check('Major Bob: Raichu Lv. 28 mit Donnerblitz, Megahieb, Megakick, Heuler', JSON.stringify(surge) === JSON.stringify([[26, 28, [85, 5, 25, 45]]]), JSON.stringify(surge));
  const surgeText = (await page.$eval('#fight', e => e.textContent));
  check('Major Bob: Attacken stehen im Kampf', surgeText.includes('Donnerblitz') && surgeText.includes('Megakick'));
  check('Major Bob: Gelb-Sprite des Trainers', await imgOk(page, '.fight-sprite') && (await page.$eval('.fight-sprite', i => i.getAttribute('src'))) === 'sprites/yellow/lt_surge.png');

  // Jessie & James mit eigenem Bild
  await pick(page, 'ROCKET_44');
  check('Jessie & James im Pokémon-Turm: eigenes Bild und Ort', (await page.$eval('.fight-sprite', i => i.getAttribute('src'))) === 'sprites/yellow/jessie_james.png' &&
    await imgOk(page, '.fight-sprite') && (await page.$eval('.fight-loc', e => e.textContent)).includes('Pokémon-Turm 7F'));

  // Eigenes Team gegen Rocko: Gen-1-Rechnung läuft, Orden-Bonus fehlt vor dem ersten Orden
  await pick(page, 'BROCK_1');
  const fightText = await page.$eval('#fight', e => e.textContent);
  check('Eigenes Team gegen Rocko: Duelle ohne NaN/undefined', (await page.$$eval('[data-duel]', l => l.length)) >= 4 && !/NaN|undefined/.test(fightText));

  // Ordenkoffer: Gelb-Trainerpass mit Gesichtern
  await waitFor(page, () => document.querySelector('.bs')?.dataset.set === 'yellow');
  const gems = await page.$$eval('.bs-gem', l => l.map(i => i.getAttribute('src')));
  check('Ordenkoffer: Gelb-Trainerpass, Felder mit den Gelb-Gesichtern', gems.length === 8 && gems.every(s => /^sprites\/badge-yellow-\w+-face\.png$/.test(s)), gems[0]);
  await sleep(300);
  check('Ordenkoffer: Bilder laden', await imgOk(page, '.bs-gem') &&
    await page.$eval('.bs-ds', e => getComputedStyle(e).backgroundImage.includes('case-yellow.png')));

  // Wechsel zu Rot / Blau und zurück
  await page.evaluate(() => window.PokeHubGame.set('rot-blau'));
  await waitFor(page, () => document.querySelector('.game-badge').textContent === 'Rot / Blau' && document.querySelectorAll('.fight-item').length === 22);
  const rbLabel = await page.$eval('#starter-select', s => s.closest('label').querySelector('[data-i18n]').textContent);
  check('Wechsel zu Rot / Blau: 22 Kämpfe, Auswahl heißt wieder „Dein Starter“', rbLabel === 'Dein Starter' &&
    (await page.$$eval('#starter-select option', o => o.map(x => x.value).join())) === 'bulbasaur,charmander,squirtle');
  await waitFor(page, () => document.querySelector('.bs')?.dataset.set === 'rb');
  await page.evaluate(() => window.PokeHubGame.set('gelb'));
  await waitFor(page, () => document.querySelector('.game-badge').textContent === 'Gelb' && document.querySelectorAll('.fight-item').length === 26);
  check('Zurück zu Gelb: Auswahl wieder „Evoli des Rivalen“, Entwicklung gemerkt', (await page.$eval('#starter-select', s => s.value)) === 'jolteon' &&
    (await page.$eval('#starter-select', s => s.closest('label').querySelector('[data-i18n]').textContent)) === 'Evoli des Rivalen');

  // Handy: die lange Auswahl steht unter ihrer Beschriftung, nichts ragt aus der Team-Leiste
  await page.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true });
  await sleep(300);
  const phone = await page.evaluate(() => {
    const bar = document.getElementById('team-bar').getBoundingClientRect();
    const out = [...document.querySelectorAll('#team-bar *')].filter(e => e.getBoundingClientRect().right > bar.right + 1).map(e => e.id || e.className);
    const sel = document.getElementById('starter-select').getBoundingClientRect(), lab = document.querySelector('#starter-select').closest('label').querySelector('span').getBoundingClientRect();
    return { out: out.slice(0, 3), page: document.documentElement.scrollWidth - document.documentElement.clientWidth, below: sel.top >= lab.bottom - 1 };
  });
  check('Handy: Evoli-Auswahl unter der Beschriftung, nichts ragt heraus', !phone.out.length && phone.page <= 0 && phone.below, JSON.stringify(phone));
  await page.setViewport({ width: 1500, height: 1000 });
  await sleep(200);

  // Englisch
  await page.click('#lang-toggle');
  await sleep(200);
  const en = await page.$$eval('#starter-select option', o => o.map(x => x.textContent));
  check('Englisch: Yellow, Rival’s Eevee, Jolteon', (await page.$eval('.game-badge', e => e.textContent)) === 'Yellow' && en[0] === 'Jolteon · won in the lab and on Route 22' &&
    (await page.$eval('#starter-select', s => s.closest('label').querySelector('[data-i18n]').textContent)) === 'Rival’s Eevee', en[0]);
  check('Boss-Planer Gelb: keine Fehler', errors.length === 0, errors.join(' | '));
  await page.close();

  // Gespeicherter Wert aus einem anderen Spiel (oder aus einer alten Sicherung): wird nicht übernommen
  const o = await openPage(browser, url, { storage: { 'hub-lang': 'de', 'hub-active-game': 'gelb', 'bosse-starter-yellow': 'charmander', 'bosse-starter-rb': 'jolteon' } });
  await waitFor(o.page, () => document.querySelectorAll('.fight-item').length === 26);
  const fallback = await o.page.evaluate(() => [state.starter, document.getElementById('starter-select').value]);
  await o.page.evaluate(() => window.PokeHubGame.set('rot-blau'));
  await waitFor(o.page, () => document.querySelectorAll('.fight-item').length === 22);
  const rbFallback = await o.page.evaluate(() => [state.starter, document.getElementById('starter-select').value]);
  check('Fremder gespeicherter Starter: Gelb nimmt Blitza, Rot / Blau Bisasam', fallback.join() === 'jolteon,jolteon' && rbFallback.join() === 'bulbasaur,bulbasaur',
    fallback.join() + ' / ' + rbFallback.join());
  check('Fremder gespeicherter Starter: keine Fehler', o.errors.length === 0, o.errors.join(' | '));
  await o.page.close();
} finally {
  await browser.close();
  await new Promise(resolve => server.close(resolve));
}

process.exitCode = failed() ? 1 : 0;
