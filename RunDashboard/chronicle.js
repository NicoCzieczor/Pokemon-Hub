/*
 * Chronik und Abschlussbild eines Runs (Knopf „Chronik“ im Run-Dashboard).
 *
 * Die Chronik wird nicht mitgeschrieben, sondern aus dem Run abgeleitet – so bleibt sie richtig, wenn etwas
 * gelöscht, zurückgenommen oder umbenannt wird. app.js merkt sich dafür nur Zeitpunkte:
 *   run.startedAt                       Beginn (neue Runs)
 *   encounter.createdAt / .caughtAt     eingetragen / später gefangen
 *   encounter.diedAt + .deathCp         gestorben, und welcher Kampf da als Nächstes anstand
 *   run.cpAt[i]                         Kampf i geschafft
 *   run.moments[] = { at, text }        von Hand festgehaltene Momente
 *   run.ended = { result, at }          'win' (letzter Kampf geschafft) oder 'lost'
 * Was vor dieser Fassung eingetragen wurde, hat teils keinen Zeitpunkt und steht unter „Ohne Datum“.
 *
 * Oben: build()/summary() ohne Seite (tests/run-chronicle.test.cjs). Unten: Fenster und Bild (Canvas → PNG).
 */
(function (root) {
  'use strict';

  var DAY = 86400000;
  var RANK = { start: 0, catch: 1, miss: 2, boss: 3, death: 4, moment: 5, end: 6 };

  function num(v) { v = Number(v); return isFinite(v) && v > 0 ? v : null; }
  function cpIndex(v, total) { return typeof v === 'number' && v >= 0 && v < total ? v : null; }

  // h: { entries: Kämpfe des Spiels, cpName(i), monName(pokemon), place(ort) }
  function build(run, h) {
    var entries = h.entries || [], list = [];
    var mon = function (p) {
      var o = p && typeof p === 'object' ? p : {};
      return { name: h.monName(p) || '?', sprite: o.sprite || '', id: o.id || null };
    };
    var before = function (cp) { cp = cpIndex(cp, entries.length); return cp === null ? '' : h.cpName(cp); };

    (run.encounters || []).slice().reverse().forEach(function (e) {      // gespeichert: neueste zuerst
      var made = num(e.createdAt), m = mon(e.pokemon), place = h.place(e.place);
      if (e.status === 'failed') list.push({ type: 'miss', at: made, mon: m, place: place });
      if (e.status === 'caught' || e.status === 'dead') {
        list.push({ type: 'catch', at: num(e.caughtAt) || made, mon: m, place: place, method: e.method || 'wild' });
      }
      if (e.status === 'dead') {
        list.push({ type: 'death', at: num(e.diedAt), mon: m, place: place, cause: e.death || '', before: before(e.deathCp), cp: cpIndex(e.deathCp, entries.length) });
      }
    });
    (run.graveyard || []).forEach(function (p) {
      var o = p && typeof p === 'object' ? p : {};
      list.push({ type: 'death', at: num(o.diedAt), mon: mon(p), place: '', cause: '', before: before(o.deathCp), cp: cpIndex(o.deathCp, entries.length) });
    });
    var done = Math.max(0, Math.min(Number(run.checkpoint) || 0, entries.length));
    for (var i = 0; i < done; i++) {
      list.push({ type: 'boss', at: num((run.cpAt || [])[i]), index: i, name: h.cpName(i), cap: entries[i].cap || '', last: i === entries.length - 1 });
    }
    (run.moments || []).forEach(function (m, index) { list.push({ type: 'moment', at: num(m.at), text: String(m.text || ''), index: index }); });
    if (num(run.startedAt)) list.push({ type: 'start', at: num(run.startedAt) });
    if (run.ended) list.push({ type: 'end', at: num(run.ended.at), result: run.ended.result });

    list.forEach(function (e, seq) { e.seq = seq; });
    var dated = list.filter(function (e) { return e.at; }).sort(function (a, b) { return a.at - b.at || RANK[a.type] - RANK[b.type] || a.seq - b.seq; });
    var undated = list.filter(function (e) { return !e.at; }).sort(function (a, b) { return RANK[a.type] - RANK[b.type] || a.seq - b.seq; });
    // „Erster Fang“ / „Erster Verlust“ nur, wenn kein früheres ohne Datum davorliegen kann
    ['catch', 'death'].forEach(function (type) {
      if (undated.some(function (e) { return e.type === type; })) return;
      var first = dated.filter(function (e) { return e.type === type; })[0];
      if (first) first.first = true;
    });
    return { dated: dated, undated: undated };
  }

  function dayNumber(ms) { var d = new Date(ms); return Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / DAY); }

  // Alles fürs Bild und die Kopfzeile. now: Vergleichszeitpunkt für laufende Runs
  function summary(run, h, now) {
    var entries = h.entries || [], ev = build(run, h);
    var times = ev.dated.map(function (e) { return e.at; });
    var from = num(run.startedAt) || (times.length ? times[0] : null);
    var to = run.ended && num(run.ended.at) ? num(run.ended.at) : (now || (times.length ? times[times.length - 1] : null));
    var done = Math.max(0, Math.min(Number(run.checkpoint) || 0, entries.length));
    var all = ev.dated.concat(ev.undated);
    var deaths = all.filter(function (e) { return e.type === 'death'; });
    var bosses = entries.map(function (entry, i) {
      return { name: h.cpName(i), cap: entry.cap || '', done: i < done, at: num((run.cpAt || [])[i]),
        deaths: deaths.filter(function (d) { return d.cp === i; }).length };
    });
    var encs = (run.encounters || []).slice().reverse();
    var mon = function (p) { var o = p && typeof p === 'object' ? p : {}; return { name: h.monName(p) || '?', sprite: o.sprite || '', id: o.id || null }; };
    return {
      from: from, to: to,
      days: from && to && to >= from ? dayNumber(to) - dayNumber(from) + 1 : null,
      result: run.ended ? run.ended.result : null,
      alive: encs.filter(function (e) { return e.status === 'caught'; }).map(function (e) { return { mon: mon(e.pokemon), place: h.place(e.place) }; }),
      fallen: deaths.map(function (d) { return { mon: d.mon, place: d.place, cause: d.cause, before: d.before }; }),
      caught: encs.filter(function (e) { return e.status === 'caught' || e.status === 'dead'; }).length,
      missed: encs.filter(function (e) { return e.status === 'failed'; }).length,
      done: done, total: entries.length, bosses: bosses, events: ev,
    };
  }

  var api = { build: build, summary: summary };
  if (typeof module === 'object' && module.exports) { module.exports = api; return; }
  root.RunChronicle = api;
  if (!root.document) return;

  // ── Fenster ─────────────────────────────────────────────────────────────────
  var doc = root.document;
  var TR = {
    de: {
      title: 'Chronik', tabList: 'Chronik', tabPic: 'Bild', close: 'Schließen',
      running: 'Run läuft', day: 'Tag {n}', since: 'seit {d}', endLabel: 'Run beenden:', won: 'Gewonnen', lost: 'Verloren',
      wonOn: 'Gewonnen am {d}', lostOn: 'Verloren am {d}', reopen: 'Run läuft weiter',
      momentPh: 'Moment festhalten, z. B. „Fast-Wipe gegen den Rivalen“', momentAdd: 'Festhalten', momentDel: 'Moment löschen',
      empty: 'Noch nichts passiert. Trag deinen Starter ein – ab dann schreibt die Chronik mit.',
      undated: 'Ohne Datum', undatedHint: 'Eingetragen, bevor es die Chronik gab.',
      evStart: 'Run gestartet', evCatch: '{mon} gefangen', evStarter: '{mon} als Starter gewählt', evGift: '{mon} bekommen',
      evMiss: '{mon} verpasst', evDeath: '{mon} ist gefallen', evBoss: '{name} besiegt', evWin: 'Run gewonnen', evLost: 'Run verloren',
      cap: 'Level-Cap {n}', beforeBoss: 'vor dem Kampf gegen {name}', firstCatch: 'Erster Fang', firstDeath: 'Erster Verlust',
      making: 'Bild wird erstellt …', failed: 'Das Bild konnte nicht erstellt werden.', save: 'Bild speichern', copy: 'Kopieren', share: 'Teilen',
      copied: 'Kopiert – in Discord mit Strg+V einfügen.', copyFail: 'Kopieren geht in diesem Browser nicht – bitte speichern.',
      picHint: 'Das Bild zeigt den Stand von jetzt. Nach einer Änderung einfach neu öffnen.',
      kWin: 'RUHMESHALLE', kLost: 'RUN VERLOREN', kRun: 'ZWISCHENSTAND', fights: 'KÄMPFE',
      sCaught: 'GEFANGEN', sAlive: 'AM LEBEN', sFallen: 'GEFALLEN', sMissed: 'VERPASST',
      hWin: 'DIE SIEGER', hLost: 'DIE ÜBERLEBENDEN', hRun: 'NOCH DABEI', hFallen: 'IN ERINNERUNG', hPath: 'DER WEG', hMoments: 'MOMENTE',
      nobody: 'Niemand hat überlebt.', noneYet: 'Noch kein Pokémon gefangen.', more: '+ {n} weitere',
      pathLegend: '† = Verluste auf dem Weg zu diesem Kampf', days: '{n} Tage', day1: '1 Tag',
      mFirstCatch: 'Erster Fang: {mon}', mFirstDeath: 'Erster Verlust: {mon}', footer: 'Pokémon Hub · Run-Dashboard',
    },
    en: {
      title: 'Chronicle', tabList: 'Chronicle', tabPic: 'Picture', close: 'Close',
      running: 'Run in progress', day: 'Day {n}', since: 'since {d}', endLabel: 'End run:', won: 'Won', lost: 'Lost',
      wonOn: 'Won on {d}', lostOn: 'Lost on {d}', reopen: 'Run continues',
      momentPh: 'Capture a moment, e.g. “near wipe against the rival”', momentAdd: 'Capture', momentDel: 'Delete moment',
      empty: 'Nothing has happened yet. Add your starter – the chronicle keeps track from then on.',
      undated: 'No date', undatedHint: 'Entered before the chronicle existed.',
      evStart: 'Run started', evCatch: '{mon} caught', evStarter: '{mon} chosen as starter', evGift: '{mon} received',
      evMiss: '{mon} missed', evDeath: '{mon} has fallen', evBoss: '{name} defeated', evWin: 'Run won', evLost: 'Run lost',
      cap: 'Level cap {n}', beforeBoss: 'before the battle against {name}', firstCatch: 'First catch', firstDeath: 'First loss',
      making: 'Creating picture …', failed: 'The picture could not be created.', save: 'Save picture', copy: 'Copy', share: 'Share',
      copied: 'Copied – paste into Discord with Ctrl+V.', copyFail: 'Copying is not possible in this browser – please save.',
      picHint: 'The picture shows the current state. Reopen it after a change.',
      kWin: 'HALL OF FAME', kLost: 'RUN LOST', kRun: 'PROGRESS', fights: 'BATTLES',
      sCaught: 'CAUGHT', sAlive: 'ALIVE', sFallen: 'FALLEN', sMissed: 'MISSED',
      hWin: 'THE WINNERS', hLost: 'THE SURVIVORS', hRun: 'STILL STANDING', hFallen: 'IN MEMORY', hPath: 'THE JOURNEY', hMoments: 'MOMENTS',
      nobody: 'Nobody survived.', noneYet: 'No Pokémon caught yet.', more: '+ {n} more',
      pathLegend: '† = losses on the way to this battle', days: '{n} days', day1: '1 day',
      mFirstCatch: 'First catch: {mon}', mFirstDeath: 'First loss: {mon}', footer: 'Pokémon Hub · Run Dashboard',
    },
  };
  function L() { return TR[root.LANG] || TR.de; }
  function fill(text, vars) { return text.replace(/\{(\w+)\}/g, function (_, k) { return vars[k] === undefined ? '' : vars[k]; }); }
  function esc(v) { return String(v).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function locale() { return root.LANG === 'en' ? 'en-GB' : 'de-DE'; }
  function fmtDate(ms) { return new Date(ms).toLocaleDateString(locale(), { day: '2-digit', month: '2-digit', year: 'numeric' }); }
  function fmtShort(ms) { return new Date(ms).toLocaleDateString(locale(), { day: '2-digit', month: '2-digit' }); }
  function fmtDay(ms) { return new Date(ms).toLocaleDateString(locale(), { weekday: 'long', day: '2-digit', month: '2-digit', year: 'numeric' }); }
  function fmtTime(ms) { return new Date(ms).toLocaleTimeString(locale(), { hour: '2-digit', minute: '2-digit' }); }

  /* global state, LEVEL_CAPS, checkpointNameLabel, pokemonDisplayName, locationLabel, gameLabel, GAME_COVERS, save, allRuns, renderRunSelect */
  function helpers() {
    var entries = (LEVEL_CAPS[state.game] || {}).entries || [];
    return {
      entries: entries,
      cpName: function (i) { return checkpointNameLabel(entries[i], i); },
      monName: pokemonDisplayName,
      place: function (p) { return p ? locationLabel(p) : ''; },
    };
  }

  // Ein Ereignis als Text: { main (mit {mon}/{name} fett), sub }
  function eventText(e) {
    var l = L(), sub = [];
    if (e.type === 'start') return { main: l.evStart, bold: '', sub: gameLabel(state.game) };
    if (e.type === 'end') return { main: e.result === 'win' ? l.evWin : l.evLost, bold: '', sub: '' };
    if (e.type === 'moment') return { main: '„' + e.text + '“', bold: '', sub: '' };
    if (e.type === 'boss') return { main: l.evBoss, bold: e.name, sub: e.cap ? fill(l.cap, { n: e.cap }) : '' };
    if (e.type === 'catch') {
      var key = e.method === 'starter' ? 'evStarter' : (e.method === 'gift' || e.method === 'trade') ? 'evGift' : 'evCatch';
      return { main: l[key], bold: e.mon.name, sub: e.method === 'starter' ? '' : e.place };
    }
    if (e.type === 'miss') return { main: l.evMiss, bold: e.mon.name, sub: e.place };
    if (e.cause) sub.push(e.cause);
    if (e.before) sub.push(fill(l.beforeBoss, { name: e.before }));
    return { main: l.evDeath, bold: e.mon.name, sub: sub.join(' · ') };
  }
  function plain(e) { var x = eventText(e); return fill(x.main, { mon: x.bold, name: x.bold }); }

  var el = null, tab = 'list', picUrl = '', picBlob = null, picJob = 0, lastFocus = null;

  function ensure() {
    if (el) return;
    el = doc.createElement('div');
    el.className = 'chron';
    el.hidden = true;
    el.innerHTML =
      '<div class="chron-overlay" data-chron-close></div>' +
      '<div class="chron-dialog" role="dialog" aria-modal="true" aria-labelledby="chron-title">' +
        '<div class="chron-head">' +
          '<h2 id="chron-title"></h2>' +
          '<div class="chron-tabs" role="tablist">' +
            '<button type="button" role="tab" data-chron-tab="list"></button>' +
            '<button type="button" role="tab" data-chron-tab="pic"></button>' +
          '</div>' +
          '<button type="button" class="icon-btn chron-close" data-chron-close>&#215;</button>' +
        '</div>' +
        '<div class="chron-state"></div>' +
        '<div class="chron-pane" data-chron-pane="list">' +
          '<form class="chron-add"><input type="text" maxlength="120" autocomplete="off"><button class="btn" type="submit"></button></form>' +
          '<div class="chron-list"></div>' +
        '</div>' +
        '<div class="chron-pane" data-chron-pane="pic">' +
          '<div class="chron-pic"></div>' +
          '<div class="chron-pic-actions">' +
            '<button type="button" class="btn btn-primary" data-chron-do="save"></button>' +
            '<button type="button" class="btn" data-chron-do="copy"></button>' +
            '<button type="button" class="btn" data-chron-do="share" hidden></button>' +
            '<span class="chron-msg" role="status" aria-live="polite"></span>' +
          '</div>' +
        '</div>' +
      '</div>';
    doc.body.appendChild(el);

    el.addEventListener('click', function (ev) {
      var t = ev.target;
      if (t.closest('[data-chron-close]')) return close();
      var tb = t.closest('[data-chron-tab]');
      if (tb) return show(tb.dataset.chronTab);
      var end = t.closest('[data-chron-end]');
      if (end) {
        state.ended = end.dataset.chronEnd === 'open' ? null : { result: end.dataset.chronEnd, at: Date.now() };
        save();
        if (typeof renderRunSelect === 'function') renderRunSelect();     // Abzeichen an der Run-Leiste
        return render();
      }
      var del = t.closest('[data-chron-del]');
      if (del) {
        state.moments.splice(Number(del.dataset.chronDel), 1);
        save();
        return render();
      }
      var act = t.closest('[data-chron-do]');
      if (act) return picAction(act.dataset.chronDo);
    });
    el.querySelector('.chron-add').addEventListener('submit', function (ev) {
      ev.preventDefault();
      var input = el.querySelector('.chron-add input'), text = input.value.trim();
      if (!text) return;
      state.moments.push({ at: Date.now(), text: text });
      input.value = '';
      save();
      render();
    });
    doc.addEventListener('keydown', function (ev) { if (ev.key === 'Escape' && el && !el.hidden) close(); });
    doc.addEventListener('langchange', function () { if (el && !el.hidden) render(); });
  }

  function open(which) {
    if (!allRuns.length) return;
    ensure();
    lastFocus = doc.activeElement;
    el.hidden = false;
    doc.documentElement.classList.add('chron-open-page');
    show(which || 'list');
    el.querySelector('.chron-close').focus();
  }
  function close() {
    el.hidden = true;
    doc.documentElement.classList.remove('chron-open-page');
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }
  function show(which) { tab = which === 'pic' ? 'pic' : 'list'; render(); }

  function render() {
    var l = L(), h = helpers(), sum = summary(state, h, Date.now());
    el.querySelector('#chron-title').textContent = state.runName || gameLabel(state.game);
    el.querySelector('[data-chron-close].icon-btn').title = l.close;
    el.querySelectorAll('[data-chron-tab]').forEach(function (b) {
      b.textContent = b.dataset.chronTab === 'pic' ? l.tabPic : l.tabList;
      b.classList.toggle('is-active', b.dataset.chronTab === tab);
      b.setAttribute('aria-selected', String(b.dataset.chronTab === tab));
    });
    el.querySelectorAll('[data-chron-pane]').forEach(function (p) { p.hidden = p.dataset.chronPane !== tab; });

    // Zustand: läuft (mit „Run beenden“) oder beendet (mit „läuft weiter“)
    var st = el.querySelector('.chron-state');
    if (state.ended) {
      st.className = 'chron-state is-' + state.ended.result;
      st.innerHTML = '<b>' + esc(fill(state.ended.result === 'win' ? l.wonOn : l.lostOn, { d: fmtDate(state.ended.at || Date.now()) })) + '</b>' +
        '<button type="button" class="btn" data-chron-end="open">' + esc(l.reopen) + '</button>';
    } else {
      st.className = 'chron-state';
      var info = [l.running];
      if (sum.days) info.push(fill(l.day, { n: sum.days }));
      if (sum.from) info.push(fill(l.since, { d: fmtDate(sum.from) }));
      st.innerHTML = '<b>' + esc(info.join(' · ')) + '</b><span class="chron-end"><span>' + esc(l.endLabel) + '</span>' +
        '<button type="button" class="btn" data-chron-end="win">' + esc(l.won) + '</button>' +
        '<button type="button" class="btn" data-chron-end="lost">' + esc(l.lost) + '</button></span>';
    }

    var add = el.querySelector('.chron-add');
    add.querySelector('input').placeholder = l.momentPh;
    add.querySelector('button').textContent = l.momentAdd;
    if (tab === 'list') renderList(sum.events); else renderPic(sum);
  }

  function row(e) {
    var l = L(), x = eventText(e);
    var main = esc(x.main).replace(/\{(mon|name)\}/, '<b>' + esc(x.bold) + '</b>');
    var tag = e.first ? '<span class="chron-tag">' + esc(e.type === 'catch' ? l.firstCatch : l.firstDeath) + '</span>' : '';
    var sprite = e.mon && e.mon.sprite ? '<img src="' + esc(e.mon.sprite) + '" alt="" loading="lazy">' : '<span class="chron-noimg"></span>';
    return '<li class="chron-ev is-' + e.type + (e.result ? ' is-' + e.result : '') + '">' +
      '<time>' + (e.at ? esc(fmtTime(e.at)) : '') + '</time>' +
      '<span class="chron-dot" aria-hidden="true"></span>' + sprite +
      '<span class="chron-txt"><span>' + main + tag + '</span>' + (x.sub ? '<small>' + esc(x.sub) + '</small>' : '') + '</span>' +
      (e.type === 'moment' ? '<button type="button" class="icon-btn chron-del" data-chron-del="' + e.index + '" title="' + esc(l.momentDel) + '" aria-label="' + esc(l.momentDel) + '">&#215;</button>' : '') +
      '</li>';
  }

  function renderList(ev) {
    var l = L(), box = el.querySelector('.chron-list'), html = '', day = null;
    if (!ev.dated.length && !ev.undated.length) { box.innerHTML = '<p class="chron-empty">' + esc(l.empty) + '</p>'; return; }
    ev.dated.forEach(function (e) {
      var d = dayNumber(e.at);
      if (d !== day) { html += (day === null ? '' : '</ol>') + '<h3>' + esc(fmtDay(e.at)) + '</h3><ol>'; day = d; }
      html += row(e);
    });
    if (day !== null) html += '</ol>';
    if (ev.undated.length) html += '<h3>' + esc(l.undated) + ' <small>' + esc(l.undatedHint) + '</small></h3><ol>' + ev.undated.map(row).join('') + '</ol>';
    box.innerHTML = html;
    box.scrollTop = box.scrollHeight;                                   // das Neueste steht unten
  }

  // ── Bild ────────────────────────────────────────────────────────────────────
  function renderPic(sum) {
    var l = L(), box = el.querySelector('.chron-pic'), job = ++picJob;
    setMsg('');
    box.innerHTML = '<p class="chron-empty">' + esc(l.making) + '</p>';
    el.querySelector('[data-chron-do="save"]').textContent = l.save;
    el.querySelector('[data-chron-do="copy"]').textContent = l.copy;
    var shareBtn = el.querySelector('[data-chron-do="share"]');
    shareBtn.textContent = l.share;
    shareBtn.hidden = true;
    picBlob = null;
    makePicture(sum).then(function (blob) {
      if (job !== picJob) return;
      if (picUrl) URL.revokeObjectURL(picUrl);
      picBlob = blob;
      picUrl = URL.createObjectURL(blob);
      box.innerHTML = '<img src="' + picUrl + '" alt=""><p class="chron-hint">' + esc(l.picHint) + '</p>';
      try {
        var file = new File([blob], fileName(), { type: 'image/png' });
        shareBtn.hidden = !(root.navigator.canShare && root.navigator.canShare({ files: [file] }));
      } catch (e) { shareBtn.hidden = true; }
    }).catch(function (err) {
      if (job !== picJob) return;
      console.error('Chronik-Bild:', err);
      box.innerHTML = '<p class="chron-empty">' + esc(l.failed) + '</p>';
    });
  }
  function setMsg(text) { el.querySelector('.chron-msg').textContent = text; }
  function fileName() {
    var name = (state.runName || gameLabel(state.game) || 'Run').replace(/[^\wäöüÄÖÜß -]+/g, '').trim().replace(/\s+/g, '-') || 'Run';
    return 'Run-' + name + '.png';
  }
  function picAction(what) {
    var l = L();
    if (!picBlob) return;
    if (what === 'save') {
      var a = doc.createElement('a');
      a.href = picUrl;
      a.download = fileName();
      doc.body.appendChild(a);
      a.click();
      a.remove();
    } else if (what === 'copy') {
      try {
        root.navigator.clipboard.write([new root.ClipboardItem({ 'image/png': picBlob })])
          .then(function () { setMsg(l.copied); }, function () { setMsg(l.copyFail); });
      } catch (e) { setMsg(l.copyFail); }
    } else if (what === 'share') {
      root.navigator.share({ files: [new File([picBlob], fileName(), { type: 'image/png' })], title: state.runName || gameLabel(state.game) }).catch(function () {});
    }
  }

  var W = 1200, PAD = 64, INNER = W - PAD * 2;
  var FONT = "'Segoe UI', system-ui, -apple-system, 'Helvetica Neue', Arial, sans-serif";
  // Das Bild hat eigene feste Farben – es soll bei jedem Theme und bei jedem Empfänger gleich aussehen
  var MOODS = {
    win:  { top: '#2a1f55', bottom: '#0b0a1c', glow: '255,204,72',  acc: '#ffd04a', soft: '#fff0b8', card: 'rgba(255,208,74,0.075)', line: 'rgba(255,208,74,0.34)' },
    lost: { top: '#262a3d', bottom: '#0a0b12', glow: '150,160,205', acc: '#b9c2e6', soft: '#e3e7f7', card: 'rgba(255,255,255,0.05)',  line: 'rgba(255,255,255,0.16)' },
    run:  { top: '#182162', bottom: '#0a0c24', glow: '87,210,255',  acc: '#ffda08', soft: '#fff3a6', card: 'rgba(255,255,255,0.055)', line: 'rgba(255,255,255,0.15)' },
  };
  var TEXT = '#f2f5ff', MUTED = '#a4abc9', RED = '#ff9b8e', GREEN = '#8ff0a4';

  function loadImg(url, cors) {
    return new Promise(function (res) {
      if (!url) return res(null);
      var im = new Image();
      if (cors) im.crossOrigin = 'anonymous';
      im.onload = function () { res(im); };
      im.onerror = function () { res(null); };
      im.src = url;
    });
  }
  // Sprite ohne den leeren Rand, dazu eine graue Fassung für die Gefallenen
  function loadSprite(mon) {
    var url = mon.sprite;
    return loadImg(url, true).then(function (im) {
      // Liegt das Bild ohne Freigabe im Zwischenspeicher, klappt ein frischer Abruf mit anderer Adresse
      return im || loadImg(url + (url.indexOf('?') < 0 ? '?' : '&') + 'chron=1', true);
    }).then(function (im) {
      if (!im) return null;
      try {
        var c = doc.createElement('canvas');
        c.width = im.naturalWidth; c.height = im.naturalHeight;
        var x = c.getContext('2d');
        x.drawImage(im, 0, 0);
        var d = x.getImageData(0, 0, c.width, c.height), p = d.data;
        var x0 = c.width, y0 = c.height, x1 = -1, y1 = -1;
        for (var yy = 0; yy < c.height; yy++) for (var xx = 0; xx < c.width; xx++) {
          if (p[(yy * c.width + xx) * 4 + 3] > 12) { if (xx < x0) x0 = xx; if (xx > x1) x1 = xx; if (yy < y0) y0 = yy; if (yy > y1) y1 = yy; }
        }
        if (x1 < 0) return null;
        var w = x1 - x0 + 1, hh = y1 - y0 + 1;
        var cut = doc.createElement('canvas'); cut.width = w; cut.height = hh;
        cut.getContext('2d').putImageData(x.getImageData(x0, y0, w, hh), 0, 0);
        var grey = doc.createElement('canvas'); grey.width = w; grey.height = hh;
        var g = x.getImageData(x0, y0, w, hh), q = g.data;
        for (var i = 0; i < q.length; i += 4) { var v = (q[i] * 0.3 + q[i + 1] * 0.59 + q[i + 2] * 0.11) * 0.8 + 18; q[i] = v * 0.94; q[i + 1] = v * 0.97; q[i + 2] = v * 1.08; }
        grey.getContext('2d').putImageData(g, 0, 0);
        // Pixelgrafik (bis Gen 5, 96 px) wird hart vergrößert, alles andere weich
        return { cut: cut, grey: grey, w: w, h: hh, pixel: im.naturalWidth <= 96 && (!mon.id || mon.id <= 649) };
      } catch (e) { return null; }
    });
  }

  function makePicture(sum) {
    var mons = sum.alive.concat(sum.fallen).map(function (x) { return x.mon; });
    var urls = {};
    mons.forEach(function (m) { if (m.sprite && !urls[m.sprite]) urls[m.sprite] = loadSprite(m); });
    var keys = Object.keys(urls);
    var covers = (GAME_COVERS[state.game] || []).slice(0, 2);
    return Promise.all([Promise.all(keys.map(function (k) { return urls[k]; })), Promise.all(covers.map(function (c) { return loadImg(c, false); }))]).then(function (r) {
      var sprites = {};
      keys.forEach(function (k, i) { sprites[k] = r[0][i]; });
      var assets = { sprites: sprites, covers: r[1].filter(Boolean) };
      var probe = doc.createElement('canvas'); probe.width = probe.height = 4;
      var height = paint(probe.getContext('2d'), sum, assets, 0);          // erster Durchgang misst nur
      var canvas = doc.createElement('canvas');
      canvas.width = W; canvas.height = height;
      paint(canvas.getContext('2d'), sum, assets, height);
      return new Promise(function (res, rej) { canvas.toBlob(function (b) { b ? res(b) : rej(new Error('toBlob')); }, 'image/png'); });
    });
  }

  function font(weight, size) { return weight + ' ' + size + 'px ' + FONT; }
  function rr(c, x, y, w, h, r) {
    var tl = r.tl === undefined ? r : r.tl, tr = r.tr === undefined ? r : r.tr, br = r.br === undefined ? r : r.br, bl = r.bl === undefined ? r : r.bl;
    c.beginPath();
    c.moveTo(x + tl, y);
    c.lineTo(x + w - tr, y); c.arcTo(x + w, y, x + w, y + tr, tr);
    c.lineTo(x + w, y + h - br); c.arcTo(x + w, y + h, x + w - br, y + h, br);
    c.lineTo(x + bl, y + h); c.arcTo(x, y + h, x, y + h - bl, bl);
    c.lineTo(x, y + tl); c.arcTo(x, y, x + tl, y, tl);
    c.closePath();
  }
  function fit(c, text, max) {
    text = String(text);
    if (c.measureText(text).width <= max) return text;
    while (text.length > 1 && c.measureText(text + '…').width > max) text = text.slice(0, -1);
    return text.replace(/\s+$/, '') + '…';
  }
  // Gesperrte Großbuchstaben (letterSpacing gibt es im Canvas nicht überall)
  function spaced(c, text, x, y, gap, align) {
    var chars = Array.from(String(text)), width = 0;
    chars.forEach(function (ch) { width += c.measureText(ch).width + gap; });
    width -= gap;
    var cx = align === 'center' ? x - width / 2 : align === 'right' ? x - width : x;
    var keep = c.textAlign;
    c.textAlign = 'left';
    chars.forEach(function (ch) { c.fillText(ch, cx, y); cx += c.measureText(ch).width + gap; });
    c.textAlign = keep;
    return width;
  }
  function wrap(c, text, max, lines) {
    var words = String(text).split(/\s+/), out = [], cur = '';
    words.forEach(function (w) {
      var next = cur ? cur + ' ' + w : w;
      if (c.measureText(next).width <= max || !cur) cur = next; else { out.push(cur); cur = w; }
    });
    if (cur) out.push(cur);
    if (out.length > lines) { out = out.slice(0, lines); out[lines - 1] = fit(c, out[lines - 1] + ' …', max); }
    return out.map(function (line) { return fit(c, line, max); });
  }
  function rand(seed) { var s = seed >>> 0 || 1; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
  function hash(text) { var hsh = 2166136261; for (var i = 0; i < text.length; i++) hsh = Math.imul(hsh ^ text.charCodeAt(i), 16777619); return hsh >>> 0; }

  function drawSprite(c, a, cx, bottom, maxW, maxH, grey) {
    if (!a) {                                                             // kein Bild: schlichter Pokéball
      var r = Math.min(maxW, maxH) * 0.24, cy = bottom - r - 6;
      c.save(); c.strokeStyle = 'rgba(255,255,255,0.28)'; c.lineWidth = 3;
      c.beginPath(); c.arc(cx, cy, r, 0, Math.PI * 2); c.moveTo(cx - r, cy); c.lineTo(cx + r, cy); c.stroke();
      c.beginPath(); c.arc(cx, cy, r * 0.3, 0, Math.PI * 2); c.fillStyle = '#1a1c3a'; c.fill(); c.stroke();
      c.restore();
      return;
    }
    var s = Math.min(maxW / a.w, maxH / a.h);
    if (a.pixel) s = s >= 3 ? 3 : s >= 2 ? 2 : s >= 1.5 ? 1.5 : s >= 1 ? 1 : s; else s = Math.min(s, 1.7);
    var w = Math.round(a.w * s), h = Math.round(a.h * s);
    c.save();
    c.fillStyle = 'rgba(0,0,0,0.32)';
    c.beginPath(); c.ellipse(cx, bottom - 2, w * 0.36, Math.max(4, w * 0.07), 0, 0, Math.PI * 2); c.fill();
    c.imageSmoothingEnabled = !a.pixel;
    c.imageSmoothingQuality = 'high';
    if (grey) c.globalAlpha = 0.9;
    c.drawImage(grey ? a.grey : a.cut, Math.round(cx - w / 2), Math.round(bottom - h), w, h);
    c.restore();
  }

  function sectionTitle(c, m, text, y, count) {
    c.font = font(800, 20);
    c.fillStyle = m.acc;
    c.textBaseline = 'alphabetic';
    var w = spaced(c, text, PAD, y + 20, 4);
    if (count !== undefined) { c.font = font(700, 20); c.fillStyle = MUTED; c.fillText(String(count), PAD + w + 16, y + 20); w += 16 + c.measureText(String(count)).width; }
    c.fillStyle = m.line;
    c.fillRect(PAD + w + 20, y + 12, INNER - w - 20, 2);
    return y + 52;
  }

  // Raster aus Karten; gibt das neue y zurück. tomb: Grabstein-Form und graue Sprites
  function grid(c, m, items, y, tomb, l) {
    var n = items.length, compact = n > 12, cols = compact ? 8 : 6, gap = 14;
    var cw = (INNER - gap * (cols - 1)) / cols, ch = compact ? 152 : (tomb ? 224 : 206);
    var max = compact ? 32 : 12, shown = items.slice(0, n > max ? max - 1 : max), rest = n - shown.length;
    var cells = shown.length + (rest ? 1 : 0);
    for (var i = 0; i < cells; i++) {
      var rowIndex = Math.floor(i / cols), inRow = Math.min(cols, cells - rowIndex * cols);
      var rowW = inRow * cw + (inRow - 1) * gap;
      var x = PAD + (INNER - rowW) / 2 + (i % cols) * (cw + gap), top = y + rowIndex * (ch + gap);
      rr(c, x, top, cw, ch, tomb ? { tl: cw * 0.42, tr: cw * 0.42, br: 10, bl: 10 } : 18);
      c.fillStyle = tomb ? 'rgba(255,255,255,0.045)' : m.card; c.fill();
      c.lineWidth = 1.5; c.strokeStyle = tomb ? 'rgba(255,255,255,0.15)' : m.line; c.stroke();
      c.textAlign = 'center';
      if (i >= shown.length) {
        c.font = font(800, compact ? 20 : 26); c.fillStyle = MUTED;
        c.fillText(fill(l.more, { n: rest }), x + cw / 2, top + ch / 2 + 8);
        continue;
      }
      var it = items[i], a = assets_.sprites[it.mon.sprite];
      var spriteBottom = top + (compact ? 104 : 140);
      drawSprite(c, a, x + cw / 2, spriteBottom, cw - 14, compact ? 84 : 116, tomb);
      c.font = font(800, compact ? 16 : 21); c.fillStyle = tomb ? '#dfe3f4' : TEXT;
      c.fillText(fit(c, it.mon.name, cw - 14), x + cw / 2, top + (compact ? 130 : 170));
      if (!compact) {
        c.font = font(600, 15); c.fillStyle = MUTED;
        if (tomb) {
          var lines = [];
          if (it.cause) lines.push('† ' + it.cause);
          if (it.place) lines.push(it.place); else if (it.before && lines.length < 2) lines.push(fill(l.beforeBoss, { name: it.before }));
          if (!lines.length) lines.push('†');
          lines.slice(0, 2).forEach(function (line, k) {
            c.fillStyle = k === 0 && it.cause ? RED : MUTED;
            c.fillText(fit(c, line, cw - 16), x + cw / 2, top + 192 + k * 19);
          });
        } else if (it.place) {
          c.fillText(fit(c, it.place, cw - 16), x + cw / 2, top + 192);
        }
      }
    }
    c.textAlign = 'left';
    return y + Math.ceil(cells / cols) * (ch + gap) - gap;
  }
  var assets_ = null;

  // Zeichnet das ganze Bild und gibt die Höhe zurück. height = 0: nur messen (kein Hintergrund)
  function paint(c, sum, assets, height) {
    var l = L(), mood = sum.result === 'win' ? 'win' : sum.result === 'lost' ? 'lost' : 'run', m = MOODS[mood];
    assets_ = assets;
    c.textBaseline = 'alphabetic';
    c.textAlign = 'left';

    if (height) {
      var bg = c.createLinearGradient(0, 0, 0, height);
      bg.addColorStop(0, m.top); bg.addColorStop(Math.min(0.75, 620 / height), m.bottom); bg.addColorStop(1, m.bottom);
      c.fillStyle = bg; c.fillRect(0, 0, W, height);
      var glow = c.createRadialGradient(W / 2, -60, 0, W / 2, -60, 760);
      glow.addColorStop(0, 'rgba(' + m.glow + ',0.30)'); glow.addColorStop(1, 'rgba(' + m.glow + ',0)');
      c.fillStyle = glow; c.fillRect(0, 0, W, 760);
      var rnd = rand(hash((state.runName || '') + state.game));
      if (mood === 'win') {                                                // Lichtstrahlen und Goldflitter
        for (var k = 0; k < 9; k++) {
          var ang = Math.PI / 2 + (k - 4) * 0.21, spread = 0.055;
          c.beginPath(); c.moveTo(W / 2, -90);
          c.lineTo(W / 2 + Math.cos(ang - spread) * 1500, -90 + Math.sin(ang - spread) * 1500);
          c.lineTo(W / 2 + Math.cos(ang + spread) * 1500, -90 + Math.sin(ang + spread) * 1500);
          c.closePath();
          var ray = c.createLinearGradient(0, 0, 0, 900);
          ray.addColorStop(0, 'rgba(255,224,130,0.085)'); ray.addColorStop(1, 'rgba(255,224,130,0)');
          c.fillStyle = ray; c.fill();
        }
        for (var f = 0; f < 70; f++) {
          var fx = rnd() * W, fy = rnd() * 330, fs = 3 + rnd() * 6;
          c.save(); c.translate(fx, fy); c.rotate(rnd() * Math.PI);
          c.fillStyle = 'rgba(' + (rnd() > 0.5 ? '255,214,90' : '255,244,200') + ',' + (0.18 + rnd() * 0.5).toFixed(2) + ')';
          c.fillRect(-fs / 2, -fs / 4, fs, fs / 2); c.restore();
        }
      } else {
        for (var sI = 0; sI < 110; sI++) {
          c.fillStyle = 'rgba(255,255,255,' + (0.05 + rnd() * 0.3).toFixed(2) + ')';
          c.beginPath(); c.arc(rnd() * W, rnd() * Math.min(height, 520), 0.6 + rnd() * 1.5, 0, Math.PI * 2); c.fill();
        }
      }
      rr(c, 18, 18, W - 36, height - 36, 26);
      c.lineWidth = 2; c.strokeStyle = m.line; c.stroke();
    }

    // Kopf: Spielhüllen, Name, Zeitraum, Fortschrittsring
    var y = 64, coverH = 196, x = PAD;
    assets.covers.forEach(function (im, i) {
      var cwid = Math.round(coverH * im.naturalWidth / im.naturalHeight), cx = x + (i ? Math.round(cwid * 0.42) : 0), cy = y + (i ? 10 : 0);
      c.save();
      c.shadowColor = 'rgba(0,0,0,0.55)'; c.shadowBlur = 26; c.shadowOffsetY = 10;
      rr(c, cx, cy, cwid, coverH, 10); c.fillStyle = '#000'; c.fill();
      c.restore();
      c.save(); rr(c, cx, cy, cwid, coverH, 10); c.clip(); c.imageSmoothingQuality = 'high'; c.drawImage(im, cx, cy, cwid, coverH); c.restore();
      if (i === assets.covers.length - 1) x = cx + cwid + 40;
    });
    var ringR = 78, ringX = W - PAD - ringR - 8, ringY = y + coverH / 2 + 4;
    var textMax = ringX - ringR - 36 - x;
    c.font = font(800, 21); c.fillStyle = m.acc;
    spaced(c, mood === 'win' ? l.kWin : mood === 'lost' ? l.kLost : l.kRun, x, y + 34, 5);
    var title = state.runName || gameLabel(state.game), size = 68;
    do { c.font = font(800, size); size -= 2; } while (size > 34 && c.measureText(title).width > textMax);
    c.fillStyle = TEXT;
    c.fillText(fit(c, title, textMax), x, y + 110);
    c.font = font(600, 26); c.fillStyle = m.soft;
    c.fillText(fit(c, gameLabel(state.game), textMax), x, y + 152);
    var when = '';
    if (sum.from) {
      when = fmtDate(sum.from) + (sum.to && dayNumber(sum.to) !== dayNumber(sum.from) ? ' – ' + fmtDate(sum.to) : '');
      if (sum.days) when += '  ·  ' + (sum.days === 1 ? l.day1 : fill(l.days, { n: sum.days }));
    }
    c.font = font(500, 22); c.fillStyle = MUTED;
    if (when) c.fillText(fit(c, when, textMax), x, y + 188);

    c.lineWidth = 13; c.lineCap = 'round';
    c.strokeStyle = 'rgba(255,255,255,0.11)';
    c.beginPath(); c.arc(ringX, ringY, ringR, 0, Math.PI * 2); c.stroke();
    if (sum.total && sum.done) {
      c.strokeStyle = mood === 'lost' ? RED : m.acc;
      c.beginPath(); c.arc(ringX, ringY, ringR, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * sum.done / sum.total); c.stroke();
    }
    c.textAlign = 'center';
    c.font = font(800, 44); c.fillStyle = TEXT;
    c.fillText(sum.done + '/' + sum.total, ringX, ringY + 10);
    c.font = font(700, 14); c.fillStyle = MUTED;
    spaced(c, l.fights, ringX, ringY + 36, 3, 'center');
    if (mood === 'win') {                                                 // Krone über dem Ring
      var kx = ringX, ky = ringY - ringR - 30;
      c.fillStyle = m.acc;
      c.beginPath(); c.moveTo(kx - 30, ky + 26); c.lineTo(kx - 34, ky); c.lineTo(kx - 15, ky + 13); c.lineTo(kx, ky - 8); c.lineTo(kx + 15, ky + 13); c.lineTo(kx + 34, ky); c.lineTo(kx + 30, ky + 26); c.closePath(); c.fill();
    }
    c.textAlign = 'left';
    y += coverH + 44;

    // Vier Zahlen
    var tiles = [[sum.caught, l.sCaught, GREEN], [sum.alive.length, l.sAlive, m.acc], [sum.fallen.length, l.sFallen, RED], [sum.missed, l.sMissed, MUTED]];
    var tg = 18, tw = (INNER - tg * 3) / 4, th = 104;
    tiles.forEach(function (tile, i) {
      var tx = PAD + i * (tw + tg);
      rr(c, tx, y, tw, th, 18); c.fillStyle = 'rgba(255,255,255,0.05)'; c.fill();
      c.lineWidth = 1.5; c.strokeStyle = 'rgba(255,255,255,0.1)'; c.stroke();
      c.font = font(800, 48); c.fillStyle = TEXT;
      c.fillText(String(tile[0]), tx + 24, y + 66);
      var numW = c.measureText(String(tile[0])).width;
      c.fillStyle = tile[2]; c.beginPath(); c.arc(tx + 24 + numW + 18, y + 50, 6, 0, Math.PI * 2); c.fill();
      c.font = font(700, 15); c.fillStyle = MUTED;
      spaced(c, tile[1], tx + 24, y + 90, 2.5);
    });
    y += th + 48;

    // Wer noch steht
    y = sectionTitle(c, m, mood === 'win' ? l.hWin : mood === 'lost' ? l.hLost : l.hRun, y, sum.alive.length || undefined);
    if (sum.alive.length) y = grid(c, m, sum.alive, y, false, l);
    else { c.font = 'italic ' + font(500, 24); c.fillStyle = MUTED; c.fillText(sum.caught ? l.nobody : l.noneYet, PAD, y + 26); y += 44; }
    y += 48;

    // Die Gefallenen
    if (sum.fallen.length) {
      y = sectionTitle(c, m, l.hFallen, y, sum.fallen.length);
      y = grid(c, m, sum.fallen, y, true, l) + 48;
    }

    // Der Weg: alle Kämpfe als Kette
    if (sum.total) {
      y = sectionTitle(c, m, l.hPath, y);
      var rows = Math.ceil(sum.total / 7), per = Math.ceil(sum.total / rows), step = INNER / per, nr = 24, legend = false;
      for (var b = 0; b < sum.total; b++) {
        var boss = sum.bosses[b], rI = Math.floor(b / per), inRow = Math.min(per, sum.total - rI * per);
        var bx = PAD + (INNER - inRow * step) / 2 + (b % per + 0.5) * step, by = y + 46 + rI * 132;
        if (b % per) {
          c.strokeStyle = boss.done ? m.acc : 'rgba(255,255,255,0.14)'; c.lineWidth = 4; c.lineCap = 'round';
          c.beginPath(); c.moveTo(bx - step + nr + 8, by); c.lineTo(bx - nr - 8, by); c.stroke();
        }
        var current = b === sum.done && !sum.result, stopped = b === sum.done && sum.result === 'lost';
        c.beginPath(); c.arc(bx, by, nr, 0, Math.PI * 2);
        c.textAlign = 'center';
        if (boss.done) {
          c.fillStyle = m.acc; c.fill();
          c.strokeStyle = '#17142e'; c.lineWidth = 4.5; c.lineCap = 'round'; c.lineJoin = 'round';
          c.beginPath(); c.moveTo(bx - 10, by + 1); c.lineTo(bx - 3, by + 8); c.lineTo(bx + 11, by - 7); c.stroke();
        } else {
          c.fillStyle = 'rgba(10,11,28,0.6)'; c.fill();
          c.lineWidth = 3; c.strokeStyle = stopped ? RED : current ? m.acc : 'rgba(255,255,255,0.22)'; c.stroke();
          if (stopped) { c.lineWidth = 4; c.beginPath(); c.moveTo(bx - 8, by - 8); c.lineTo(bx + 8, by + 8); c.moveTo(bx + 8, by - 8); c.lineTo(bx - 8, by + 8); c.stroke(); }
          else { c.font = font(800, 18); c.fillStyle = current ? m.acc : MUTED; c.fillText(String(b + 1), bx, by + 6); }
        }
        if (boss.deaths) {
          legend = true;
          c.font = font(800, 16); c.fillStyle = RED;
          c.fillText('† ' + boss.deaths, bx, by - nr - 10);
        }
        c.font = font(boss.done || current || stopped ? 700 : 600, 16); c.fillStyle = boss.done || current || stopped ? TEXT : MUTED;
        c.fillText(fit(c, boss.name, step - 10), bx, by + nr + 26);
        if (boss.cap) { c.font = font(600, 14); c.fillStyle = MUTED; c.fillText('Lv. ' + boss.cap, bx, by + nr + 46); }
        c.textAlign = 'left';
      }
      y += rows * 132 - 6;
      if (legend) { c.font = font(500, 15); c.fillStyle = MUTED; c.fillText(l.pathLegend, PAD, y + 14); y += 26; }
      y += 44;
    }

    // Momente: Beginn, erster Fang, erster Verlust, Ende + von Hand Festgehaltenes
    var auto = [], manual = [];
    sum.events.dated.forEach(function (e) {
      if (e.type === 'moment') manual.push({ at: e.at, text: '„' + e.text + '“' });
      else if (e.type === 'start' || e.type === 'end') auto.push({ at: e.at, text: plain(e) });
      else if (e.first) auto.push({ at: e.at, text: fill(e.type === 'catch' ? l.mFirstCatch : l.mFirstDeath, { mon: e.mon.name }) + (e.type === 'death' && e.cause ? ' – ' + e.cause : e.place ? ' (' + e.place + ')' : '') });
    });
    var lines = auto.concat(manual.slice(-Math.max(0, 8 - auto.length))).sort(function (a, b) { return a.at - b.at; });
    if (lines.length > 1 || manual.length) {
      y = sectionTitle(c, m, l.hMoments, y);
      lines.forEach(function (line) {
        c.font = font(800, 19); c.fillStyle = m.acc;
        c.fillText(fmtShort(line.at), PAD, y + 22);
        c.font = font(500, 22); c.fillStyle = TEXT;
        var parts = wrap(c, line.text, INNER - 96, 2);
        parts.forEach(function (p, k) { c.fillText(p, PAD + 96, y + 22 + k * 29); });
        y += parts.length * 29 + 12;
      });
      y += 34;
    }

    // Fuß
    c.fillStyle = 'rgba(255,255,255,0.1)'; c.fillRect(PAD, y, INNER, 1.5);
    c.font = font(600, 17); c.fillStyle = MUTED;
    c.fillText(l.footer, PAD, y + 36);
    c.textAlign = 'right';
    c.fillText(fmtDate(sum.result && sum.to ? sum.to : Date.now()), W - PAD, y + 36);
    c.textAlign = 'left';
    return Math.round(y + 76);
  }

  root.RunChronicleUI = { open: open };
  var btn = doc.getElementById('run-chron-btn');
  if (btn) btn.addEventListener('click', function () { open('list'); });
})(typeof window !== 'undefined' ? window : globalThis);
