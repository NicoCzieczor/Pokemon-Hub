/*
 * rando.js – liest die Trainerteams aus einer (randomisierten) Platin-ROM, z. B. vom Universal Pokémon Randomizer.
 *
 * Gelesen werden nur wenige Dateien aus dem ROM-Dateisystem (NitroFS) – nicht die ganzen ~100 MB:
 *   poketool/trainer/trdata.narc   Trainer (Klasse, Items, Doppelkampf, Format der Pokémon)
 *   poketool/trainer/trpoke.narc   Pokémon der Trainer (DV-Stufe, Level, Art, Item, Attacken)
 *   poketool/personal/pl_personal.narc   Basiswerte, Typen, Fähigkeiten (falls der Randomizer sie ändert)
 *   poketool/personal/wotbl.narc   Level-Attacken (für Pokémon ohne eigene Attacken; Konter-Finder)
 *   poketool/personal/evo.narc     Entwicklungen (Konter-Finder; der Randomizer ändert sie z. B. mit
 *                                  „Entwicklungen leichter“ oder „unmögliche Entwicklungen ändern“)
 *   overlay_0078                   die drei Starter
 *   fielddata/encountdata/pl_enc_data.narc   wilde Pokémon je Gebiet (Reihenfolge wie encounters.order bei pret)
 *
 * Wesen, Fähigkeit und DVs werden wie im Spiel berechnet (pret/pokeplatinum, src/trainer_data.c und
 * src/pokemon.c): Startwert = DV-Stufe + Level + Art + Trainer-Nummer, so viele LCRNG-Schritte wie die
 * Klassen-Nummer, PID = (Zufall << 8) + 120/136. DV-Stufe × 31 / 255 ergibt die DVs – ist das 32 oder mehr
 * (der Randomizer schreibt teils Werte > 255), würfelt das Spiel sie: erst eine nicht schillernde
 * Trainer-ID, dann zwei Zufallszahlen für die sechs DVs.
 *
 * Ergebnis im Format von bosses.json: p = [[art, form, level, item, attacken[], wesen, fähigkeit, dvs]],
 * dvs als Zahl (alle gleich) oder als Liste [KP, Ang, Vert, Init, SpAng, SpVert].
 * wild: je Encounter-Tabelle (siehe readWild) oder null, wenn die Datei fehlt.
 * learn / evo: nur die Arten, deren Level-Attacken bzw. Entwicklungen anders sind als im Original (base, aus
 * Bosse/counter-pt.json) – ohne base null. Format wie dort: learn[art] = [[level, attacke], …],
 * evo[art] = [[methode, wert, ziel], …] (Methoden wie pret/pokeplatinum EVO_*, z. B. 4 = Level).
 */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.Rando = api;
})(this, function () {
  'use strict';

  // Adresse dieser Datei – sie läuft auch selbst als Worker (readRomFile, ganz unten)
  var SELF_URL = typeof document !== 'undefined' && document.currentScript ? document.currentScript.src : null;

  var FILES = {
    trdata: 'poketool/trainer/trdata.narc',
    trpoke: 'poketool/trainer/trpoke.narc',
    personal: 'poketool/personal/pl_personal.narc',
    learnsets: 'poketool/personal/wotbl.narc',
    evolutions: 'poketool/personal/evo.narc',
    encounters: 'fielddata/encountdata/pl_enc_data.narc'
  };

  // Starter-Arten: overlay_0078, drei u32 ab 0x1BC0 (im Original 387, 390, 393; so ändert sie auch der Randomizer)
  var STARTER_OVERLAY = 78, STARTER_OFFSET = 0x1BC0;

  function u16(b, o) { return b[o] | (b[o + 1] << 8); }
  function u32(b, o) { return (b[o] | (b[o + 1] << 8) | (b[o + 2] << 16) | (b[o + 3] << 24)) >>> 0; }

  // LCRNG des Spiels (gibt die oberen 16 Bit zurück)
  function Lcrng(seed) { this.s = seed >>> 0; }
  Lcrng.prototype.next = function () { this.s = (Math.imul(this.s, 0x41C64E6D) + 0x6073) >>> 0; return this.s >>> 16; };

  // NARC: BTAF (Start/Ende je Datei), BTNF, GMIF (Daten).
  // Anzahl und Bereiche werden gegen die Dateigröße geprüft – eine kaputte Datei darf den Tab nicht lahmlegen.
  function narc(b) {
    if (b.length < 28 || String.fromCharCode(b[0], b[1], b[2], b[3]) !== 'NARC') throw new Error('kein NARC');
    var off = 16, btaf = u32(b, off + 4), n = u16(b, off + 8), list = [];   // Anzahl: u16 (danach 2 Byte reserviert)
    if (btaf < 12 || off + btaf > b.length || n > (btaf - 12) / 8) throw new Error('kein NARC');
    for (var i = 0; i < n; i++) list.push([u32(b, off + 12 + i * 8), u32(b, off + 16 + i * 8)]);
    off += btaf;
    if (off + 8 > b.length) throw new Error('kein NARC');
    off += u32(b, off + 4);
    var data = off + 8;
    if (data > b.length) throw new Error('kein NARC');
    return list.map(function (e) {
      if (e[0] > e[1] || data + e[1] > b.length) throw new Error('kein NARC');
      return b.subarray(data + e[0], data + e[1]);
    });
  }

  // Größte Datei, die gelesen wird (die NARCs der Platin-ROM sind wenige MB groß), und höchstens so viele
  // Einträge im Verzeichnisbaum – Grenzen gegen kaputte oder manipulierte ROMs
  var MAX_FILE = 32 * 1024 * 1024, MAX_ENTRIES = 50000;
  function readRange(read, start, end) {
    if (!(end >= start) || end - start > MAX_FILE) return Promise.reject(new Error('kein NARC'));
    return read(start, end);
  }

  // Dateien im ROM finden: Header → FNT (Namen) + FAT (Positionen)
  function readFs(read) {
    return read(0, 0x200).then(function (h) {
      var code = String.fromCharCode(h[0xC], h[0xD], h[0xE], h[0xF]);
      if (code.slice(0, 3) !== 'CPU') throw new Error('notPlatinum');
      var fntOff = u32(h, 0x40), fntSize = u32(h, 0x44), fatOff = u32(h, 0x48), fatSize = u32(h, 0x4C);
      return Promise.all([readRange(read, fntOff, fntOff + fntSize), readRange(read, fatOff, fatOff + fatSize)]).then(function (r) {
        var fnt = r[0], fat = r[1], ids = {}, budget = MAX_ENTRIES;
        (function walk(dir, prefix, depth) {
          if (depth > 16) return;
          var e = (dir & 0xFFF) * 8, o = u32(fnt, e), fid = u16(fnt, e + 4);
          for (;;) {
            if (--budget < 0) throw new Error('kein NARC');
            var len = fnt[o++];
            if (!len) break;
            var n = len & 0x7F, name = '';
            for (var i = 0; i < n; i++) name += String.fromCharCode(fnt[o + i]);
            o += n;
            if (len & 0x80) { var sub = u16(fnt, o); o += 2; walk(sub, prefix + name + '/', depth + 1); }
            else ids[prefix + name] = fid++;
          }
        })(0xF000, '', 0);
        // Overlays: Tabelle im Header (je 32 Byte: Nummer … Datei-Nummer, Flags)
        function overlay(num) {
          var ovOff = u32(h, 0x50), ovSize = u32(h, 0x54);
          return readRange(read, ovOff, ovOff + ovSize).then(function (tab) {
            for (var i = 0; i + 32 <= tab.length; i += 32) {
              if (u32(tab, i) !== num) continue;
              if (tab[i + 31] & 1) return null; // komprimiert – brauchen wir nicht
              var fid = u32(tab, i + 24);
              return readRange(read, u32(fat, fid * 8), u32(fat, fid * 8 + 4));
            }
            return null;
          });
        }
        return {
          code: code,
          overlay: overlay,
          file: function (path) {
            var id = ids[path];
            if (id == null) return Promise.reject(new Error('Datei fehlt: ' + path));
            return readRange(read, u32(fat, id * 8), u32(fat, id * 8 + 4));
          }
        };
      });
    });
  }

  // Wilde Pokémon einer Tabelle (pret tools/jsoncnv/encounter.py, 424 Byte):
  //   0x00 Land-Rate, 0x04 12 × (Level u32, Art u32), 0x64 Schwarm 2, 0x6C Tag 2, 0x74 Nacht 2, 0x7C Radar 4,
  //   0x8C Formen/Icognito 6, 0xA4 Dual-Slot 10 (Rubin, Saphir, Smaragd, Feuerrot, Blattgrün je 2),
  //   0xCC Surfen, 0xF8 (unbenutzt), 0x124 Angel, 0x150 Profiangel, 0x17C Superangel – je Rate + 5 × (max, min, 2 frei, Art u32)
  // → { r, land: [[level, art] × 12], swarm, day, night, radar, dual, surf/old/good/super: { r, s: [[min, max, art] × 5] } }
  function readWild(entries) {
    var sp = function (b, o) { var v = u32(b, o); return v >= 1 && v <= 493 ? v : 0; };
    var list = function (b, o, n) { var out = []; for (var i = 0; i < n; i++) out.push(sp(b, o + i * 4)); return out; };
    var water = function (b, o) {
      var s = [];
      for (var i = 0; i < 5; i++) s.push([b[o + 5 + i * 8], b[o + 4 + i * 8], sp(b, o + 8 + i * 8)]);
      return { r: u32(b, o), s: s };
    };
    return entries.map(function (b) {
      if (b.length < 0x1A8) return null;
      var land = [];
      for (var i = 0; i < 12; i++) land.push([u32(b, 4 + i * 8) & 0xFF, sp(b, 8 + i * 8)]);
      return {
        r: u32(b, 0), land: land, swarm: list(b, 0x64, 2), day: list(b, 0x6C, 2), night: list(b, 0x74, 2),
        radar: list(b, 0x7C, 4), dual: list(b, 0xA4, 10),
        surf: water(b, 0xCC), old: water(b, 0x124), good: water(b, 0x150), super: water(b, 0x17C)
      };
    });
  }

  // Typen: ROM zählt „???“ (9) mit, der Hub nicht
  function hubType(t) { return t >= 10 ? t - 1 : t; }

  // Basiswerte/Typen/Fähigkeiten aus der ROM im Format des Hubs (nur die Felder, die der Planer braucht)
  function personalFrom(entries, base) {
    return entries.map(function (e, i) {
      var b = base[i];
      if (!b || e.length < 24) return b;
      var p = b.slice();
      for (var k = 0; k < 6; k++) p[k] = e[k];
      p[6] = hubType(e[6]); p[7] = hubType(e[7]);
      p[10] = e[22]; p[11] = e[23] || e[22];
      return p;
    });
  }

  function learnsetsFrom(entries) {
    return entries.map(function (e) {
      var out = [];
      for (var o = 0; o + 1 < e.length; o += 2) {
        var v = u16(e, o);
        if (v === 0xFFFF) break;
        out.push([v >>> 9, v & 0x1FF]);
      }
      return out;
    });
  }

  // Je Art bis zu 7 Einträge zu 6 Byte: Methode, Wert (Level, Item, Attacke …), Ziel-Art; Methode 0 = leer
  function evolutionsFrom(entries) {
    return entries.map(function (e) {
      var out = [];
      for (var o = 0; o + 5 < e.length; o += 6) {
        var m = u16(e, o);
        if (m) out.push([m, u16(e, o + 2), u16(e, o + 4)]);
      }
      return out;
    });
  }
  // Nur die Einträge, die anders sind als in base (Liste je Art) → { art: liste }
  function changedFrom(list, base) {
    var out = {};
    list.forEach(function (x, i) {
      if (JSON.stringify(x) !== JSON.stringify(base[i] || [])) out[i] = x;
    });
    return out;
  }

  // Wie Pokemon_SetDefaultMoves: Level-Attacken der Reihe nach, bei vier bekannten fliegt die älteste raus
  function defaultMoves(learnset, level) {
    var known = [];
    for (var i = 0; i < learnset.length; i++) {
      var lv = learnset[i][0], mv = learnset[i][1];
      if (lv > level) break;
      if (known.indexOf(mv) >= 0) continue;
      if (known.length === 4) known.shift();
      known.push(mv);
    }
    return known;
  }

  // Index in Basiswerte/Level-Attacken für Formen (wie PtSave: Formen ab p[13])
  function formIndex(personal, sp, form) {
    var p = personal[sp];
    return p && form > 0 && form < p[12] && p[13] > 0 ? p[13] + form - 1 : sp;
  }

  function buildMon(id, header, raw, personal, learnsets, femaleClasses) {
    var ivScale = u16(raw, 0), level = u16(raw, 2), spRaw = u16(raw, 4);
    var sp = spRaw & 0x3FF, form = spRaw >>> 10;
    var hasMoves = header.type & 1, hasItem = header.type & 2;
    var o = 6, item = 0, moves = null;
    if (hasItem) { item = u16(raw, o); o += 2; }
    if (hasMoves) { moves = []; for (var k = 0; k < 4; k++) { var mv = u16(raw, o + k * 2); if (mv) moves.push(mv); } }

    // PID wie TrainerData_BuildParty
    var rng = new Lcrng((ivScale + level + sp + id) >>> 0);
    var rnd = rng.s;
    for (var j = 0; j < header.cls; j++) rnd = rng.next();
    var pid = ((rnd << 8) + (femaleClasses.has(header.cls) ? 120 : 136)) >>> 0;

    // DVs wie Pokemon_InitWith: < 32 fest, sonst gewürfelt (vorher nicht schillernde Trainer-ID ziehen)
    var fixed = Math.floor(ivScale * 31 / 255), ivs = fixed;
    if (fixed >= 32) {
      for (;;) {
        var lo = rng.next(), hi = rng.next();
        if (((hi ^ lo ^ (pid >>> 16) ^ (pid & 0xFFFF)) >>> 0) >= 8) break;
      }
      var a = rng.next(), b = rng.next();
      ivs = [a & 31, (a >>> 5) & 31, (a >>> 10) & 31, b & 31, (b >>> 5) & 31, (b >>> 10) & 31];
    }

    var pi = formIndex(personal, sp, form), per = personal[pi] || personal[sp] || [];
    var ability = (pid & 1) && per[11] ? per[11] : per[10] || 0;
    if (!moves) moves = defaultMoves(learnsets[pi] || learnsets[sp] || [], level);
    return [sp, form, level, item, moves, pid % 25, ability, ivs];
  }

  /*
   * read(start, end) → Promise<Uint8Array> (Bereich der ROM-Datei)
   * ids: Trainer-Nummern, femaleClasses: Klassen-Nummern weiblicher Trainer, basePersonal: PT_DATA.personal,
   * base: { learn, evo } des Originals (Bosse/counter-pt.json) oder nichts
   */
  function readRom(read, ids, femaleClasses, basePersonal, base) {
    var fem = new Set(femaleClasses);
    return readFs(read).then(function (fs) {
      return Promise.all([fs.file(FILES.trdata), fs.file(FILES.trpoke), fs.file(FILES.personal), fs.file(FILES.learnsets),
        fs.overlay(STARTER_OVERLAY).catch(function () { return null; }),
        fs.file(FILES.encounters).catch(function () { return null; }),
        base ? fs.file(FILES.evolutions).catch(function () { return null; }) : null])
        .then(function (r) {
          var trdata = narc(r[0]), trpoke = narc(r[1]);
          var personal = personalFrom(narc(r[2]), basePersonal);
          var learnsets = learnsetsFrom(narc(r[3]));
          var trainers = {};
          ids.forEach(function (id) {
            var t = trdata[id], p = trpoke[id];
            if (!t || t.length < 20 || !p) return;
            var header = { type: t[0], cls: t[1], count: t[3] };
            var size = 8 + (header.type & 2 ? 2 : 0) + (header.type & 1 ? 8 : 0);
            var party = [];
            for (var i = 0; i < header.count && (i + 1) * size <= p.length; i++) {
              party.push(buildMon(id, header, p.subarray(i * size, (i + 1) * size), personal, learnsets, fem));
            }
            var items = [];
            for (var k = 0; k < 4; k++) { var it = u16(t, 4 + k * 2); if (it) items.push(it); }
            trainers[id] = { cls: header.cls, d: u32(t, 16) ? 1 : 0, it: items, p: party };
          });
          // Nur geänderte Basiswerte merken
          var changed = {};
          personal.forEach(function (p, i) {
            var b = basePersonal[i];
            if (!p || !b) return;
            for (var k = 0; k < 12; k++) if (k !== 8 && k !== 9 && p[k] !== b[k]) { changed[i] = p; return; }
          });
          // Starter (Wahl 1–3 = Chelast/Panflam/Plinfa im Original), falls lesbar
          var ov = r[4], starters = null;
          if (ov && ov.length >= STARTER_OFFSET + 12) {
            starters = [0, 4, 8].map(function (k) { return u32(ov, STARTER_OFFSET + k); });
            if (!starters.every(function (s) { return s >= 1 && s <= 493; })) starters = null;
          }
          var wild = null;
          try { wild = r[5] ? readWild(narc(r[5])) : null; } catch (e) { wild = null; }   // ohne wilde Pokémon geht der Rest trotzdem
          // Konter-Finder: Level-Attacken und Entwicklungen, soweit anders als im Original
          var learn = null, evo = null;
          if (base && base.learn && base.evo) {
            learn = changedFrom(learnsets, base.learn);
            try { evo = r[6] ? changedFrom(evolutionsFrom(narc(r[6])), base.evo) : null; } catch (e) { evo = null; }
          }
          return { code: fs.code, trainers: trainers, personal: changed, starters: starters, wild: wild, learn: learn, evo: evo };
        });
    });
  }

  // Alle Tabellen für den Konter-Finder aus einer ROM (tools/build-counter-pt.js baut daraus counter-pt.json)
  function readTables(read) {
    return readFs(read).then(function (fs) {
      return Promise.all([fs.file(FILES.encounters), fs.file(FILES.learnsets), fs.file(FILES.evolutions)]).then(function (r) {
        return { code: fs.code, wild: readWild(narc(r[0])), learn: learnsetsFrom(narc(r[1])), evo: evolutionsFrom(narc(r[2])) };
      });
    });
  }

  // Wie readRom, aber aus einer Datei (Blob) und in einem eigenen Worker: eine kaputte oder manipulierte ROM
  // blockiert so nicht die Seite, und nach 30 s wird abgebrochen. Ohne Worker (z. B. file://) im Hauptthread.
  var TIMEOUT = 30000;
  function blobReader(blob) {
    return function (s, e) { return blob.slice(s, e).arrayBuffer().then(function (b) { return new Uint8Array(b); }); };
  }
  function readRomFile(blob, ids, femaleClasses, basePersonal, base) {
    var worker = null;
    try { if (SELF_URL && typeof Worker === 'function') worker = new Worker(SELF_URL); } catch (e) { worker = null; }
    if (!worker) return readRom(blobReader(blob), ids, femaleClasses, basePersonal, base);
    return new Promise(function (resolve, reject) {
      var timer = setTimeout(function () { worker.terminate(); reject(new Error('timeout')); }, TIMEOUT);
      function done() { clearTimeout(timer); worker.terminate(); }
      worker.onmessage = function (e) {
        done();
        if (e.data && e.data.error != null) reject(new Error(e.data.error));
        else resolve(e.data.result);
      };
      worker.onerror = function (e) {
        // Worker ließ sich nicht starten (z. B. Skript nicht ladbar) → im Hauptthread versuchen
        e.preventDefault();
        done();
        readRom(blobReader(blob), ids, femaleClasses, basePersonal, base).then(resolve, reject);
      };
      worker.postMessage({ blob: blob, ids: ids, femaleClasses: femaleClasses, basePersonal: basePersonal, base: base || null });
    });
  }

  // Als Worker gestartet: Auftrag annehmen, Ergebnis oder Fehlertext zurückschicken
  if (typeof WorkerGlobalScope !== 'undefined' && typeof self !== 'undefined' && self instanceof WorkerGlobalScope) {
    self.onmessage = function (e) {
      var d = e.data;
      readRom(blobReader(d.blob), d.ids, d.femaleClasses, d.basePersonal, d.base).then(
        function (result) { self.postMessage({ result: result }); },
        function (err) { self.postMessage({ error: (err && err.message) || 'error' }); });
    };
  }

  return { readRom: readRom, readRomFile: readRomFile, readTables: readTables,
    _internal: { narc: narc, defaultMoves: defaultMoves, Lcrng: Lcrng, readWild: readWild, evolutionsFrom: evolutionsFrom, changedFrom: changedFrom } };
});
