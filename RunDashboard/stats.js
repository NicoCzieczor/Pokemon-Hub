/*
 * Statistik über alle Runs (Knopf „Statistik“ im Run-Dashboard).
 *
 * Alle Runs bleiben gespeichert; beendete (Chronik: Gewonnen / Verloren, oder letzter Kampf geschafft) bilden das
 * Archiv. Daraus wird hier gerechnet, nichts davon wird zusätzlich gespeichert:
 *   - wie weit du im Schnitt kommst (Anteil der geschafften Kämpfe; Grundlage sind die beendeten Runs,
 *     solange es noch keinen gibt, alle)
 *   - wo am meisten stirbt: Tode je Kampf (encounter.deathCp = der Kampf, der beim Tod als Nächstes anstand,
 *     also auch die Routen davor) und wo verlorene Runs stehen geblieben sind
 *   - wer am längsten dabei war: überstandene Kämpfe (encounter.cp beim Eintragen bis zum Tod bzw. bis jetzt),
 *     dazu die Tage
 * Was vor der Chronik eingetragen wurde, hat weder cp noch deathCp – solche Tode zählen als „ohne Kampf“,
 * solche Pokémon nur mit Tagen.
 *
 * Oben: compute() ohne Seite (tests/run-stats.test.cjs). Unten: das Fenster (Rahmen aus chronicle.css).
 */
