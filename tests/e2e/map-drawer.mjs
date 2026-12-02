// Seitenfenster der Karte (drawer.js): Die Karte steht für sich, Suche und Orte schieben sich über sie, die Filter
// (Items, Trainer …) bleiben über der Karte.
// PC (von rechts) und Handy (von unten), Griff, Zurückschieben, Esc, Direktlink, Ort auf der Karte antippen (Karte rückt
// in den freien Teil), Suche, Sprache – auf der Platin-Karte (app.js) und kurz auf Kanto (kanto.js).
import { startServer, launch, openPage, waitFor, sleep, check, failed } from './harness.mjs';

const PORT = 8778, BASE = `http://localhost:${PORT}`;
const server = await startServer(PORT);
const { browser } = await launch();
const PC = { width: 1400, height: 900 }, PHONE = { width: 390, height: 844, isMobile: true, hasTouch: true };

async function open(hash, viewport, game = 'platin', lang = 'de') {
  const r = await openPage(browser, `${BASE}/Karte/index.html${hash}`, {
    storage: { 'hub-active-game': game, 'hub-lang': lang }, timeout: 90000, waitUntil: 'domcontentloaded' });
  await r.page.setViewport(viewport);
  await r.page.reload({ waitUntil: 'domcontentloaded' });
  await waitFor(r.page, () => document.getElementById('map-loading')?.hidden && !!window.KarteDrawer, undefined, 90000);
  await waitFor(r.page, () => !!document.querySelector('#side-content h2'), undefined, 30000);
  return r;
}
const st = page => page.evaluate(() => {
  const side = document.getElementById('side'), body = document.getElementById('drawer-body'), r = side.getBoundingClientRect(), m = document.getElementById('map').getBoundingClientRect();
  return { open: window.KarteDrawer.isOpen(), inert: body.hasAttribute('inert'), expanded: document.getElementById('drawer-handle').getAttribute('aria-expanded'),
    h2: document.querySelector('#side-content h2')?.textContent || '', hash: location.hash, visible: getComputedStyle(body).visibility,
    onMap: r.left < m.right - 50 && r.top < m.bottom - 50, handle: document.getElementById('drawer-handle-text').textContent,
    side: { left: r.left, top: r.top, w: r.width, h: r.height }, map: { left: m.left, top: m.top, w: m.width, h: m.height } };
});
const settle = () => sleep(450);   // Schiebe-Animation 0,25 s

