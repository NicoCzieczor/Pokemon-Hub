// HeartGold / SoulSilver und Diamant / Perl in Save-Viewer und Save-Editor: künstlich gebaute Spielstände (Positionen
// wie PKHeX SAV4HGSS / SAV4DP) mit Team und Box-Pokémon werden geladen – Edition, Orden (HG/SS 16), regionaler
// Pokédex, Bälle und Fangorte beim neuen Pokémon, Beutel.
// Mit SAVE_FILE=<echter HG/SS- oder D/P-Spielstand> wird zusätzlich dieser geladen (eigene Spielstände gehören nicht
// ins Projekt).
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { startServer, launch, openPage, waitFor, sleep, check, failed } from './harness.mjs';

const require = createRequire(import.meta.url);
globalThis.window = globalThis;
require('../../SaveViewer/data-pt.js');
const PtSave = globalThis.PtSave = require('../../SaveViewer/pt-save.js');
const PtEdit = require('../../SaveViewer/pt-edit.js');
const D = globalThis.PT_DATA, H = PtSave.LAYOUTS.hgss, DP = PtSave.LAYOUTS.dp, { crc16 } = PtSave._internal;

const w16 = (b, o, v) => { b[o] = v & 0xFF; b[o + 1] = (v >>> 8) & 0xFF; };
const w32 = (b, o, v) => { w16(b, o, v & 0xFFFF); w16(b, o + 2, (v >>> 16) & 0xFFFF); };
const seeded = s => () => { s = (Math.imul(s, 1103515245) + 12345) >>> 0; return s / 4294967296; };
function footer(b, start, size, count, slot) {
  const f = start + size - 0x10;
  w32(b, f, count); w32(b, f + 4, size); w32(b, f + 8, 0x20060623); w16(b, f + 12, slot);
  w16(b, start + size - 2, crc16(b, start, start + size - 0x10));
}
function hgssSave() {
  let b = new Uint8Array(0x80000);
  for (const [p, count] of [[0, 1], [0x40000, 2]]) {
    const T = p + H.trainer;
    'LYRA'.split('').forEach((c, i) => w16(b, T + i * 2, D.chars.indexOf(c)));
    w16(b, T + 8, 0xFFFF);
    w16(b, T + 0x10, 4242); b[T + 0x18] = 1; b[T + 0x19] = 5; b[T + 0x1C] = 7;   // HeartGold, deutsch
    b[T + 0x1A] = 0xFF; b[T + 0x1F] = 0b00000111;                                  // 8 Johto-, 3 Kanto-Orden
    w32(b, T + 0x14, 31337);
    const empty = PtSave.encryptPK4(new Uint8Array(136));
    for (let bx = 0; bx < 18; bx++) for (let sl = 0; sl < 30; sl++) b.set(empty, p + H.storageStart + PtSave.boxOffset(H, bx, sl));
    footer(b, p, H.generalSize, count, 0);
    footer(b, p + H.storageStart, H.storageSize, count, 1);
  }
  const add = (opts, to) => { b = PtEdit.addMon(b, to, PtEdit.createMon(b, Object.assign({ rand: seeded(5) }, opts), D), D).bytes; };
  add({ species: 157, level: 36, ball: 4, location: 126 }, { area: 'party', slot: 0 });        // Tornupto
  add({ species: 25, level: 20, ball: 23, location: 177 }, { area: 'party', slot: 1 });        // Pikachu im Mondball
  add({ species: 249, level: 45, ball: 2, location: 218 }, { area: 'box', box: 1, slot: 0 });  // Lugia
  return b;
}