(function (root) {
  'use strict';

  var DAY = 86400000;

  function num(v) { v = Number(v); return isFinite(v) && v > 0 ? v : null; }
  function dayNumber(ms) { var d = new Date(ms); return Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / DAY); }
  function span(from, to) { return from && to && to >= from ? dayNumber(to) - dayNumber(from) + 1 : null; }
  // Kampf-Index 0…total (total = alle geschafft); alles andere = unbekannt
  function cpOf(v, total) { return typeof v === 'number' && isFinite(v) && v >= 0 && v <= total ? Math.floor(v) : null; }
  function mean(list) { return list.reduce(function (a, b) { return a + b; }, 0) / list.length; }

  // h: { entries(game) → Kämpfe des Spiels, cpName(game, i), monName(pokemon) }; now: Vergleichszeitpunkt laufender Runs
  function compute(runs, h, now) {
    now = now || Date.now();
    var out = {
      runs: [], bosses: [], survivors: [], causes: [], unassigned: 0, progress: null, best: null, games: 0,
      count: { all: 0, won: 0, lost: 0, running: 0 },
      totals: { caught: 0, alive: 0, fallen: 0, deadCaught: 0, missed: 0 },
    };
    var bossMap = {}, causeMap = {}, games = {};
    function boss(game, i) {
      var key = game + '|' + i;
      return bossMap[key] || (bossMap[key] = { game: game, index: i, name: h.cpName(game, i), deaths: 0, ends: 0, runs: [] });
    }
    function mon(p) {
      var o = p && typeof p === 'object' ? p : {};
      return { name: h.monName(p) || '?', sprite: o.sprite || '', id: o.id || null };
    }

    (runs || []).forEach(function (run, idx) {
      if (!run || typeof run !== 'object') return;
      var entries = h.entries(run.game) || [], total = entries.length;
      var done = Math.max(0, Math.min(Number(run.checkpoint) || 0, total));
      var result = run.ended && (run.ended.result === 'win' || run.ended.result === 'lost') ? run.ended.result : null;
      var endAt = result ? num(run.ended.at) : null;
      var encs = Array.isArray(run.encounters) ? run.encounters : [];
      var grave = Array.isArray(run.graveyard) ? run.graveyard : [];
      var r = { idx: idx, name: run.runName || '', game: run.game, result: result, done: done, total: total,
        caught: 0, alive: 0, fallen: 0, missed: 0, from: num(run.startedAt), endAt: endAt, endBoss: null };
      games[run.game] = true;

      function died(cp) {
        if (typeof cp !== 'number') { out.unassigned++; return; }        // vor der Chronik eingetragen
        if (cp < 0 || cp >= total) return;                                 // nach dem letzten Kampf: kein Kampf schuld
        var b = boss(run.game, Math.floor(cp));
        b.deaths++;
        if (b.runs.indexOf(idx) < 0) b.runs.push(idx);
      }

      encs.forEach(function (e) {
        if (!e || typeof e !== 'object') return;
        var made = num(e.createdAt);
        if (made && (!r.from || made < r.from) && !num(run.startedAt)) r.from = made;
        if (e.status === 'failed') { r.missed++; return; }
        if (e.status !== 'caught' && e.status !== 'dead') return;
        var dead = e.status === 'dead', cause = dead ? String(e.death || '').trim() : '';
        r.caught++;
        if (dead) {
          r.fallen++;
          out.totals.deadCaught++;
          died(e.deathCp);
          if (cause) { var key = cause.toLowerCase(); (causeMap[key] || (causeMap[key] = { text: cause, n: 0 })).n++; }
        } else {
          r.alive++;
        }
        var from = cpOf(e.cp, total), to = dead ? cpOf(e.deathCp, total) : done;
        var fights = from !== null && to !== null ? Math.max(0, to - from) : null;
        var days = span(num(e.caughtAt) || made, dead ? num(e.diedAt) : (endAt || (result ? null : now)));
        if (fights === null && days === null) return;
        out.survivors.push({ mon: mon(e.pokemon), run: idx, runName: r.name, game: run.game, fights: fights, days: days,
          alive: !dead, result: result, cause: cause });
      });
      grave.forEach(function (p) {
        r.fallen++;
        died(p && typeof p === 'object' ? p.deathCp : undefined);
      });
      if (result === 'lost' && done < total) {                             // Endstation: dieser Kampf wurde nicht mehr geschafft
        var end = boss(run.game, done);
        end.ends++;
        if (end.runs.indexOf(idx) < 0) end.runs.push(idx);
        r.endBoss = end.name;
      }

      out.runs.push(r);
      out.count.all++;
      out.count[result === 'win' ? 'won' : result === 'lost' ? 'lost' : 'running']++;
      out.totals.caught += r.caught;
      out.totals.alive += r.alive;
      out.totals.fallen += r.fallen;
      out.totals.missed += r.missed;
    });
    out.games = Object.keys(games).length;

    var withFights = out.runs.filter(function (r) { return r.total; });
    var ended = withFights.filter(function (r) { return r.result; });
    var basis = ended.length ? ended : withFights;
    if (basis.length) {
      out.progress = {
        basis: ended.length ? 'ended' : 'all', n: basis.length,
        avg: mean(basis.map(function (r) { return r.done / r.total; })),
        avgDone: mean(basis.map(function (r) { return r.done; })),
        sameTotal: basis.every(function (r) { return r.total === basis[0].total; }) ? basis[0].total : null,
      };
      out.best = withFights.slice().sort(function (a, b) {
        return b.done / b.total - a.done / a.total || (b.result === 'win') - (a.result === 'win') || b.done - a.done || a.idx - b.idx;
      })[0];
    }

    out.bosses = Object.keys(bossMap).map(function (k) { return bossMap[k]; })
      .filter(function (b) { return b.deaths || b.ends; })
      .sort(function (a, b) { return b.deaths - a.deaths || b.ends - a.ends || a.index - b.index; });
    out.survivors.sort(function (a, b) {
      var fa = a.fights === null ? -1 : a.fights, fb = b.fights === null ? -1 : b.fights;
      var da = a.days === null ? -1 : a.days, db = b.days === null ? -1 : b.days;
      return fb - fa || db - da || (b.alive - a.alive) || a.run - b.run;
    });
    out.causes = Object.keys(causeMap).map(function (k) { return causeMap[k]; })
      .sort(function (a, b) { return b.n - a.n || a.text.localeCompare(b.text); });
    return out;
  }

  var api = { compute: compute };
  if (typeof module === 'object' && module.exports) { module.exports = api; return; }
  root.RunStats = api;
  if (!root.document) return;

  // ── Fenster ─────────────────────────────────────────────────────────────────
  var doc = root.document;
  var TR = {
    de: {
      title: 'Statistik über alle Runs', close: 'Schließen',
      tRuns: 'Runs', tProgress: 'Ø geschafft', tCaught: 'Gefangen', tFallen: 'Gefallen',
      won: '{n} gewonnen', lost: '{n} verloren', running: '{n} läuft', runningN: '{n} laufen',
      avgOf: 'Ø {d} von {t} Kämpfen', avgFights: 'der Kämpfe', basisEnded: 'aus {n} beendeten Runs', basisEnded1: 'aus 1 beendeten Run',
      basisAll: 'noch kein Run beendet – zählt alle', missed: '{n} verpasst', ofCaught: '{p} % der Gefangenen',
      best: 'Weitester Run', bestOf: '{d} von {t} Kämpfen',
      hDeadly: 'Wo am meisten stirbt', deadlyHint: 'Verluste bis zum jeweiligen Kampf – auch auf den Routen davor.',
      deaths1: '1 Verlust', deaths: '{n} Verluste', ends: '{n}× Endstation', endsTitle: 'So oft ist ein verlorener Run vor diesem Kampf stehen geblieben',
      noDeadly: 'Noch keine Verluste, die einem Kampf zugeordnet sind.',
      unassigned1: '1 Verlust ohne Kampf – eingetragen, bevor sich das Dashboard den Kampf gemerkt hat.',
      unassigned: '{n} Verluste ohne Kampf – eingetragen, bevor sich das Dashboard den Kampf gemerkt hat.',
      hLongest: 'Am längsten dabei', longestHint: 'Überstandene Kämpfe seit dem Fang, bei Gleichstand die Tage.',
      fights1: '1 Kampf', fights: '{n} Kämpfe', days1: '1 Tag', days: '{n} Tage',
      aliveWin: 'Sieger', aliveRun: 'lebt noch', aliveLost: 'hat überlebt', dead: 'gefallen',
      noLongest: 'Noch kein gefangenes Pokémon.', oldOnlyDays: 'Pokémon von vor der Chronik zählen nur mit Tagen.',
      hCauses: 'Häufigste Todesursachen',
      hRuns: 'Laufende Runs', hArchive: 'Archiv – beendete Runs', open: 'geöffnet', openRun: 'Diesen Run öffnen',
      sRunning: 'läuft', sWin: 'gewonnen', sLost: 'verloren', since: 'seit {d}', endedAt: 'Ende {d}', stoppedAt: 'Ende vor {name}',
      runCaught: '{n} gefangen', runFallen: '{n} †',
      noArchive: 'Noch kein Run beendet. In der Chronik „Gewonnen“ oder „Verloren“ wählen (oder den letzten Kampf abhaken) – dann steht der Run hier im Archiv und zählt für den Schnitt.',
      fightsShort: 'Kämpfe',
    },
    en: {
      title: 'Statistics across all runs', close: 'Close',
      tRuns: 'Runs', tProgress: 'Avg. progress', tCaught: 'Caught', tFallen: 'Fallen',
      won: '{n} won', lost: '{n} lost', running: '{n} running', runningN: '{n} running',
      avgOf: 'avg. {d} of {t} battles', avgFights: 'of the battles', basisEnded: 'from {n} finished runs', basisEnded1: 'from 1 finished run',
      basisAll: 'no run finished yet – counts all', missed: '{n} missed', ofCaught: '{p} % of those caught',
      best: 'Furthest run', bestOf: '{d} of {t} battles',
      hDeadly: 'Where most die', deadlyHint: 'Losses up to each battle – including the routes before it.',
      deaths1: '1 loss', deaths: '{n} losses', ends: '{n}× end of the road', endsTitle: 'How often a lost run stopped before this battle',
      noDeadly: 'No losses linked to a battle yet.',
      unassigned1: '1 loss without a battle – entered before the dashboard remembered the battle.',
      unassigned: '{n} losses without a battle – entered before the dashboard remembered the battle.',
      hLongest: 'Longest in the team', longestHint: 'Battles survived since the catch, ties broken by days.',
      fights1: '1 battle', fights: '{n} battles', days1: '1 day', days: '{n} days',
      aliveWin: 'champion', aliveRun: 'still alive', aliveLost: 'survived', dead: 'fallen',
      noLongest: 'No Pokémon caught yet.', oldOnlyDays: 'Pokémon from before the chronicle only count with days.',
      hCauses: 'Most common causes of death',
      hRuns: 'Runs in progress', hArchive: 'Archive – finished runs', open: 'open', openRun: 'Open this run',
      sRunning: 'running', sWin: 'won', sLost: 'lost', since: 'since {d}', endedAt: 'ended {d}', stoppedAt: 'ended before {name}',
      runCaught: '{n} caught', runFallen: '{n} †',
      noArchive: 'No run finished yet. Choose “Won” or “Lost” in the chronicle (or tick off the last battle) – the run then moves to this archive and counts towards the average.',
      fightsShort: 'battles',
    },
  };
  function L() { return TR[root.LANG] || TR.de; }
  function fill(text, vars) { return text.replace(/\{(\w+)\}/g, function (_, k) { return vars[k] === undefined ? '' : vars[k]; }); }
  function esc(v) { return String(v).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function locale() { return root.LANG === 'en' ? 'en-GB' : 'de-DE'; }
  function fmtDate(ms) { return new Date(ms).toLocaleDateString(locale(), { day: '2-digit', month: '2-digit', year: 'numeric' }); }
  function fmtNum(v, digits) { return v.toLocaleString(locale(), { minimumFractionDigits: digits, maximumFractionDigits: digits }); }
  function count(l, one, many, n) { return n === 1 ? l[one] : fill(l[many], { n: n }); }

  /* global state, allRuns, activeRunIdx, LEVEL_CAPS, checkpointNameLabel, pokemonDisplayName, gameLabel, GAME_COVERS, switchToRun */
  function helpers() {
    var entries = function (game) { return (LEVEL_CAPS[game] || {}).entries || []; };
    return {
      entries: entries,
      cpName: function (game, i) { var e = entries(game)[i]; return e ? checkpointNameLabel(e, i, game) : ''; },
      monName: pokemonDisplayName,
    };
  }
  // Der geöffnete Run steht in state (allRuns wird erst beim Speichern abgeglichen)
  function currentRuns() { return allRuns.map(function (r, i) { return i === activeRunIdx ? state : r; }); }

  var el = null, lastFocus = null;

  function ensure() {
    if (el) return;
    el = doc.createElement('div');
    el.className = 'chron rstat';
    el.hidden = true;
    el.innerHTML =
      '<div class="chron-overlay" data-rstat-close></div>' +
      '<div class="chron-dialog rstat-dialog" role="dialog" aria-modal="true" aria-labelledby="rstat-title">' +
        '<div class="chron-head">' +
          '<h2 id="rstat-title"></h2>' +
          '<button type="button" class="icon-btn chron-close" data-rstat-close>&#215;</button>' +
        '</div>' +
        '<div class="rstat-body"></div>' +
      '</div>';
    doc.body.appendChild(el);
    el.addEventListener('click', function (ev) {
      var t = ev.target;
      if (t.closest('[data-rstat-close]')) return close();
      var row = t.closest('[data-rstat-run]');
      if (row) {
        var idx = Number(row.dataset.rstatRun);
        close();
        if (idx !== activeRunIdx && allRuns[idx]) switchToRun(idx);
      }
    });
    doc.addEventListener('keydown', function (ev) { if (ev.key === 'Escape' && el && !el.hidden) close(); });
    doc.addEventListener('langchange', function () { if (el && !el.hidden) render(); });
  }

  function open() {
    if (!allRuns.length) return;
    ensure();
    lastFocus = doc.activeElement;
    el.hidden = false;
    doc.documentElement.classList.add('chron-open-page');
    render();
    el.querySelector('.rstat-body').scrollTop = 0;
    el.querySelector('.chron-close').focus();
  }
  function close() {
    el.hidden = true;
    doc.documentElement.classList.remove('chron-open-page');
    if (lastFocus && lastFocus.focus && doc.contains(lastFocus)) lastFocus.focus();
  }

  function tile(cls, value, label, sub) {
    return '<div class="rstat-tile ' + cls + '"><b>' + esc(value) + '</b><span>' + esc(label) + '</span>' +
      (sub ? '<small>' + sub + '</small>' : '') + '</div>';
  }
  function sprite(m) {
    return m.sprite ? '<img src="' + esc(m.sprite) + '" alt="" loading="lazy">' : '<span class="rstat-noimg" aria-hidden="true"></span>';
  }
  function covers(game) {
    return '<span class="rstat-covers">' + (GAME_COVERS[game] || []).slice(0, 2).map(function (u) {
      return '<img src="' + esc(u) + '" alt="" loading="lazy">';
    }).join('') + '</span>';
  }

  function render() {
    var l = L(), s = compute(currentRuns(), helpers(), Date.now()), html = '';
    el.querySelector('#rstat-title').textContent = l.title;
    el.querySelector('.chron-close').title = l.close;
    el.querySelector('.chron-close').setAttribute('aria-label', l.close);

    // Vier Zahlen
    var c = s.count, parts = [];
    if (c.won) parts.push(fill(l.won, { n: c.won }));
    if (c.lost) parts.push(fill(l.lost, { n: c.lost }));
    if (c.running) parts.push(fill(c.running === 1 ? l.running : l.runningN, { n: c.running }));
    var p = s.progress, progSub = '';
    if (p) {
      progSub = esc(p.sameTotal ? fill(l.avgOf, { d: fmtNum(p.avgDone, p.avgDone % 1 ? 1 : 0), t: p.sameTotal }) : l.avgFights) + '<br>' +
        esc(p.basis === 'ended' ? (p.n === 1 ? l.basisEnded1 : fill(l.basisEnded, { n: p.n })) : l.basisAll);
    }
    var t = s.totals;
    html += '<div class="rstat-tiles">' +
      tile('is-runs', c.all, l.tRuns, esc(parts.join(' · '))) +
      tile('is-progress', p ? Math.round(p.avg * 100) + ' %' : '–', l.tProgress, progSub) +
      tile('is-caught', t.caught, l.tCaught, t.missed ? esc(fill(l.missed, { n: t.missed })) : '') +
      tile('is-fallen', t.fallen, l.tFallen, t.caught ? esc(fill(l.ofCaught, { p: Math.round(100 * t.deadCaught / t.caught) })) : '') +
      '</div>';
    if (s.best && s.runs.length > 1) {
      var b = s.best;
      html += '<p class="rstat-best"><span>' + esc(l.best) + '</span> <b>' + esc(b.name || gameLabel(b.game)) + '</b> · ' +
        esc(fill(l.bestOf, { d: b.done, t: b.total })) + (b.result ? ' · ' + esc(b.result === 'win' ? l.sWin : l.sLost) : '') + '</p>';
    }

    // Wo am meisten stirbt
    html += '<section><h3>' + esc(l.hDeadly) + '</h3>';
    if (s.bosses.length) {
      var max = Math.max.apply(null, s.bosses.map(function (x) { return x.deaths; })) || 1;
      html += '<p class="rstat-hint">' + esc(l.deadlyHint) + '</p><ol class="rstat-bars">' + s.bosses.slice(0, 6).map(function (x, i) {
        return '<li><span class="rstat-rank">' + (i + 1) + '</span>' +
          '<span class="rstat-name"><b>' + esc(x.name) + '</b>' + (s.games > 1 ? '<small>' + esc(gameLabel(x.game)) + '</small>' : '') + '</span>' +
          '<span class="rstat-bar" aria-hidden="true"><i style="width:' + Math.max(x.deaths ? 4 : 0, Math.round(100 * x.deaths / max)) + '%"></i></span>' +
          '<span class="rstat-val">' + esc(count(l, 'deaths1', 'deaths', x.deaths)) +
            (x.ends ? '<em title="' + esc(l.endsTitle) + '">' + esc(fill(l.ends, { n: x.ends })) + '</em>' : '') + '</span></li>';
      }).join('') + '</ol>';
    } else {
      html += '<p class="rstat-empty">' + esc(l.noDeadly) + '</p>';
    }
    if (s.unassigned) html += '<p class="rstat-hint">' + esc(s.unassigned === 1 ? l.unassigned1 : fill(l.unassigned, { n: s.unassigned })) + '</p>';
    html += '</section>';

    // Am längsten dabei
    html += '<section><h3>' + esc(l.hLongest) + '</h3>';
    if (s.survivors.length) {
      var top = s.survivors.slice(0, 5);
      html += '<p class="rstat-hint">' + esc(l.longestHint) + '</p><ol class="rstat-mons">' + top.map(function (m, i) {
        var status = m.alive ? (m.result === 'win' ? l.aliveWin : m.result === 'lost' ? l.aliveLost : l.aliveRun) : l.dead + (m.cause ? ': ' + m.cause : '');
        var main = m.fights !== null ? count(l, 'fights1', 'fights', m.fights) : count(l, 'days1', 'days', m.days);
        var minor = m.fights !== null && m.days !== null ? count(l, 'days1', 'days', m.days) : '';
        return '<li class="' + (m.alive ? 'is-alive' : 'is-dead') + '"><span class="rstat-rank r' + (i + 1) + '">' + (i + 1) + '</span>' + sprite(m.mon) +
          '<span class="rstat-name"><b>' + esc(m.mon.name) + '</b><small>' + esc((m.runName || gameLabel(m.game)) + ' · ' + status) + '</small></span>' +
          '<span class="rstat-val"><b>' + esc(main) + '</b>' + (minor ? '<small>' + esc(minor) + '</small>' : '') + '</span></li>';
      }).join('') + '</ol>';
      if (top.some(function (m) { return m.fights === null; })) html += '<p class="rstat-hint">' + esc(l.oldOnlyDays) + '</p>';
    } else {
      html += '<p class="rstat-empty">' + esc(l.noLongest) + '</p>';
    }
    html += '</section>';

    // Todesursachen
    if (s.causes.length) {
      html += '<section><h3>' + esc(l.hCauses) + '</h3><div class="rstat-chips">' + s.causes.slice(0, 6).map(function (x) {
        return '<span>' + esc(x.text) + (x.n > 1 ? ' <b>×' + x.n + '</b>' : '') + '</span>';
      }).join('') + '</div></section>';
    }

    // Alle Runs: laufend, dann das Archiv (zuletzt beendet zuerst)
    var running = s.runs.filter(function (r) { return !r.result; });
    var archive = s.runs.filter(function (r) { return r.result; }).sort(function (a, b) { return (b.endAt || 0) - (a.endAt || 0) || b.idx - a.idx; });
    if (running.length) html += '<section><h3>' + esc(l.hRuns) + '</h3><ul class="rstat-runs">' + running.map(runRow).join('') + '</ul></section>';
    html += '<section><h3>' + esc(l.hArchive) + '</h3>' + (archive.length
      ? '<ul class="rstat-runs">' + archive.map(runRow).join('') + '</ul>'
      : '<p class="rstat-empty">' + esc(l.noArchive) + '</p>') + '</section>';

    el.querySelector('.rstat-body').innerHTML = html;
  }

  function runRow(r) {
    var l = L(), active = r.idx === activeRunIdx;
    var status = r.result === 'win' ? l.sWin : r.result === 'lost' ? l.sLost : l.sRunning;
    var when = r.result
      ? (r.result === 'lost' && r.endBoss ? fill(l.stoppedAt, { name: r.endBoss }) : r.endAt ? fill(l.endedAt, { d: fmtDate(r.endAt) }) : '')
      : (r.from ? fill(l.since, { d: fmtDate(r.from) }) : '');
    var pct = r.total ? Math.round(100 * r.done / r.total) : 0;
    var nums = [fill(l.runCaught, { n: r.caught })];
    if (r.fallen) nums.push(fill(l.runFallen, { n: r.fallen }));
    return '<li><button type="button" class="rstat-run is-' + (r.result || 'running') + (active ? ' is-active' : '') + '" data-rstat-run="' + r.idx + '"' +
      (active ? ' aria-current="true"' : ' title="' + esc(l.openRun) + '"') + '>' +
      covers(r.game) +
      '<span class="rstat-name"><b>' + esc(r.name || gameLabel(r.game)) + '</b><small>' + esc([gameLabel(r.game), when, active ? l.open : ''].filter(Boolean).join(' · ')) + '</small></span>' +
      '<span class="rstat-prog"><span class="rstat-bar" aria-hidden="true"><i style="width:' + pct + '%"></i></span>' +
        '<small>' + esc(r.done + '/' + r.total + ' ' + l.fightsShort + ' · ' + nums.join(' · ')) + '</small></span>' +
      '<span class="rstat-status">' + esc(status) + '</span>' +
      '</button></li>';
  }

  root.RunStatsUI = { open: open };
  var btn = doc.getElementById('run-stats-btn');
  if (btn) btn.addEventListener('click', open);
})(typeof window !== 'undefined' ? window : globalThis);
