// Randomizer: Seed merken, genau so nochmal würfeln, Spoiler-Log später erzeugen („Frühere Würfe“) – und „Spiel teilen“:
// Code kopieren und beim Freund einfügen, Spoiler-Log einlesen, Patch (.bps) aus einer gewürfelten .nds und zurück.
// Der echte Randomizer (CheerpJ, braucht Internet und die ROM) wird durch eine Attrappe ersetzt, die die Aufrufe
// mitschreibt und eine Ausgabe samt Log mit „Random Seed: …“ liefert. Dass derselbe Seed im Browser wirklich dieselbe
// ROM ergibt (Byte für Byte wie der Randomizer am PC), wurde einmal mit der echten Platin-ROM geprüft.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { startServer, launch, openPage, sleep, waitFor, check, failed } from './harness.mjs';

const BASE = 'http://localhost:8766';
const server = await startServer(8766);
const { browser } = await launch();

// Kopf einer Platin-ROM: Spielcode CPUD, Fassung 0, Kopf-Prüfsumme 0x1234 → Kennung pt-CPUD-0-1234
const PT_ROM = { name: 'Platin.nds', size: 134217728, code: 'CPUD', starters: [387, 390, 393] };
const romHead = variant => {
  const h = new Uint8Array(0x200);
  'CPUD'.split('').forEach((c, i) => { h[0x0C + i] = c.charCodeAt(0); });
  h[0x15E] = 0x34; h[0x15F] = 0x12;
  if (variant) h[0x1F0] = variant;
  return h;
};
async function setRom(page, rom, variant) {
  await page.evaluate((rec, bytes) => new Promise((res, rej) => {
    const h = new Uint8Array(bytes);
    const r = indexedDB.open('pokehub-randomizer', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('kv');
    r.onerror = () => rej(r.error);
    r.onsuccess = () => {
      const t = r.result.transaction('kv', 'readwrite');
      t.objectStore('kv').put(Object.assign(rec, { file: new Blob([h]) }), 'rom');
      t.oncomplete = () => { r.result.close(); res(); };
      t.onerror = () => rej(t.error);
    };
  }), rom, Array.from(romHead(variant)));
  await page.reload({ waitUntil: 'networkidle0' });
  await waitFor(page, () => !document.getElementById('rom-card').hidden);
}
// Attrappe für CheerpJ: schreibt Aufrufe und Dateien mit; Ausgabe 1 MB, Log mit dem Seed (vorgegeben oder 987654321098765)
const stubJava = page => page.evaluate(() => {
  window.__calls = []; window.__files = {}; window.__downloads = [];
  window.cheerpjInit = async () => {};
  window.cheerpOSAddStringFile = (p, d) => { window.__files[p] = Array.from(d); };
  window.cheerpjRunMain = async (cls, cp, ...args) => { window.__calls.push({ cls, cp, args }); await new Promise(r => setTimeout(r, 150)); return 0; };
  window.cjFileBlob = async p => {
    const a = window.__calls[window.__calls.length - 1].args, i = a.indexOf('-seed');
    return p.endsWith('.log') ? new Blob(['\uFEFFRandomizer Version: 4.6.1\nRandom Seed: ' + (i >= 0 ? a[i + 1] : '987654321098765') + '\nSettings String: x\n'])
      : new Blob([new Uint8Array(1048576 + 7)]);
  };
  window.cheerpjRunLibrary = async () => { throw new Error('Attrappe'); };
  const click = HTMLAnchorElement.prototype.click;
  HTMLAnchorElement.prototype.click = function () { if (this.download) { window.__downloads.push(this.download); return; } return click.call(this); };
});
const lastCall = page => page.evaluate(() => {
  const c = window.__calls[window.__calls.length - 1], set = c.args[c.args.indexOf('-s') + 1];
  return { cls: c.cls, cp: c.cp, args: c.args, settings: btoa(String.fromCharCode(...window.__files[set])) };
});
const hist = page => page.evaluate(() => JSON.parse(localStorage.getItem('rando-history') || '[]'));
const items = page => page.$$eval('#rh-list .rh-item', l => l.map(li => ({
  text: li.textContent.replace(/\s+/g, ' ').trim(),
  again: !!li.querySelector('[data-rh-again]'), log: !!li.querySelector('[data-rh-log]'),
  save: li.querySelector('a[download]')?.getAttribute('download') || null, need: !!li.querySelector('.rh-need'),
})));
// Wurf Nr. n ist durch (Attrappe aufgerufen, Anzeige wieder frei, Ergebnis da)
const rolled = (page, n) => waitFor(page, k => window.__calls.length >= k && document.getElementById('run-status').hidden && !document.getElementById('play').hidden, n, 10000);

// Zwei ältere Würfe: einer mit derselben ROM (für das Spoiler-Log), einer von Omega Rubin (ROM fehlt)
const OLD = { id: 'alt1', at: Date.UTC(2026, 9, 3, 18, 5), rom: 'pt-CPUD-0-1234', game: 'pt', region: 'D', file: 'Platin-Random-2026-10-03-2005.nds',
  seed: '112233445566', rnqs: 'AAEC' };
const ORAS = { id: 'alt2', at: Date.UTC(2026, 9, 1, 9, 0), rom: 'oras-or-000400000011C400', game: 'or', region: '', file: 'OmegaRubin-Random-2026-10-01-1100.cxi',
  seed: '9001', rnqs: 'AAEC' };

try {
  const { page, errors } = await openPage(browser, `${BASE}/Randomizer/index.html`, { storage: { 'hub-lang': 'de', 'rando-history': [OLD, ORAS] } });
  await setRom(page, PT_ROM);
  await stubJava(page);

  let list = await items(page);
  check('Frühere Würfe: 2 Einträge, nur der mit derselben ROM lässt sich würfeln', list.length === 2 && list[0].again && list[0].log && !list[1].again && list[1].need &&
    list[1].text.includes('Omega Rubin'), JSON.stringify(list));

  // Neuer Wurf: über SeededCli, zufälliger Seed; danach steht er mit Seed und Einstellungen in der Liste
  await page.evaluate(() => { document.querySelector('.rs-tab[data-tab="trainers"]').click(); });
  await page.evaluate(() => { [...document.querySelectorAll('#rs-panel [data-k="trainersMod"]')].find(x => x.value === '1').click(); });
  await page.click('#run');
  await rolled(page, 1);
  let call = await lastCall(page);
  check('Würfeln läuft über com.pokehub.SeededCli mit beiden Jars, ohne festen Seed', call.cls === 'com.pokehub.SeededCli' &&
    /PokeRandoZX\.jar:.*PokeHubSeed\.jar$/.test(call.cp) && !call.args.includes('-seed') && call.args.includes('-l'), JSON.stringify(call.args));
  const play = await page.$eval('#play', e => e.textContent.replace(/\s+/g, ' '));
  const file = await page.$eval('#play a.big-btn', a => a.getAttribute('download'));
  check('Ergebnis zeigt den Seed aus dem Log', play.includes('Seed 987654321098765') && play.includes('Dein neues Spiel ist fertig'), play.slice(0, 160));
  let h = await hist(page);
  check('Wurf gemerkt: Seed, Einstellungen, Dateiname, ROM-Kennung', h.length === 3 && h[0].seed === '987654321098765' && h[0].rnqs === call.settings &&
    h[0].file === file && h[0].rom === 'pt-CPUD-0-1234' && h[0].game === 'pt' && h[0].region === 'D', JSON.stringify(h[0]));
  list = await items(page);
  check('Neuer Eintrag oben, „gerade gewürfelt“, Log schon da', list[0].text.includes('gerade gewürfelt') && list[0].save === file.replace(/\.nds$/, '-Log.txt') &&
    (await page.$eval('#rh-status', e => e.textContent)) === '3 Würfe gemerkt', JSON.stringify(list[0]));
  const firstSettings = call.settings;

  // Andere Einstellungen wählen – „genau so nochmal“ nimmt trotzdem die gemerkten und den Seed
  await page.evaluate(() => { document.querySelector('.rs-tab[data-tab="tms"]').click(); });
  await page.evaluate(() => { [...document.querySelectorAll('#rs-panel [data-k="tmsMod"]')].find(x => x.value === '1').click(); });
  await page.evaluate(() => { document.getElementById('rh').open = true; document.querySelector('#rh-list [data-rh-again]').click(); });
  await rolled(page, 2);
  call = await lastCall(page);
  check('Genau so nochmal: Seed 987654321098765 und die gemerkten Einstellungen', call.args.join(' ').includes('-seed 987654321098765') && call.settings === firstSettings,
    call.args.join(' '));
  const again = await page.$eval('#play', e => e.textContent.replace(/\s+/g, ' '));
  check('Ergebnis: „wieder da“, gleicher Dateiname wie damals', again.includes('Dein Spiel ist wieder da') && (await page.$eval('#play a.big-btn', a => a.getAttribute('download'))) === file,
    again.slice(0, 120));
  check('Kein doppelter Eintrag', (await hist(page)).length === 3);

  // Spoiler-Log des älteren Wurfs: Seed 112233445566, Ergebnis bleibt, Log wird gespeichert und steht im Eintrag
  await page.click('#rh-list .rh-item:nth-child(2) [data-rh-log]');
  await waitFor(page, () => document.getElementById('run-status').hidden && !!document.querySelector('#rh-list .rh-item:nth-child(2) a[download]'), undefined, 10000);
  call = await lastCall(page);
  check('Spoiler-Log: mit dem Seed des älteren Wurfs und seinen Einstellungen', call.args.join(' ').includes('-seed 112233445566') && call.settings === 'AAEC', call.args.join(' '));
  check('Spoiler-Log: Ergebnis von eben bleibt stehen', (await page.$eval('#play', e => e.textContent)).includes('Dein Spiel ist wieder da'));
  const dl = await page.evaluate(() => window.__downloads);
  list = await items(page);
  check('Spoiler-Log: gleich heruntergeladen, danach „Spoiler-Log speichern“ im Eintrag', dl.join() === 'Platin-Random-2026-10-03-2005-Log.txt' &&
    list[1].save === 'Platin-Random-2026-10-03-2005-Log.txt' && !list[1].log, dl.join() + ' ' + JSON.stringify(list[1]));

  // Vergessen
  await page.click('#rh-list .rh-item:nth-child(3) [data-rh-forget]');
  await sleep(100);
  h = await hist(page);
  check('Vergessen entfernt den Eintrag', h.length === 2 && !h.some(e => e.id === 'alt2'), h.map(e => e.id).join());

  // Gleich nochmal neu würfeln: in derselben Minute bekäme die Datei denselben Namen – dann mit -2
  await page.click('#run');
  await rolled(page, 4);
  const file2 = await page.$eval('#play a.big-btn', a => a.getAttribute('download'));
  const sameMinute = file2.startsWith(file.replace(/\.nds$/, ''));
  check('Neuer Wurf heißt nie wie ein früherer (gleiche Minute → -2)', file2 !== file && (!sameMinute || file2 === file.replace(/\.nds$/, '-2.nds')), file + ' → ' + file2);

  // ── Spiel teilen: Code ──
  await page.evaluate(() => {
    window.__clip = null;
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: t => { window.__clip = t; return Promise.resolve(); } } });
    document.getElementById('rh').open = true;
    document.querySelector('#rh-list .rh-item:nth-child(1) [data-copy-code]').click();
  });
  await sleep(100);
  const mine = (await hist(page))[0];
  const clip = await page.evaluate(() => ({ text: window.__clip, rnqs: btoa(String.fromCharCode(...RandoShare.parse(window.__clip).rnqs)),
    btn: document.querySelector('#rh-list .rh-item:nth-child(1) [data-copy-code]').textContent }));
  check('Code kopieren: PH1:pt-D:<Seed>:<Einstellungen des Wurfs>, Knopf meldet „Kopiert“', clip.text.startsWith('PH1:pt-D:' + mine.seed + ':322') &&
    clip.rnqs === mine.rnqs && clip.btn === 'Kopiert ✓', clip.text.slice(0, 40));
  const seedBtn = await page.$eval('#play .play-seed', e => !!e.querySelector('[data-copy-code]'));
  check('Code kopieren steht auch beim Ergebnis neben dem Seed', seedBtn);

  // Beim Freund: andere Liste, Code einfügen → genau dieser Wurf (Seed + Einstellungen), als „aus Code“ gemerkt
  await page.evaluate(code => {
    localStorage.removeItem('rando-history');
    document.getElementById('share').open = true;
    document.getElementById('share-code').value = code.slice(0, 30) + ' \n ' + code.slice(30);
    document.getElementById('share-code-go').click();
  }, clip.text);
  await rolled(page, 5);
  call = await lastCall(page);
  h = await hist(page);
  const friend = await page.$eval('#play', e => ({ title: e.querySelector('.play-title').textContent, file: e.querySelector('a.big-btn').getAttribute('download'), text: e.textContent }));
  check('Code beim Freund: gewürfelt mit Seed und Einstellungen aus dem Code', call.args.join(' ').includes('-seed ' + mine.seed) && call.settings === mine.rnqs, call.args.join(' '));
  check('Code beim Freund: Ergebnis „aus dem Code“, Hinweis zum alten Namen, Eintrag „aus Code“', friend.title === 'Fertig – genau das Spiel aus dem Code!' &&
    friend.file === 'Platin-Seed-' + mine.seed + '.nds' && friend.text.includes('alten Namen') && h.length === 1 && h[0].from === 'code' &&
    (await items(page))[0].text.includes('aus Code'), friend.title + ' / ' + friend.file);
  const msgOf = id => page.$eval('#' + id, e => (e.hidden ? '' : (e.classList.contains('is-error') ? 'FEHLER ' : '') + e.textContent));
  check('Code beim Freund: Meldung „übernommen“', (await msgOf('share-code-msg')).startsWith('Code übernommen'));
  await page.evaluate(() => { document.getElementById('share-code').value = 'PH1:quatsch'; document.getElementById('share-code-go').click(); });
  check('Kaputter Code: Fehlermeldung', (await msgOf('share-code-msg')).startsWith('FEHLER Das ist kein gültiger Code'));
  await page.evaluate(code => { document.getElementById('share-code').value = code.replace('PH1:pt-D', 'PH1:ss-D'); document.getElementById('share-code-go').click(); }, clip.text);
  check('Code für ein anderes Spiel: sagt, welche ROM es braucht', (await msgOf('share-code-msg')).includes('Pokémon SoulSilver (deutsch)'));

  // Spoiler-Log einlesen (z. B. vom Randomizer am PC)
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'pokehub-share-'));
  const settingsString = await page.evaluate(b64 => RandoShare.settingsString(Uint8Array.from(atob(b64), c => c.charCodeAt(0))), mine.rnqs);
  fs.writeFileSync(path.join(tmp, 'Platin-Random-Log.txt'), '\uFEFFRandomizer Version: 4.6.1\r\nRandom Seed: 777\r\nSettings String: ' + settingsString + '\r\n');
  await (await page.$('#share-log-input')).uploadFile(path.join(tmp, 'Platin-Random-Log.txt'));
  await rolled(page, 6);
  call = await lastCall(page);
  check('Spoiler-Log: Seed 777 mit den Einstellungen aus dem Log, Ergebnis „aus dem Spoiler-Log“', call.args.join(' ').includes('-seed 777') && call.settings === mine.rnqs &&
    (await page.$eval('#play .play-title', e => e.textContent)) === 'Fertig – genau das Spiel aus dem Spoiler-Log!', call.args.join(' '));

  // ── Spiel teilen: Patch ──
  const orig = romHead(), rand = new Uint8Array(0x200 + 5000);
  rand.set(orig);
  for (let i = 0x180; i < 0x190; i++) rand[i] = i & 0xFF;
  for (let i = 0x200; i < rand.length; i++) rand[i] = (i * 31) & 0xFF;
  fs.writeFileSync(path.join(tmp, 'Platin-Random-2026-10-27-0054.nds'), rand);
  fs.writeFileSync(path.join(tmp, 'Original.nds'), orig);
  const other = orig.slice(); 'CPUE'.split('').forEach((c, i) => { other[0x0C + i] = c.charCodeAt(0); });
  fs.writeFileSync(path.join(tmp, 'Englisch.nds'), other);
  await page.evaluate(() => { window.__downloads = []; });
  await (await page.$('#share-nds-input')).uploadFile(path.join(tmp, 'Platin-Random-2026-10-27-0054.nds'));
  await waitFor(page, () => /ist fertig/.test(document.getElementById('share-patch-msg').textContent), undefined, 15000);
  const made = await page.evaluate(async () => {
    const a = document.querySelector('#share-patch-msg a[download]');
    return { dl: window.__downloads, name: a.getAttribute('download'), bytes: Array.from(new Uint8Array(await (await fetch(a.href)).arrayBuffer())) };
  });
  check('Patch erstellen: .bps mit dem Namen der gewürfelten ROM, gleich heruntergeladen und als Knopf da', made.dl.join() === 'Platin-Random-2026-10-27-0054.bps' &&
    made.name === made.dl[0] && made.bytes.length > 20 && made.bytes.length < 6000, made.bytes.length + ' Byte');
  fs.writeFileSync(path.join(tmp, made.name), Buffer.from(made.bytes));
  await (await page.$('#share-bps-input')).uploadFile(path.join(tmp, made.name));
  await waitFor(page, () => document.querySelector('#play .play-title')?.textContent === 'Fertig – genau das Spiel aus dem Patch!', undefined, 15000);
  const applied = await page.evaluate(async () => {
    const a = document.querySelector('#play a.big-btn');
    return { name: a.getAttribute('download'), bytes: Array.from(new Uint8Array(await (await fetch(a.href)).arrayBuffer())) };
  });
  check('Patch anwenden: Byte für Byte die gewürfelte ROM, mit ihrem Namen', applied.name === 'Platin-Random-2026-10-27-0054.nds' &&
    Buffer.compare(Buffer.from(applied.bytes), Buffer.from(rand)) === 0, applied.name);
  await (await page.$('#share-nds-input')).uploadFile(path.join(tmp, 'Original.nds'));
  await waitFor(page, () => document.getElementById('share-patch-msg').classList.contains('is-error'), undefined, 15000);
  check('Patch aus der ungewürfelten ROM: Hinweis „gar nicht gewürfelt“', (await msgOf('share-patch-msg')).includes('gar nicht gewürfelt'));
  await (await page.$('#share-nds-input')).uploadFile(path.join(tmp, 'Englisch.nds'));
  await waitFor(page, () => /gehört nicht/.test(document.getElementById('share-patch-msg').textContent), undefined, 15000);
  check('Patch aus einer .nds eines anderen Spiels: abgelehnt', true);
  check('keine Fehler', errors.length === 0, errors.join(' | '));

  // Freund mit anderer Fassung der ROM (ein Byte anders): Patch passt nicht
  await setRom(page, PT_ROM, 0x77);
  await (await page.$('#share-bps-input')).uploadFile(path.join(tmp, made.name));
  await waitFor(page, () => document.getElementById('share-patch-msg').classList.contains('is-error'), undefined, 15000);
  check('Patch mit anderer Original-ROM: „passt nicht“', (await msgOf('share-patch-msg')).includes('passt nicht zu deiner Original-ROM'));
  fs.rmSync(tmp, { recursive: true, force: true });

  check('keine Fehler (auch nach dem Neuladen)', errors.length === 0, errors.join(' | '));
  await page.close();
} finally {
  await browser.close();
  await new Promise(resolve => server.close(resolve));
}

process.exitCode = failed() ? 1 : 0;
