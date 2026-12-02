/*
 * Spiel teilen per Code: Seed + Einstellungen eines Wurfs als kurzer Text zum Kopieren.
 *
 *   PH1:<Spiel>[-<Sprache>]:<Seed>:<Settings String>
 *   z. B. PH1:pt-D:122293393227336:322OQgEATKDAYYB…
 *
 * Spiel: pt, hg, ss, or, as; Sprache: Buchstabe aus dem Spielcode der ROM (D = deutsch, E = USA, P = Europa …).
 * „Settings String“ ist genau der Text, den der Randomizer auch ins Spoiler-Log schreibt: Version dreistellig (322)
 * plus der Base64-Text aus der .rnqs-Datei (rnqs.js). Darum lässt sich auch ein Spoiler-Log einlesen – dort stehen
 * „Random Seed“ und „Settings String“ ebenfalls.
 * Braucht rnqs.js (window.Rnqs) zum Prüfen der Einstellungen.
 */
(function (root) {
  'use strict';

  const GAMES = ['pt', 'hg', 'ss', 'or', 'as'];
  const u32 = (f, o) => ((f[o] << 24) | (f[o + 1] << 16) | (f[o + 2] << 8) | f[o + 3]) >>> 0;
  const R = () => root.Rnqs;

  // .rnqs-Datei → Settings String
  function settingsString(file) {
    const n = u32(file, 4);
    return String(u32(file, 0)).padStart(3, '0') + String.fromCharCode.apply(null, file.subarray(8, 8 + n));
  }
  // Settings String → .rnqs-Datei (geprüft; Fehler 'format' oder 'version')
  function fileOf(str) {
    const m = /^(\d{3})([A-Za-z0-9+/]+=*)$/.exec(String(str || ''));
    if (!m) throw new Error('format');
    const v = +m[1], t = m[2], f = new Uint8Array(8 + t.length);
    f[0] = v >>> 24; f[1] = (v >>> 16) & 0xFF; f[2] = (v >>> 8) & 0xFF; f[3] = v & 0xFF;
    f[4] = t.length >>> 24; f[5] = (t.length >>> 16) & 0xFF; f[6] = (t.length >>> 8) & 0xFF; f[7] = t.length & 0xFF;
    for (let i = 0; i < t.length; i++) f[8 + i] = t.charCodeAt(i);
    R().parse(f);
    return f;
  }
  // Spiel laut ROM-Name in den Einstellungen („Pokemon SoulSilver (G)“)
  function gameOf(file) {
    const d = R().parse(file), L = R().LEN;
    const name = String.fromCharCode.apply(null, d.subarray(L + 1, L + 1 + d[L]));
    return /Platinum/i.test(name) ? 'pt' : /HeartGold/i.test(name) ? 'hg' : /SoulSilver/i.test(name) ? 'ss'
      : /Omega Ruby/i.test(name) ? 'or' : /Alpha Sapphire/i.test(name) ? 'as' : '';
  }

  // Eintrag aus „Frühere Würfe“ ({ game, region, seed }) + seine .rnqs-Datei → Code
  function code(entry, rnqs) {
    return 'PH1:' + entry.game + (entry.region ? '-' + entry.region : '') + ':' + entry.seed + ':' + settingsString(rnqs);
  }
  // Code → { game, region, seed, rnqs }; Leerzeichen und Zeilenumbrüche (aus dem Chat) werden ignoriert.
  // Fehler: 'format' (kein Code), 'version' (andere Randomizer-Version)
  function parse(text) {
    const t = String(text || '').replace(/\s+/g, '');
    const m = /^PH1:([a-z]{2})(?:-([A-Z]))?:(-?\d{1,20}):(\d{3}[A-Za-z0-9+/]+=*)$/.exec(t);
    if (!m || GAMES.indexOf(m[1]) < 0) throw new Error('format');
    return { game: m[1], region: m[2] || '', seed: m[3], rnqs: fileOf(m[4]) };
  }
  // Spoiler-Log → { game, region: '', seed, rnqs }. Fehler: 'format', 'version', 'logVersion' (mit .version)
  function fromLog(text) {
    const t = String(text || '');
    const ver = /Randomizer Version:\s*([^\s]+)/.exec(t);
    if (ver && ver[1] !== '4.6.1') throw Object.assign(new Error('logVersion'), { version: ver[1] });
    const seed = /Random Seed:\s*(-?\d{1,20})/.exec(t), set = /Settings String:\s*(\d{3}[A-Za-z0-9+/]+=*)/.exec(t);
    if (!seed || !set) throw new Error('format');
    const rnqs = fileOf(set[1]);
    return { game: gameOf(rnqs), region: '', seed: seed[1], rnqs: rnqs };
  }

  const api = { code: code, parse: parse, fromLog: fromLog, settingsString: settingsString, fileOf: fileOf, gameOf: gameOf, GAMES: GAMES };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.RandoShare = api;
})(typeof self !== 'undefined' ? self : this);