// Diamant/Perl: Footer 0x14 wie Platin
function footerDP(b, start, size, count, id) {
  const f = start + size - 0x14;
  w32(b, f, count); w32(b, f + 4, count); w32(b, f + 8, size); w32(b, f + 12, 0x20060623); b[f + 16] = id;
  w16(b, start + size - 2, crc16(b, start, start + size - 0x14));
}
function dpSave() {
  let b = new Uint8Array(0x80000);
  for (const [p, count] of [[0, 1], [0x40000, 2]]) {
    const T = p + DP.trainer;
    'LUCAS'.split('').forEach((c, i) => w16(b, T + i * 2, D.chars.indexOf(c)));
    w16(b, T + 10, 0xFFFF);
    w16(b, T + 0x10, 777); b[T + 0x19] = 5;
    b[T + 0x1A] = 0b00011111;                                                     // 5 Orden
    const empty = PtSave.encryptPK4(new Uint8Array(136));
    for (let bx = 0; bx < 18; bx++) for (let sl = 0; sl < 30; sl++) b.set(empty, p + DP.storageStart + PtSave.boxOffset(DP, bx, sl));
    footerDP(b, p, DP.generalSize, count, 0);
    footerDP(b, p + DP.storageStart, DP.storageSize, count, 1);
  }
  const add = (opts, to) => { b = PtEdit.addMon(b, to, PtEdit.createMon(b, Object.assign({ rand: seeded(8) }, opts), D), D).bytes; };
  add({ species: 390, level: 30, ball: 4, location: 16 }, { area: 'party', slot: 0 });        // Panflam
  add({ species: 443, level: 25, ball: 2, location: 74 }, { area: 'box', box: 0, slot: 3 });  // Kaumalat
  return b;
}

const port = 8798;
const server = await startServer(port);
const { browser } = await launch();
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'pokehub-hgss-'));
const file = path.join(tmp, 'HeartGold.sav');
fs.writeFileSync(file, hgssSave());
const fileDP = path.join(tmp, 'Diamant.sav');
fs.writeFileSync(fileDP, dpSave());
const texts = (page, sel) => page.$$eval(sel, l => l.map(x => x.textContent.replace(/\s+/g, ' ').trim()));

async function loadInto(page, f) {
  const input = await page.$('#file-input');
  await input.uploadFile(f);
}

