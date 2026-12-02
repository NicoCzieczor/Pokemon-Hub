/*
 * Konter-Finder (Platin): Welche Pokémon kannst du vor einem Kampf fangen – und was wird bis zum Level-Cap daraus?
 * Wer davon das Team des Gegners am besten aushält, rechnet der Boss-Planer (app.js, Duell-Rechnung) aus.
 *
 * Spielverlauf: STEPS zählt die Encounter-Tabellen (pl_enc_data.narc, Nummern wie encounters.order bei pret) auf, die
 * bis zu einem Kampf dazukommen – nach dem Walkthrough von Bulbapedia (Walkthrough:Pokémon Platinum, Teil 1–20).
 * Der Kraterberg ist darum aufgeteilt: Süden (Teil 6), Norden (Teil 14), Gipfel (Teil 16). Angel aus Jubelstadt
 * (Teil 2), Profiangel auf Route 209 (Teil 6), Surfer nach Elyses (Teil 11), Superangel erst nach der Liga.
 * Nicht dabei: Schwärme, Pokéradar, GBA-Modul, Honigbäume, Geschenke und Tausch.
 *
 * Entwicklungen: nur die, die von selbst per Level kommen (Level, auch je nach Werten, Geschlecht oder Persönlichkeit
 * wie bei Kapoera und Waumpel – dann jede Möglichkeit); Steine, Tausch, Freundschaft und Orte nicht.
 *
 * Daten: Original aus counter-pt.json (tools/build-counter-pt.js), eine gewürfelte ROM aus dem Randomizer-Stand
 * (wild; learn/evo nur, wo anders). Orte: Karte/encounter-areas.js (PT_ENCOUNTER_AREAS).
 */