try {
  // ── PC, Platin: beim Start zu, Griff öffnet, Ort aus der Liste, Griff schiebt zu, Esc ──
  let { page, errors } = await open('', PC);
  let s = await st(page);
  check('Start: Fenster zu, Inhalt nicht bedienbar (inert), Griff „Orte · Suche“',
    !s.open && s.inert && s.expanded === 'false' && s.visible === 'hidden' && s.handle === 'Orte · Suche', JSON.stringify(s));
  const grip = await page.evaluate(() => { const h = document.getElementById('drawer-handle').getBoundingClientRect(), m = document.getElementById('map').getBoundingClientRect();
    return h.width > 10 && h.right <= m.right + 1 && h.right >= m.right - 2 && getComputedStyle(document.getElementById('drawer-handle')).visibility === 'visible'; });
  check('Start: Griff schaut am rechten Kartenrand heraus', grip);
  const chips = await page.evaluate(() => { const c = document.getElementById('filter-chips'); return !c.closest('#side') && c.getBoundingClientRect().bottom <= document.getElementById('map').getBoundingClientRect().top + 1; });
  check('Filter stehen über der Karte, nicht im Fenster', chips);
  check('Start: Karte über die volle Breite (keine Spalte daneben)', s.map.w > PC.width * 0.75, String(s.map.w));
  await page.click('#drawer-handle');
  await settle();
  s = await st(page);
  check('Griff: Fenster auf, über dem rechten Kartenrand, mit allen Orten', s.open && !s.inert && s.expanded === 'true' && s.onMap &&
    s.side.left > s.map.left + s.map.w / 2 && s.h2 === 'Alle Orte', JSON.stringify(s));
  await page.evaluate(() => [...document.querySelectorAll('#side-content [data-loc]')].find(b => b.textContent.startsWith('Ewigenau')).click());
  await waitFor(page, () => document.querySelector('#side-content h2')?.textContent === 'Ewigenau');
  check('Ort aus der Liste: Infos im Fenster, Fenster bleibt auf', (await st(page)).open);
  await page.click('#drawer-handle');
  await settle();
  s = await st(page);
  check('Griff „›“ schiebt es wieder zu, der Ort bleibt gewählt', !s.open && s.inert && s.hash === '#eterna-city', JSON.stringify(s));
  // Neuzeichnen desselben Ortes (Tab) öffnet ein zugeschobenes Fenster nicht wieder
  await page.evaluate(() => document.querySelector('#side-content .tab[data-tab="trainers"]').click());
  await sleep(300);
  check('Neuzeichnen desselben Ortes lässt das Fenster zu', !(await st(page)).open);

  // Ort rechts auf der Karte antippen (dort, wo gleich das Fenster liegt): Fenster auf, Karte rückt nach links.
  // Ein Block von Route 210 wird dafür 140 px vor den rechten Kartenrand geschoben und dann angeklickt.
  const at = await page.evaluate(() => {
    const li = D.locations.findIndex(l => l.de === 'Route 210');
    let cell = null;
    D.chunks.forEach((row, r) => row.forEach((v, k) => { if (v === li && !cell) cell = [r, k]; }));
    const CH = D.chunk, [r, k] = cell;
    window.__pt = ll((k + 0.5) * CH, (r + 0.5) * CH - chunkLift(r, k));
    map.setView(window.__pt, 1, { animate: false });
    const m = document.getElementById('map').getBoundingClientRect();
    map.panBy([-(m.width / 2 - 140), 0], { animate: false });
    const p = map.latLngToContainerPoint(window.__pt);
    return { x: m.left + p.x, y: m.top + p.y };
  });
  await sleep(300);
  await page.mouse.click(at.x, at.y);
  await waitFor(page, () => window.KarteDrawer.isOpen() && location.hash === '#route-210');
  await sleep(900);
  s = await st(page);
  const ptX = await page.evaluate(() => document.getElementById('map').getBoundingClientRect().left + map.latLngToContainerPoint(window.__pt).x);
  check('Karte angetippt: Fenster geht mit dem Ort auf', s.open && s.h2 === 'Route 210', JSON.stringify(s));
  check('Karte angetippt: die Stelle rückt in den freien Teil links vom Fenster', ptX < s.side.left - 20, `${Math.round(ptX)} < ${s.side.left}`);
  await page.focus('#side-content .back-btn');
  await page.keyboard.press('Escape');
  await settle();
  check('Esc im Fenster schiebt es zu', !(await st(page)).open);
  // Esc im Suchfeld gehört der Suche
  await page.click('#drawer-handle');
  await settle();
  await page.type('#map-search', 'Zubat');
  await waitFor(page, () => !document.getElementById('search-results').hidden);
  await page.keyboard.press('Escape');
  await sleep(200);
  check('Esc im Suchfeld schließt die Treffer, lässt das Fenster auf', (await st(page)).open);
  await page.$eval('#map-search', e => { e.value = ''; });
  await page.type('#map-search', 'Zubat');
  await waitFor(page, () => !document.getElementById('search-results').hidden);
  await page.click('#search-results .sr');
  await waitFor(page, () => document.querySelector('#side-content h2')?.textContent.includes('Zubat'));
  check('Suche → Pokémon im Fenster', (await st(page)).open);
  // Karte schieben lässt das Fenster offen; Tipp auf eine leere Stelle (Meer) schiebt es zu; Tipp auf einen Ort öffnet es wieder
  const mb = (await st(page)).map;
  await page.mouse.move(mb.left + 300, mb.top + mb.h / 2);
  await page.mouse.down();
  for (let i = 1; i <= 15; i++) await page.mouse.move(mb.left + 300 + i * 8, mb.top + mb.h / 2 + i * 3);
  await page.mouse.up();
  await sleep(400);
  check('Karte schieben: Fenster bleibt offen', (await st(page)).open);
  const sea = await page.evaluate(() => {
    const C = D.chunks, sea = (r, k) => C[r] && (C[r][k] == null || C[r][k] < 0);
    let cell = null;
    for (let r = 2; r < C.length - 2 && !cell; r++) for (let k = 2; k < C[r].length - 2 && !cell; k++) {
      let all = true;
      for (let dr = -2; dr <= 2; dr++) for (let dk = -2; dk <= 2; dk++) if (!sea(r + dr, k + dk)) all = false;
      if (all) cell = [r, k];
    }
    const CH = D.chunk, [r, k] = cell;
    map.setView(ll((k + 0.5) * CH, (r + 0.5) * CH), 1, { animate: false });
    const m = document.getElementById('map').getBoundingClientRect();
    return { x: m.left + m.width / 2 - 150, y: m.top + m.height / 2 };
  });
  await sleep(500);
  const before = await page.evaluate(() => location.hash);
  await page.mouse.click(sea.x, sea.y);
  await sleep(500);
  s = await st(page);
  check('Tipp aufs Meer: Fenster schiebt sich zu, Auswahl bleibt', !s.open && s.hash === before, JSON.stringify({ open: s.open, hash: s.hash, before }));
  // Route 210 wieder anfliegen und antippen
  const r210 = await page.evaluate(() => {
    map.setView(window.__pt, 1, { animate: false });
    const m = document.getElementById('map').getBoundingClientRect(), p = map.latLngToContainerPoint(window.__pt);
    return { x: m.left + p.x, y: m.top + p.y };
  });
  await sleep(400);
  await page.mouse.click(r210.x, r210.y);
  await waitFor(page, () => window.KarteDrawer.isOpen() && location.hash === '#route-210');
  check('Tipp auf einen Ort öffnet es wieder', (await st(page)).open);
  await page.mouse.click(r210.x, r210.y);
  await sleep(500);
  s = await st(page);
  check('Nochmal derselbe Ort: Fenster schiebt sich zu (Umschalter), Ort bleibt gewählt', !s.open && s.hash === '#route-210', JSON.stringify({ open: s.open, hash: s.hash }));
  await page.mouse.click(r210.x, r210.y);
  await sleep(500);
  check('Und noch einmal: wieder auf', (await st(page)).open);
  // Anderer Ort bei offenem Fenster: bleibt offen und zeigt ihn
  const other = await page.evaluate(() => {
    const li = D.locations.findIndex(l => l.de === 'Herzhofen');
    let cell = null;
    D.chunks.forEach((row, r) => row.forEach((v, k) => { if (v === li && !cell) cell = [r, k]; }));
    const CH = D.chunk, [r, k] = cell, pt = ll((k + 0.5) * CH, (r + 0.5) * CH - chunkLift(r, k));
    map.setView(pt, 1, { animate: false });
    const m = document.getElementById('map').getBoundingClientRect(), p = map.latLngToContainerPoint(pt);
    return { x: m.left + p.x, y: m.top + p.y };
  });
  await sleep(400);
  await page.mouse.click(other.x, other.y);
  await sleep(500);
  s = await st(page);
  check('Anderer Ort bei offenem Fenster: bleibt offen und zeigt ihn', s.open && s.h2 === 'Herzhofen', JSON.stringify({ open: s.open, h2: s.h2 }));
  check('PC: keine JavaScript-Fehler', errors.length === 0, errors.join(' | '));
  await page.close();

  // ── Direktlink mit Ort (z. B. aus dem Boss-Planer): Fenster gleich offen ──
  ({ page, errors } = await open('#oreburgh-gate', PC));
  await waitFor(page, () => window.KarteDrawer.isOpen(), undefined, 15000).catch(() => {});
  s = await st(page);
  check('Direktlink: Fenster gleich offen mit dem Ort', s.open && s.h2 === 'Erzelingen-Tor', JSON.stringify(s));
  await page.close();

  // ── Handy: Fenster kommt von unten, oben bleibt Karte frei; Leiste oben schiebt es zu ──
  ({ page, errors } = await open('', PHONE));
  s = await st(page);
  check('Handy: beim Start zu, keine lange Ortsliste unter der Karte', !s.open &&
    await page.evaluate(() => document.documentElement.scrollHeight < innerHeight * 2.2), JSON.stringify(s));
  await page.tap('#drawer-handle');
  await settle();
  s = await st(page);
  check('Handy: Fenster von unten, über die ganze Breite, oben ein Stück Karte frei',
    s.open && Math.abs(s.side.w - s.map.w) < 4 && s.side.top > s.map.top + s.map.h * 0.2 && s.side.top < s.map.top + s.map.h * 0.5, JSON.stringify(s));
  await page.tap('#drawer-grab');
  await settle();
  check('Handy: Leiste oben schiebt es zu', !(await st(page)).open);
  check('Handy: keine JavaScript-Fehler', errors.length === 0, errors.join(' | '));
  await page.close();

  // ── Englisch und Kanto (kanto.js) ──
  ({ page, errors } = await open('', PC, 'rot-blau', 'en'));
  s = await st(page);
  check('Englisch: Griff „Places · Search“', s.handle === 'Places · Search', s.handle);
  await page.click('#drawer-handle');
  await settle();
  await page.evaluate(() => document.querySelector('#side-content [data-loc]').click());
  await waitFor(page, () => !!document.querySelector('#side-content .back-btn'));
  s = await st(page);
  check('Kanto: Ort im Fenster, Fenster auf', s.open && !!s.h2, JSON.stringify(s));
  check('Kanto: keine JavaScript-Fehler', errors.length === 0, errors.join(' | '));
  await page.close();
} finally {
  await browser.close();
  await new Promise(r => server.close(r));
}

if (failed()) { console.log(`\n${failed()} Seitenfenster-Prüfung(en) fehlgeschlagen`); process.exit(1); }
console.log('\nAlle Seitenfenster-Prüfungen bestanden');