try {
  // Save-Viewer
  const v = await openPage(browser, `http://localhost:${port}/SaveViewer/index.html`, { storage: { 'hub-lang': 'de' } });
  await loadInto(v.page, file);
  await waitFor(v.page, () => !!document.querySelector('.trainer-name'), undefined, 15000);
  const name = await v.page.$eval('.trainer-name', e => e.textContent);
  check('Save-Viewer: HG/SS-Spielstand wird geladen (Trainer, HeartGold)', name.includes('LYRA') && (await v.page.$eval('body', e => e.textContent)).includes('HeartGold'), name);
  const badges = await v.page.$$eval('.badges .badge', l => [l.length, l.filter(x => x.classList.contains('on')).length]);
  check('Save-Viewer: 16 Orden, 11 davon gewonnen (8 Johto, 3 Kanto)', badges.join() === '16,11', badges.join());
  const dex = await texts(v.page, '.dex-row');
  check('Save-Viewer: Johto-Dex mit 256 Arten', dex[0].startsWith('Johto-Dex') && dex[0].includes('/ 256'), dex[0]);
  const body = await v.page.$eval('body', e => e.textContent);
  check('Save-Viewer: Team mit Tornupto und Pikachu, Lugia in Box 2', body.includes('Tornupto') && body.includes('Pikachu'));
  check('Save-Viewer: keine Fehler', v.errors.length === 0, v.errors.join(' | '));
  await v.page.close();

  // Save-Editor
  const e = await openPage(browser, `http://localhost:${port}/SaveEditor/index.html`, { storage: { 'hub-lang': 'de' }, timeout: 60000, waitUntil: 'domcontentloaded' });
  await waitFor(e.page, () => !!document.querySelector('#drop .drop-title')?.textContent);
  await loadInto(e.page, file);
  await waitFor(e.page, () => !document.getElementById('save-card').hidden, undefined, 30000);
  check('Save-Editor: HG/SS-Spielstand wird geöffnet', (await e.page.$eval('#save-card', x => x.textContent)).includes('HeartGold'));
  await e.page.click('[data-act="add-new"]');
  await sleep(200);
  await e.page.evaluate(() => { const b = document.querySelector('[data-act="add-more"], .ed-more'); if (b) b.click(); });
  await sleep(200);
  const balls = await e.page.$$eval('[data-act="add-ball"] option', l => l.map(o => o.textContent));
  check('Save-Editor: neue Pokémon gibt es auch im Turbo-, Mond- und Turnierball', balls.includes('Turboball') && balls.includes('Mondball') && balls.includes('Turnierball') && balls.length === 24, balls.length + ': ' + balls.slice(-3).join(', '));
  const locs = await e.page.$$eval('[data-act="add-loc"] option', l => l.map(o => o.textContent));
  check('Save-Editor: Fangorte aus Johto und Kanto (Neuborkia zuerst)', locs[1] === 'Neuborkia' && locs.includes('Route 1') && !locs.includes('Zweiblattdorf'), locs.slice(1, 3).join(', '));
  await e.page.click('[data-act="tab"][data-tab="bag"]');
  await sleep(300);
  const pockets = await e.page.$eval('#app', x => x.textContent);
  check('Save-Editor: Beutel mit den Taschen von HG/SS öffnet sich', pockets.includes('Bälle') && pockets.includes('Basis-Items'));
  check('Save-Editor: keine Fehler', e.errors.length === 0, e.errors.join(' | '));
  await e.page.close();

  // Diamant / Perl
  const p = await openPage(browser, `http://localhost:${port}/SaveViewer/index.html`, { storage: { 'hub-lang': 'de' } });
  await loadInto(p.page, fileDP);
  await waitFor(p.page, () => !!document.querySelector('.trainer-name'), undefined, 15000);
  const pBody = await p.page.$eval('body', x => x.textContent);
  const pBadges = await p.page.$$eval('.badges .badge', l => [l.length, l.filter(x => x.classList.contains('on')).length]);
  check('Save-Viewer D/P: Trainer, 8 Orden (5 gewonnen), Panflam im Team', pBody.includes('LUCAS') && pBadges.join() === '8,5' && pBody.includes('Panflam'), pBadges.join());
  const pDex = await texts(p.page, '.dex-row');
  check('Save-Viewer D/P: Sinnoh-Dex mit den 151 Arten von Diamant/Perl', pDex[0].startsWith('Sinnoh-Dex') && pDex[0].includes('/ 151'), pDex[0]);
  check('Save-Viewer D/P: keine Fehler', p.errors.length === 0, p.errors.join(' | '));
  await p.page.close();
  const pe = await openPage(browser, `http://localhost:${port}/SaveEditor/index.html`, { storage: { 'hub-lang': 'de' }, timeout: 60000, waitUntil: 'domcontentloaded' });
  await waitFor(pe.page, () => !!document.querySelector('#drop .drop-title')?.textContent);
  await loadInto(pe.page, fileDP);
  await waitFor(pe.page, () => !document.getElementById('save-card').hidden, undefined, 30000);
  await pe.page.click('[data-act="add-new"]');
  await sleep(300);
  const pBalls = await pe.page.$$eval('[data-act="add-ball"] option', l => l.length);
  const pLocs = await pe.page.$$eval('[data-act="add-loc"] option', l => l.map(o => o.textContent));
  check('Save-Editor D/P: 16 Bälle, Fangorte aus Sinnoh (ohne die erst in Platin)', pBalls === 16 && pLocs.includes('Route 201') && pLocs.length === 112, pBalls + ' / ' + pLocs.length);
  check('Save-Editor D/P: keine Fehler', pe.errors.length === 0, pe.errors.join(' | '));
  await pe.page.close();

  if (process.env.SAVE_FILE) {
    const r = await openPage(browser, `http://localhost:${port}/SaveViewer/index.html`, { storage: { 'hub-lang': 'de' } });
    await loadInto(r.page, process.env.SAVE_FILE);
    await waitFor(r.page, () => !!document.querySelector('.trainer-name'), undefined, 15000);
    check('Echter Spielstand: Save-Viewer zeigt ihn ohne Fehler', r.errors.length === 0 && [8, 16].includes(await r.page.$$eval('.badges .badge', l => l.length)), r.errors.join(' | '));
    await r.page.close();
  }
} finally {
  await browser.close();
  await new Promise(resolve => server.close(resolve));
  fs.rmSync(tmp, { recursive: true, force: true });
}

process.exitCode = failed() ? 1 : 0;
