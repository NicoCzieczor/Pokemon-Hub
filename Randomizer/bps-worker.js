// Patch erstellen bzw. anwenden (bps.js) im Hintergrund, damit die Seite dabei nicht hängt.
//   { op: 'create', source, target, meta }  → { patch }        (ArrayBuffer; zwischendurch { progress: 0..1 })
//   { op: 'apply', source, patch }          → { target, meta }
//   Fehler → { error: 'format' | 'source' | 'target' | Text }
importScripts('bps.js');
self.onmessage = function (e) {
  var d = e.data;
  try {
    if (d.op === 'create') {
      var p = self.Bps.create(new Uint8Array(d.source), new Uint8Array(d.target), d.meta, function (f) { self.postMessage({ progress: f }); });
      self.postMessage({ patch: p.buffer }, [p.buffer]);
    } else if (d.op === 'apply') {
      var r = self.Bps.apply(new Uint8Array(d.source), new Uint8Array(d.patch));
      self.postMessage({ target: r.target.buffer, meta: r.meta }, [r.target.buffer]);
    } else self.postMessage({ error: 'op' });
  } catch (err) {
    self.postMessage({ error: (err && err.message) || String(err) });
  }
};
