// Seitenfenster der Karte: Suche, alle Orte und die Infos zu einem Ort liegen in einem Fenster, das sich über die Karte
// schiebt (PC von rechts, Handy von unten). Die Karte steht für sich, bis man den Griff antippt oder einen Ort wählt;
// die Filter (Items, Trainer …) bleiben über der Karte. Der Griff hängt am Fenster und fährt mit ihm (nur transform).
// Gemeinsam für alle Kartenansichten (app.js, hoenn.js, kanto.js): Die rendern weiter in #side-content, das Fenster geht von
// selbst auf, sobald dort ein Ort oder ein Pokémon steht (erkennbar am Zurück-Knopf). attach(map) sorgt dafür, dass
// Kamerafahrten zum gewählten Ort im freien Teil der Karte landen und nicht unter dem Fenster.
(function () {
  'use strict';
  var side = document.getElementById('side');
  var content = document.getElementById('side-content');
  var wrap = document.querySelector('.map-wrap');
  var handle = document.getElementById('drawer-handle');
  var grab = document.getElementById('drawer-grab');
  var body = document.getElementById('drawer-body');
  if (!side || !content || !wrap || !handle || !body) return;

  var phone = matchMedia('(max-width: 720px)');
  var reduce = matchMedia('(prefers-reduced-motion: reduce)');
  var map = null, lastTap = null, lastKey = null, inBounds = false, renders = 0;

  var TXT = {
    de: { open: 'Orte · Suche', close: 'Seitenfenster schließen', label: 'Orte und Suche' },
    en: { open: 'Places · Search', close: 'Close side panel', label: 'Places and search' }
  };
  function tx() { return TXT[document.documentElement.lang === 'en' ? 'en' : 'de']; }
  function texts() {
    var t = tx();
    document.getElementById('drawer-handle-text').textContent = t.open;
    handle.setAttribute('aria-label', isOpen() ? t.close : t.open);
    side.setAttribute('aria-label', t.label);
    if (grab) grab.setAttribute('aria-label', t.close);
  }

  function isOpen() { return side.classList.contains('is-open'); }
  // Gleich offen: In #side-content steht schon ein Ort/Pokémon, das Fenster folgt im nächsten Mikrotakt
  function wantsOpen() { return isOpen() || !!content.querySelector('.back-btn'); }
  // Wie viel der Karte das Fenster verdeckt: PC rechts (Breite + Abstand), Handy unten (Höhe)
  function cover() {
    if (phone.matches) return { x: 0, y: side.offsetHeight };
    return { x: side.offsetWidth + 10, y: 0 };
  }

  function setOpen(on) {
    if (on === isOpen()) return;
    side.classList.toggle('is-open', on);
    wrap.classList.toggle('drawer-open', on);
    handle.setAttribute('aria-expanded', String(on));
    if (on) body.removeAttribute('inert'); else body.setAttribute('inert', '');   // zu: Inhalt nicht per Tab erreichbar, der Griff schon
    texts();
    if (on) reveal();
  }

  // Ort auf der Karte angetippt, der jetzt unter dem Fenster läge: Karte so weit schieben, dass er frei liegt
  function reveal() {
    var tap = lastTap;
    lastTap = null;
    if (!map || !tap || Date.now() - tap.t > 1500) return;
    var size = map.getSize(), c = cover(), freeW = size.x - c.x, freeH = size.y - c.y, dx = 0, dy = 0;
    if (c.x && tap.x > freeW - 40) dx = tap.x - freeW / 2;
    if (c.y && tap.y > freeH - 40) dy = tap.y - freeH / 2;
    if (dx || dy) map.panBy([dx, dy], { animate: !reduce.matches, duration: 0.35 });
  }

  // Abstand für fitBounds/flyToBounds: der verdeckte Teil kommt zum Rand dazu
  function padOpts(o) {
    if (!wantsOpen()) return o;
    o = Object.assign({}, o);
    var base = o.padding || [0, 0], tl = o.paddingTopLeft || base, br = o.paddingBottomRight || base, c = cover();
    delete o.padding;
    o.paddingTopLeft = tl;
    o.paddingBottomRight = [br[0] + c.x, br[1] + c.y];
    return o;
  }
  function attach(m) {
    map = m;
    var fit = m.fitBounds, flyB = m.flyToBounds, fly = m.flyTo;
    m.fitBounds = function (b, o) { return fit.call(this, b, padOpts(o)); };
    // flyToBounds ruft intern flyTo auf – dort dann nicht noch einmal verschieben
    m.flyToBounds = function (b, o) {
      inBounds = true;
      try { return flyB.call(this, b, padOpts(o)); } finally { inBounds = false; }
    };
    m.flyTo = function (ll, z, o) {
      if (!inBounds && wantsOpen()) {
        var c = cover(), zz = z == null ? this.getZoom() : z;
        ll = this.unproject(this.project(L.latLng(ll), zz).add([c.x / 2, c.y / 2]), zz);
      }
      return fly.call(this, ll, z, o);
    };
    // Vor den Klick-Handlern der Kartenansicht angemeldet (attach kommt gleich nach L.map), sieht also den Stand davor.
    // Nach dem Schieben der Karte meldet Leaflet kein 'click' – Schieben lässt das Fenster offen. Item-, Trainer- und
    // Ausgangs-Markierungen geben ihre Klicks nicht an die Karte weiter, die zeigen ihren Eintrag im offenen Fenster.
    m.on('click', tap);
  }

  // Tipp auf die Karte – auf einen Ort oder eine leere Stelle. War das Fenster offen und zeigt danach nichts Neues
  // (leere Stelle: Meer, Wald ohne Ort …) oder denselben Ort noch einmal, schiebt es sich zu, wie ein Umschalter. Ein
  // anderer Ort bleibt offen. Neu gezeichnet meldet der Beobachter unten im Mikrotakt, also vor dem setTimeout.
  // Orte als eigene Markierung (ORAS: Höhlen an ihren Eingängen) rufen das selbst auf, vor ihrer Auswahl.
  function tap() {
    if (!isOpen()) return;
    var v = renders, key = location.hash;
    setTimeout(function () { if (renders === v || location.hash === key) setOpen(false); }, 0);
  }

  // Neuer Ort/Pokémon in #side-content → Fenster auf. Ein Neuzeichnen desselben Ortes (Tab, Sprache) öffnet ein
  // zugeschobenes Fenster nicht wieder – außer der Ort wurde gerade auf der Karte angetippt.
  new MutationObserver(function () {
    renders++;
    var detail = !!content.querySelector('.back-btn'), key = location.hash;
    var tapped = lastTap && Date.now() - lastTap.t < 1500;
    if (detail && (key !== lastKey || tapped)) setOpen(true);
    if (!tapped) lastTap = null;
    lastKey = detail ? key : null;
  }).observe(content, { childList: true });

  document.getElementById('map').addEventListener('click', function (e) {
    var r = this.getBoundingClientRect();
    lastTap = { x: e.clientX - r.left, y: e.clientY - r.top, t: Date.now() };
  }, true);

  handle.addEventListener('click', function () { setOpen(!isOpen()); });
  if (grab) grab.addEventListener('click', function () { setOpen(false); handle.focus({ preventScroll: true }); });
  side.addEventListener('keydown', function (e) {
    // Esc im Suchfeld gehört der Suche (Trefferliste zu), nicht dem Fenster
    if (e.key !== 'Escape' || e.defaultPrevented || e.target.id === 'map-search') return;
    setOpen(false);
    handle.focus({ preventScroll: true });
  });
  new MutationObserver(texts).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });

  // Scrollen im Fenster: das Meer hinter der Karte (sea.js) hält solange an, wie beim Schieben der Karte
  var sea = document.getElementById('km'), stillTimer = 0;
  content.addEventListener('scroll', function () {
    if (!sea) return;
    if (!stillTimer) sea.classList.add('is-still');
    clearTimeout(stillTimer);
    stillTimer = setTimeout(function () { stillTimer = 0; sea.classList.remove('is-still'); }, 250);
  }, { passive: true });

  body.setAttribute('inert', '');
  texts();
  window.KarteDrawer = { open: function () { setOpen(true); }, close: function () { setOpen(false); }, isOpen: isOpen, attach: attach, tap: tap };
})();
