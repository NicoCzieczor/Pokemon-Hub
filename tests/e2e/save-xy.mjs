// X / Y in Save-Viewer und Save-Editor: ein künstlich gebauter X/Y-Spielstand (Blocklängen wie PKHeX
// SaveBlockAccessor6XY) mit Team und Box-Pokémon wird geladen – Edition, Kalos-Orden, Kalos-Dex, Kalos-Fangorte beim
// neuen Pokémon, Beutel. Mit SAVE_FILE=<echter X/Y-Spielstand> wird zusätzlich dieser geladen (eigene Spielstände
// gehören nicht ins Projekt).
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { startServer, launch, openPage, waitFor, sleep, check, failed } from './harness.mjs';

const require = createRequire(import.meta.url);
globalThis.window = globalThis;
require('../../SaveViewer/data-oras.js');
const OrasSave = globalThis.OrasSave = require('../../SaveViewer/oras-save.js');
const OrasEdit = require('../../SaveViewer/oras-edit.js');
const D = globalThis.ORAS_DATA, X = OrasSave.LAYOUTS.xy;

const LENGTHS = [0x2C8, 0xB88, 0x2C, 0x38, 0x150, 0x4, 0x8, 0x1C0, 0xBE, 0x24, 0x2100, 0x140, 0x440, 0x574, 0x4E28, 0x4E28,
  0x4E28, 0x170, 0x61C, 0x504, 0x6A0, 0x644, 0x104, 0x4, 0x420, 0x64, 0x3F0, 0x70C, 0x180, 0x4, 0xC, 0x48, 0x54, 0x644,
  0x5C8, 0x2F8, 0x1B40, 0x1F4, 0x1F0, 0x216, 0x390, 0x1A90, 0x308, 0x618, 0x25C, 0x834, 0x318, 0x7D0, 0xC48, 0x78, 0x200,
  0xC84, 0x628, 0x34AD0, 0xE058];
const seeded = s => () => { s = (Math.imul(s, 1103515245) + 12345) >>> 0; return s / 4294967296; };
function xySave() {
  let b = new Uint8Array(OrasSave.SIZE_XY);
  const T = OrasSave.SIZE_XY - 0x200;
  b.set([0x46, 0x45, 0x45, 0x42], T + 0x10);
  LENGTHS.forEach((len, i) => { const o = T + 0x14 + i * 8; b[o] = len & 0xFF; b[o + 1] = (len >> 8) & 0xFF; b[o + 2] = len >> 16; b[o + 4] = i; });
  b[0x14000] = 0x10; b[0x14001] = 0x27;                       // ID 10000
  b[0x14004] = 24; b[0x1402D] = 5;                            // X, deutsch
  'Kalem'.split('').forEach((c, i) => { b[0x14048 + i * 2] = c.charCodeAt(0); });
  b[0x4200 + 0x0C] = 0b00011111;                              // 5 Orden
  const empty = OrasSave.encryptPK6(new Uint8Array(232));
  for (let i = 0; i < 31 * 30; i++) b.set(empty, X.box + i * 232);
  OrasSave.blocks(b).forEach(k => OrasSave.writeChecksum(b, k));
  const add = (opts, to) => { b = OrasEdit.addMon(b, to, OrasEdit.createMon(b, Object.assign({ rand: seeded(3) }, opts), D), D).bytes; };
  add({ species: 654, level: 32, location: 10 }, { area: 'party', slot: 0 });               // Rutena
  add({ species: 701, level: 30, location: 40 }, { area: 'party', slot: 1 });               // Resladero
  add({ species: 716, level: 50, location: 144 }, { area: 'box', box: 0, slot: 5 });        // Xerneas
  return b;
}

const port = 8800;
const server = await startServer(port);
const { browser } = await launch();
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'pokehub-xy-'));
const file = path.join(tmp, 'main');
fs.writeFileSync(file, xySave());
const texts = (page, sel) => page.$$eval(sel, l => l.map(x => x.textContent.replace(/\s+/g, ' ').trim()));

try {
  const v = await openPage(browser, `http://localhost:${port}/SaveViewer/index.html`, { storage: { 'hub-lang': 'de' } });
  await (await v.page.$('#file-input')).uploadFile(file);
  await waitFor(v.page, () => !!document.querySelector('.trainer-name'), undefined, 15000);
  const body = await v.page.$eval('body', e => e.textContent);
  const badges = await v.page.$$eval('.badges .badge', l => [l.length, l.filter(x => x.classList.contains('on')).length]);
  check('Save-Viewer X/Y: Trainer, 8 Kalos-Orden (5 gewonnen), Team mit Rutena und Resladero', body.includes('Kalem') && badges.join() === '8,5' &&
    body.includes('Rutena') && body.includes('Resladero'), badges.join());
  const dex = await texts(v.page, '.dex-row');
  check('Save-Viewer X/Y: Kalos-Dex mit 457 Arten', dex[0].startsWith('Kalos-Dex') && dex[0].includes('/ 457'), dex[0]);
  const title = await v.page.$eval('.badges .badge', e => e.getAttribute('title'));
  check('Save-Viewer X/Y: erster Orden aus Nouvaria City', title.includes('Nouvaria'), title);
  check('Save-Viewer X/Y: keine Fehler', v.errors.length === 0, v.errors.join(' | '));
  await v.page.close();

  const e = await openPage(browser, `http://localhost:${port}/SaveEditor/index.html`, { storage: { 'hub-lang': 'de' }, timeout: 60000, waitUntil: 'domcontentloaded' });
  await waitFor(e.page, () => !!document.querySelector('#drop .drop-title')?.textContent);
  await (await e.page.$('#file-input')).uploadFile(file);
  await waitFor(e.page, () => !document.getElementById('save-card').hidden, undefined, 30000);
  check('Save-Editor X/Y: Spielstand wird geöffnet', (await e.page.$eval('#save-card', x => x.textContent)).includes('Kalem'));
  await e.page.click('[data-act="add-new"]');
  await sleep(300);
  const locs = await e.page.$$eval('[data-act="add-loc"] option', l => l.map(o => o.textContent));
  check('Save-Editor X/Y: Fangorte aus Kalos (Escissia zuerst, keine aus Hoenn)', locs[1] === 'Escissia' && locs.includes('Aquarellia') && !locs.includes('Wurzelheim'), locs.slice(1, 3).join(', '));
  await e.page.click('[data-act="tab"][data-tab="bag"]');
  await sleep(300);
  check('Save-Editor X/Y: Beutel öffnet sich', (await e.page.$eval('#app', x => x.textContent)).includes('Medizin'));
  check('Save-Editor X/Y: keine Fehler', e.errors.length === 0, e.errors.join(' | '));
  await e.page.close();

  if (process.env.SAVE_FILE) {
    const r = await openPage(browser, `http://localhost:${port}/SaveViewer/index.html`, { storage: { 'hub-lang': 'de' } });
    await (await r.page.$('#file-input')).uploadFile(process.env.SAVE_FILE);
    await waitFor(r.page, () => !!document.querySelector('.trainer-name'), undefined, 15000);
    check('Echter X/Y-Spielstand: Save-Viewer zeigt ihn ohne Fehler', r.errors.length === 0 && (await texts(r.page, '.dex-row'))[0].startsWith('Kalos-Dex'), r.errors.join(' | '));
    await r.page.close();
  }
} finally {
  await browser.close();
  await new Promise(resolve => server.close(resolve));
  fs.rmSync(tmp, { recursive: true, force: true });
}

process.exitCode = failed() ? 1 : 0;