(function (root) {
  'use strict';

  const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
  // Je Schritt: neue Tabellen, ab hier Angel (old) / Profiangel (good) / Surfer (surf) / Superangel (super)
  const STEPS = [
    { add: [] },                                                                    // 0 vor dem Rivalen auf Route 201: nur der Starter
    { add: [140, 134, 135, 141] },                                                  // 1 Route 201, See der Wahrheit, Route 202
    { add: [142, 54, 5, 6], old: true },                                            // 2 Route 203, Erzelingen-Tor 1F, Erzelingen-Mine
    { add: [143, 53, 144, 7] },                                                     // 3 Route 204, Verwüsteter Pfad, Windkraftwerk
    { add: [145, 8, 146, 1] },                                                      // 4 Route 205, Ewigwald, Ewigenau
    { add: [] },                                                                    // 5 Galaktik-Gebäude Ewigenau
    { add: [55, ...range(125, 133), 147, 112, 113, 148, 10, 149] },                 // 6 Tor B1F, Alte Villa, Route 206–208, Bizarre Höhle, Kraterberg Süd
    { add: [] },                                                                    // 7 Rivale vor Route 209
    { add: [150, ...range(151, 155), ...range(29, 46), 156, 164], good: true },     // 8 Route 209, Turm der Ruhenden, Trostu-Ruinen, Route 210 Süd, 215
    { add: [163, 116, 114, 115, 138, 162, 2] },                                     // 9 Route 214, Maniac-Tunnel, Kühnheitsufer, Route 213, Weideburg
    { add: range(23, 28) },                                                         // 10 Großmoor
    { add: [161, 160, 157, 177] },                                                  // 11 Route 212, Route 210 Nord, Elyses
    { add: [9, 168, 179, 169, 167, 0, 176], surf: true },                           // 12 Feurio-Hütte, Route 218–221, Fleetburg, Zweiblattdorf
    { add: range(118, 124) },                                                       // 13 Eiseninsel
    { add: [136] },                                                                 // 14 See der Kühnheit
    { add: [158, 159, 19, 20, 21, 22, 165, 166, 139] },                             // 15 Route 211, Kraterberg Nord, Route 216/217, Stärkeufer
    { add: [137] },                                                                 // 16 See der Stärke
    { add: [11, 12, 13, 14, 15, 16, 17, 18] },                                      // 17 Kraterberg bis zum Gipfel
    { add: [59, 170, 3] },                                                          // 18 Scheidequelle, Route 222, Sonnewik
    { add: [180, 4, ...range(47, 52)] },                                            // 19 Route 223, Pokémon-Liga, Siegesstraße
    { add: 'all', super: true }                                                     // 20 nach der Liga: alles
  ];
  // Story-Kämpfe (Schlüssel wie in bosses.json) → Schritt
  const FIGHT_STEP = {
    RIVAL_ROUTE_201: 0, RIVAL_ROUTE_203: 1, LEADER_ROARK: 2, COMMANDER_MARS_VALLEY_WINDWORKS: 3, LEADER_GARDENIA: 4,
    COMMANDER_JUPITER_TEAM_GALACTIC_ETERNA_BUILDING: 5, LEADER_FANTINA: 6, RIVAL_ROUTE_209: 7, LEADER_MAYLENE: 8,
    RIVAL_PASTORIA_CITY: 9, LEADER_WAKE: 10, GALACTIC_BOSS_CYRUS_CELESTIC_TOWN_RUINS: 11, RIVAL_CANALAVE_CITY: 12,
    LEADER_BYRON: 13, COMMANDER_SATURN_VALOR_CAVERN: 14, COMMANDER_MARS_LAKE_VERITY: 14, LEADER_CANDICE: 15,
    COMMANDER_SATURN_GALACTIC_HQ: 16, GALACTIC_BOSS_CYRUS_GALACTIC_HQ: 16, COMMANDER_JUPITER_SPEAR_PILLAR: 17,
    COMMANDER_MARS_SPEAR_PILLAR: 17, LEADER_VOLKNER: 18, RIVAL_POKEMON_LEAGUE: 19, ELITE_FOUR_AARON: 19,
    ELITE_FOUR_BERTHA: 19, ELITE_FOUR_FLINT: 19, ELITE_FOUR_LUCIAN: 19, CHAMPION_CYNTHIA: 19
  };
  const POST = STEPS.length - 1;

  // Was bis Schritt n offen ist: { tables: Set | 'all', old, good, surf, super }
  function unlocked(n) {
    const out = { tables: new Set(), old: false, good: false, surf: false, super: false };
    for (let i = 0; i <= Math.min(n, POST); i++) {
      const s = STEPS[i];
      if (s.add === 'all') out.tables = 'all';
      else if (out.tables !== 'all') s.add.forEach(t => out.tables.add(t));
      ['old', 'good', 'surf', 'super'].forEach(k => { if (s[k]) out[k] = true; });
    }
    return out;
  }

  // Fangbare Arten: Map Art → [{ place, how }] (how: land | surf | old | good | super), Orte wie in areas
  // wild: Tabellen (rando.js readWild), table(w) → Liste je Methode (PokeHubRando.wildTable)
  function catchable(n, wild, areas, table) {
    const open = unlocked(n), out = new Map();
    const add = (sp, place, how) => {
      if (!(sp >= 1)) return;
      if (!out.has(sp)) out.set(sp, []);
      const list = out.get(sp);
      if (!list.some(x => x.place === place && x.how === how)) list.push({ place, how });
    };
    Object.keys(areas || {}).forEach(place => {
      (areas[place].enc || []).forEach(t => {
        if (open.tables !== 'all' && !open.tables.has(t)) return;
        const w = table((wild || [])[t]);
        if (!w) return;
        ['morning', 'day', 'night'].forEach(k => (w[k] || []).forEach(e => add(e.id, place, 'land')));
        if (open.surf) (w.surf || []).forEach(e => add(e.id, place, 'surf'));
        if (open.old) (w.oldRod || []).forEach(e => add(e.id, place, 'old'));
        if (open.good) (w.goodRod || []).forEach(e => add(e.id, place, 'good'));
        if (open.super) (w.superRod || []).forEach(e => add(e.id, place, 'super'));
      });
    });
    return out;
  }

  // Entwicklungen, die von selbst per Level kommen (pret/pokeplatinum EVO_*): Level, Ang > / = / < Vert,
  // Persönlichkeit (Waumpel), Ninjask, nur Männchen / Weibchen
  const BY_LEVEL = new Set([4, 8, 9, 10, 11, 12, 13, 22, 23]);
  // Was aus einer Art bis zu diesem Level wird – alle Möglichkeiten (bei Verzweigungen mehrere)
  function evolve(sp, level, evo, depth) {
    const next = ((evo && evo[sp]) || []).filter(e => BY_LEVEL.has(e[0]) && e[1] <= level && e[2] >= 1 && e[2] !== sp);
    if (!next.length || (depth || 0) > 4) return [sp];
    const out = [];
    next.forEach(e => evolve(e[2], level, evo, (depth || 0) + 1).forEach(x => { if (out.indexOf(x) < 0) out.push(x); }));
    return out;
  }

  // Kandidaten für den Kampf: [{ species, from: [{ species, place, how }] }] – jede Art einmal, mit allen Wegen dahin.
  // opts: { step, level, wild, areas, table, evo, starter }
  function candidates(opts) {
    const found = catchable(opts.step, opts.wild, opts.areas, opts.table);
    if (opts.starter >= 1) {
      if (!found.has(opts.starter)) found.set(opts.starter, []);
      found.get(opts.starter).unshift({ place: null, how: 'starter' });
    }
    const out = new Map();
    found.forEach((ways, sp) => {
      evolve(sp, opts.level, opts.evo).forEach(fin => {
        if (!out.has(fin)) out.set(fin, { species: fin, from: [] });
        ways.forEach(w => out.get(fin).from.push({ species: sp, place: w.place, how: w.how }));
      });
    });
    return [...out.values()];
  }

  const api = { STEPS: STEPS, FIGHT_STEP: FIGHT_STEP, POST: POST, unlocked: unlocked, catchable: catchable, evolve: evolve, candidates: candidates };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.BossCounter = api;
})(typeof self !== 'undefined' ? self : this);
