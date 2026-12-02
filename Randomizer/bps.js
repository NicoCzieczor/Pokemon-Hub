/*
 * BPS-Patches (Format von byuu/Near, wie es auch Floating IPS, RomPatcher.js und Co. lesen) erstellen und anwenden.
 * Damit lässt sich ein gewürfeltes Spiel weitergeben, ohne die ROM selbst zu verschicken: Der Patch enthält nur die
 * Unterschiede zur Original-ROM; wer dieselbe Original-ROM hat, bekommt daraus Byte für Byte dasselbe Spiel.
 *
 * Aufbau: "BPS1", Quellgröße, Zielgröße, Metadaten (Länge + Text), dann Befehle bis 12 Byte vor dem Ende:
 *   SourceRead (0)  n Byte aus der Quelle an derselben Stelle
 *   TargetRead (1)  n Byte stehen im Patch
 *   SourceCopy (2)  n Byte aus der Quelle ab einer relativ angegebenen Stelle
 *   TargetCopy (3)  n Byte aus dem schon geschriebenen Ziel (erzeugen wir nicht, lesen wir aber)
 * Zahlen als „Varint“ (7 Bit je Byte, letztes Byte mit 0x80), am Ende CRC32 von Quelle, Ziel und Patch.
 *
 * Erstellen: Die Quelle wird in 32-Byte-Fenstern (alle 32 Byte) über einen Hash indiziert; im Ziel wird an jeder
 * Stelle nachgesehen. Gleiche Stücke werden nach vorn und hinten verlängert. Weil der Randomizer viele Dateien der
 * ROM nur verschiebt, bleiben vor allem die wirklich neuen Daten übrig (bei Platin etwa 4 MB).
 */
(function (root) {
  'use strict';

  let table = null;
  function crc32(d, start, end) {
    if (!table) {
      table = new Int32Array(256);
      for (let n = 0; n < 256; n++) {
        let c = n;
        for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1;
        table[n] = c;
      }
    }
    let c = -1;
    for (let i = start || 0, e = end == null ? d.length : end; i < e; i++) c = table[(c ^ d[i]) & 0xFF] ^ (c >>> 8);
    return (c ^ -1) >>> 0;
  }

  // Wachsender Puffer für den Patch
  function writer() {
    let buf = new Uint8Array(1 << 20), len = 0;
    const need = n => {
      if (len + n <= buf.length) return;
      let size = buf.length * 2;
      while (size < len + n) size *= 2;
      const b = new Uint8Array(size);
      b.set(buf.subarray(0, len));
      buf = b;
    };
    return {
      byte(v) { need(1); buf[len++] = v; },
      bytes(a) { need(a.length); buf.set(a, len); len += a.length; },
      num(v) {                                    // Varint wie in BPS (mit dem „-1“ je Folgebyte)
        need(10);
        for (;;) {
          const x = v % 128;
          v = Math.floor(v / 128);
          if (v === 0) { buf[len++] = 0x80 | x; break; }
          buf[len++] = x;
          v--;
        }
      },
      u32(v) { need(4); buf[len++] = v & 0xFF; buf[len++] = (v >>> 8) & 0xFF; buf[len++] = (v >>> 16) & 0xFF; buf[len++] = (v >>> 24) & 0xFF; },
      get length() { return len; },
      done() { return buf.slice(0, len); }
    };
  }

  const W = 32, STRIDE = 32, MIN_READ = 8;
  const MUL = 0x01000193;
  // Hash eines Fensters (Polynom, mod 2^32); POW = MUL^(W-1) zum Herausrollen des ersten Bytes
  let POW = 1;
  for (let i = 0; i < W - 1; i++) POW = Math.imul(POW, MUL);
  function hashAt(d, p) {
    let h = 0;
    for (let k = 0; k < W; k++) h = (Math.imul(h, MUL) + d[p + k]) | 0;
    return h;
  }
  const slotOf = (h, mask) => (Math.imul(h, 0x9E3779B1) >>> 0) & mask;

  // Patch von source nach target; meta = Text (z. B. JSON); progress(0..1) wird ab und zu aufgerufen
  function create(source, target, meta, progress) {
    const sLen = source.length, tLen = target.length;
    // Index: Fensteranfang alle STRIDE Byte; gleiche Fenster (z. B. lauter Nullen) nur einmal
    let size = 1 << 16;
    while (size < (sLen / STRIDE) * 2) size *= 2;
    const mask = size - 1, keys = new Int32Array(size), pos = new Int32Array(size).fill(-1);
    for (let p = 0; p + W <= sLen; p += STRIDE) {
      const h = hashAt(source, p);
      let s = slotOf(h, mask);
      for (let probe = 0; probe < 16; probe++, s = (s + 1) & mask) {
        if (pos[s] < 0) { keys[s] = h; pos[s] = p; break; }
        if (keys[s] === h) break;
      }
    }
    const find = (h, i) => {
      let s = slotOf(h, mask);
      for (let probe = 0; probe < 16; probe++, s = (s + 1) & mask) {
        const p = pos[s];
        if (p < 0) return -1;
        if (keys[s] !== h) continue;
        let k = 0;
        while (k < W && source[p + k] === target[i + k]) k++;
        if (k === W) return p;
      }
      return -1;
    };

    const out = writer();
    out.bytes([0x42, 0x50, 0x53, 0x31]);           // "BPS1"
    out.num(sLen); out.num(tLen);
    const m = typeof TextEncoder !== 'undefined' ? new TextEncoder().encode(meta || '') : Uint8Array.from(unescape(encodeURIComponent(meta || '')), c => c.charCodeAt(0));
    out.num(m.length); out.bytes(m);

    let i = 0, lit = 0, srcRel = 0, h = 0, hPos = -2, nextReport = 0;
    const flush = end => {                         // Ziel-Bytes lit..end stehen im Patch
      if (end > lit) { out.num((end - lit - 1) * 4 + 1); out.bytes(target.subarray(lit, end)); }
    };
    while (i < tLen) {
      if (progress && i >= nextReport) { progress(i / tLen); nextReport = i + (1 << 22); }
      // 1. dieselbe Stelle wie in der Quelle?
      if (i < sLen && target[i] === source[i]) {
        let n = 1;
        while (i + n < tLen && i + n < sLen && target[i + n] === source[i + n]) n++;
        if (n >= MIN_READ) {
          flush(i);
          out.num((n - 1) * 4);
          i += n; lit = i;
          continue;
        }
      }
      // 2. irgendwo in der Quelle?
      if (i + W <= tLen) {
        if (hPos === i - 1) h = (Math.imul((h - Math.imul(target[i - 1], POW)) | 0, MUL) + target[i + W - 1]) | 0;
        else h = hashAt(target, i);
        hPos = i;
        const p = find(h, i);
        if (p >= 0) {
          let b = 0;
          while (i - b > lit && p - b > 0 && target[i - b - 1] === source[p - b - 1]) b++;
          let f = W;
          while (i + f < tLen && p + f < sLen && target[i + f] === source[p + f]) f++;
          const start = i - b, from = p - b, n = b + f;
          flush(start);
          if (from === start) out.num((n - 1) * 4);
          else {
            const rel = from - srcRel;
            out.num((n - 1) * 4 + 2);
            out.num(Math.abs(rel) * 2 + (rel < 0 ? 1 : 0));
            srcRel = from + n;
          }
          i = start + n; lit = i;
          continue;
        }
      }
      i++;
    }
    flush(tLen);
    out.u32(crc32(source));
    out.u32(crc32(target));
    const body = out.done();
    const patch = new Uint8Array(body.length + 4);
    patch.set(body);
    const c = crc32(body);
    patch[body.length] = c & 0xFF; patch[body.length + 1] = (c >>> 8) & 0xFF; patch[body.length + 2] = (c >>> 16) & 0xFF; patch[body.length + 3] = c >>> 24;
    if (progress) progress(1);
    return patch;
  }

  // Kopf und Prüfsummen lesen, ohne anzuwenden. Fehler: 'format'
  function info(patch) {
    if (!patch || patch.length < 19 || patch[0] !== 0x42 || patch[1] !== 0x50 || patch[2] !== 0x53 || patch[3] !== 0x31) throw new Error('format');
    let p = 4;
    const num = () => {
      let v = 0, shift = 1;
      for (;;) {
        if (p >= patch.length) throw new Error('format');
        const x = patch[p++];
        v += (x & 0x7F) * shift;
        if (x & 0x80) return v;
        shift *= 128;
        v += shift;
      }
    };
    const sourceSize = num(), targetSize = num(), metaSize = num();
    if (p + metaSize > patch.length - 12) throw new Error('format');
    const mb = patch.subarray(p, p + metaSize);
    const meta = typeof TextDecoder !== 'undefined' ? new TextDecoder().decode(mb) : decodeURIComponent(escape(String.fromCharCode.apply(null, mb)));
    p += metaSize;
    const u32 = o => (patch[o] | (patch[o + 1] << 8) | (patch[o + 2] << 16) | (patch[o + 3] << 24)) >>> 0;
    const e = patch.length;
    return { sourceSize, targetSize, meta, start: p, sourceCrc: u32(e - 12), targetCrc: u32(e - 8), patchCrc: u32(e - 4), num, at: () => p, seek: v => { p = v; } };
  }

  // Patch anwenden → { target, meta }. Fehler: 'format' (kaputt), 'source' (andere Original-ROM), 'target'
  function apply(source, patch) {
    const h = info(patch);
    if (crc32(patch, 0, patch.length - 4) !== h.patchCrc) throw new Error('format');
    if (source.length !== h.sourceSize || crc32(source) !== h.sourceCrc) throw new Error('source');
    const out = new Uint8Array(h.targetSize), end = patch.length - 12;
    let o = 0, srcRel = 0, tgtRel = 0;
    h.seek(h.start);
    while (h.at() < end) {
      const data = h.num(), cmd = data % 4, n = Math.floor(data / 4) + 1;
      if (o + n > out.length) throw new Error('format');
      if (cmd === 0) { out.set(source.subarray(o, o + n), o); o += n; }
      else if (cmd === 1) {
        const p = h.at();
        if (p + n > end) throw new Error('format');
        out.set(patch.subarray(p, p + n), o); h.seek(p + n); o += n;
      } else {
        const d = h.num(), rel = (d % 2 ? -1 : 1) * Math.floor(d / 2);
        if (cmd === 2) {
          srcRel += rel;
          if (srcRel < 0 || srcRel + n > source.length) throw new Error('format');
          out.set(source.subarray(srcRel, srcRel + n), o); srcRel += n; o += n;
        } else {
          tgtRel += rel;
          if (tgtRel < 0 || tgtRel >= o) throw new Error('format');
          for (let k = 0; k < n; k++) out[o++] = out[tgtRel++];
        }
      }
    }
    if (o !== out.length || crc32(out) !== h.targetCrc) throw new Error('target');
    return { target: out, meta: h.meta };
  }

  const api = { create: create, apply: apply, info: info, crc32: crc32 };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.Bps = api;
})(typeof self !== 'undefined' ? self : this);
