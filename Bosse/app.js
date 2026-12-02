/*
 * Boss-Planer (Platin, Omega Rubin / Alpha Saphir, Rot / Blau): jeder Kampf mit dem kompletten Gegner-Team – und wie
 * das eigene Team dagegen abschneidet. Welches Spiel, sagt das Hub-Spiel (Chip „Spiel wählen“); ohne bzw. bei anderen
 * Spielen Platin.
 *
 * Daten:  bosses.json (tools/build-bosses.js) – Teams so, wie das Spiel sie erzeugt (Attacken, DVs, Wesen, Fähigkeit)
 *         bosses-oras.json (tools/build-bosses-oras.js) – dasselbe für Omega Rubin / Alpha Saphir, aus der ROM
 *         bosses-rb.json (tools/build-bosses-rb.js) – Rot / Blau aus pret/pokered, mit den Gen-1-Werten aller
 *                                                    Pokémon und Attacken (personal, moveInfo ersetzen die aus Platin)
 *         ../SaveViewer/data-oras.js, oras-save.js, hub-save.js – Spieldaten und Spielstände von OR/AS
 *         ../SaveViewer/data-pt.js (PT_DATA) – Basiswerte, Typen, Attacken, alle Namen
 *         ../SaveViewer/pt-save.js (PtSave) – liest den Spielstand. Die Spielstände teilt sich der Planer mit dem
 *                                             Save-Viewer (IndexedDB „pokehub-saveviewer“).
 *         ../DamageCalc/mechanics.js (DMG) – Gen-4-Schadensformel, Typentabelle, Statuswerte
 *         ../Karte/trainer-classes.js (TrainerClasses) – Trainerklassen und deutsche Namen
 *         counter.js, counter-pt.json, ../Karte/encounter-areas.js, ../rando-state.js – Konter-Finder (Platin):
 *                                             fangbare Pokémon vor jedem Kampf und wer das Gegner-Team aushält
 * Werte-Reihenfolge überall wie im Spiel: KP, Ang, Vert, Init, SpAng, SpVert.
 */
window.LANG = localStorage.getItem('hub-lang') || 'de';
document.documentElement.lang = window.LANG;

const TEXT = {
  de: {
    title: 'Boss-Planer',
    gameBadge: 'Platin',
    subtitle: 'Jeder Kampf mit dem kompletten Gegner-Team – und wie dein Team aus dem Spielstand dagegen abschneidet.',
    loadSave: 'Spielstand laden', starter: 'Dein Starter', weather: 'Wetter',
    loadRom: 'Randomizer-ROM laden', romActive: 'Randomisiert:', romRemove: 'Randomizer-Daten entfernen – wieder die Original-Teams',
    romReading: 'Lese ROM …', romError: 'Das ist keine passende ROM: Platin (.nds) bzw. Omega Rubin / Alpha Saphir (.3ds/.cxi, entschlüsselt).',
    romHint: 'Für Randomizer-Runs: Lade deine randomisierte ROM (.nds) – dann zeigt der Planer die echten Teams deines Spiels. Gelesen werden nur Trainer und wilde Pokémon (ca. 200 KB) – das gilt dann auch für Karte und Run-Dashboard. Die Datei bleibt auf deinem Gerät.',
    randoTag: 'Randomizer',
    wNone: 'Kein Wetter', wSun: 'Sonne', wRain: 'Regen', wSand: 'Sandsturm',
    tabStory: 'Story', tabPost: 'Nach der Liga', tabAll: 'Alle Trainer',
    searchPlaceholder: 'Trainer, Ort oder Pokémon suchen…',
    footNote: 'Teams, Attacken, DVs, Wesen und Fähigkeiten aus dem Spielcode von Platin (pret/pokeplatinum) oder aus deiner randomisierten ROM, berechnet wie im Spiel. Schaden nach der Gen-4-Formel des Schadens-Rechners – ohne Statusänderungen im Kampf. ROM-Hacks wie Renegade Platinum haben andere Teams.',
    pickTitle: 'Pokémon aus der Box', pickSearch: 'Suchen…',
    loadError: 'Die Kampfdaten konnten nicht geladen werden.',
    saveError: 'Das ist kein Spielstand von Platin (.sav/.dsv) oder Omega Rubin / Alpha Saphir („main“ von Citra).',
    saveOtherGame: g => `Das ist ein Spielstand von ${g} – wähle oben unter „Spiel wählen“ dieses Spiel, dann ist er hier.`,
    footNoteOras: 'Teams, Attacken, DVs, Wesen und Fähigkeiten aus der ROM von Omega Rubin / Alpha Saphir oder aus deiner randomisierten – berechnet wie im Spiel (das Wesen eines Trainer-Pokémon ist bei jedem Kampf dasselbe), Mega-Entwicklung wie im Kampf. Schaden nach der Gen-6-Formel des Schadens-Rechners – ohne Statusänderungen im Kampf.',
    natureUnknown: 'unbekannt (neutral gerechnet)',
    natureReload: 'unbekannt – dein Randomizer-Stand ist älter: lade die Randomizer-ROM einmal neu, dann stehen hier Wesen und DVs wie im Spiel',
    footNoteRb: 'Teams, Level, Attacken (mit den Sonderattacken der Arenaleiter, Top Vier und des Champs) und DVs aus dem Spielcode von Rot / Blau (pret/pokered). Schaden nach der Gen-1-Formel des Schadens-Rechners mit Orden-Bonus, Volltreffer nach Basis-Initiative – ohne Statusänderungen im Kampf. Spielstände von Rot / Blau kann der Hub noch nicht lesen: Stell dein Team unter „Eigenes Team“ zusammen.',
    footNoteYellow: 'Teams, Level, Attacken (mit den Sonderattacken, die Gelb vielen Trainern gibt) und DVs aus dem Spielcode von Gelb (pret/pokeyellow), dazu Jessie & James. Das Team des Rivalen hängt ab dem Pokémon-Turm davon ab, wozu sich sein Evoli entwickelt. Schaden nach der Gen-1-Formel des Schadens-Rechners mit Orden-Bonus, Volltreffer nach Basis-Initiative – ohne Statusänderungen im Kampf. Spielstände von Gelb kann der Hub noch nicht lesen: Stell dein Team unter „Eigenes Team“ zusammen.',
    special: 'Spez.', itemsPerMon: 'Items je Pokémon', badgeBoost: list => `Orden-Bonus (×1,125): ${list}`,
    manualNoteOld: 'Ohne Spielstand: DVs wie bei den Trainern (Angriff 9, sonst 8), keine Statuspunkte. Antippen zum Bearbeiten.',
    noTeamTextOld: 'Stell dein Team von Hand zusammen oder übernimm es aus Solo oder Duo (oben unter „Eigenes Team“).',
    version: 'Edition', versionOr: 'Omega Rubin', versionAs: 'Alpha Saphir',
    rivalMay: 'Rivalin Maike', rivalBrendan: 'Rivale Brix',
    rivalEevee: 'Evoli des Rivalen',
    eeveeHow: { jolteon: 'Labor und Route 22 gewonnen', flareon: 'Labor gewonnen, Route 22 nicht', vaporeon: 'Labor verloren' },
    noSaveTitle: 'Kein Spielstand geladen',
    noSaveText: 'Lade deinen Spielstand – dann siehst du für jedes Gegner-Pokémon, wer aus deinem Team es am besten schafft. Spielstände aus dem Save-Viewer sind sofort da.',
    badges: n => `${n} Orden`, addBox: '+ Box', resetTeam: '↺ Team', removeMon: 'Aus der Planung nehmen',
    manualTab: 'Eigenes Team', addMon: '+ Pokémon', fromSolo: 'Aus Solo', fromDuo1: 'Aus Duo (Spieler 1)', fromDuo2: 'Aus Duo (Spieler 2)',
    pickSpecies: 'Pokémon wählen', editMon: 'Bearbeiten', replaceTeam: 'Dein eigenes Team hier ersetzen?', allToCap: lv => `Alle auf Lv. ${lv}`,
    manualNote: 'Ohne Spielstand: DVs 15, keine EVs, kein Item angenommen. Antippen zum Bearbeiten.',
    noTeamTitle: 'Noch kein Team', noTeamText: 'Lade deinen Spielstand – oder stelle dein Team von Hand zusammen bzw. übernimm es aus Solo oder Duo (oben unter „Eigenes Team“).',
    levelLabel: 'Level', natureLabel: 'Wesen', abilityLabel: 'Fähigkeit', movesLabel: 'Attacken', noMove: '—',
    learnable: 'Lernt es im Spiel', otherMoves: 'Alle anderen Attacken', suggestMoves: 'Level-Attacken vorschlagen',
    changeMon: 'Anderes Pokémon', done: 'Fertig', removeFromTeam: 'Entfernen',
    movesOffline: 'Die Lernliste konnte nicht geladen werden (offline?) – Attacken bitte selbst wählen.',
    randoMoves: 'Randomizer: Vorgeschlagen sind die Attacken aus dem Originalspiel – bitte anpassen.',
    notInPlatinum: n => `${n} Pokémon gibt es in diesem Spiel nicht und ${n === 1 ? 'wurde' : 'wurden'} übersprungen.`,
    importFailed: 'Übernahme fehlgeschlagen – PokéAPI nicht erreichbar (offline?).',
    close: 'Schließen', fightLabel: 'Kampf',
    next: 'Nächster Kampf', fightNo: (i, n) => `Kampf ${i} von ${n}`, levelCap: 'Level-Cap',
    double: 'Doppelkampf', tagWith: p => `zusammen mit ${p}`, heals: 'Heilt im Kampf', onMap: 'Auf der Karte',
    rivalBy: p => `Team passend zu deinem Starter ${p}`,
    rivalEvo: p => `Team, wenn sein Evoli zu ${p} wird`,
    ability: 'Fähigkeit', item: 'Item', nature: 'Wesen', ivs: 'DVs', noItem: '—', neutral: 'neutral',
    stat: ['KP', 'Ang', 'Vert', 'Init', 'SpAng', 'SpVert'],
    cat: { 2: 'Phys.', 3: 'Spez.', 1: 'Status' }, prio: p => `Priorität ${p > 0 ? '+' : ''}${p}`,
    vsTeam: 'Gegen dein Team', you: 'Du', foe: 'Gegner',
    faster: 'schneller', slower: 'langsamer', speedTie: 'gleich schnell',
    hko: n => (n === 1 ? 'K.O. mit 1 Treffer' : `K.O. in ${n} Treffern`),
    hkoChance: (p, n) => `${p} %: K.O. ${n === 1 ? 'mit 1 Treffer' : `in ${n} Treffern`}`,
    noKo: 'kein K.O. in 4 Treffern', noDamage: 'kein Schaden', immune: 'wirkungslos', fails: 'wirkt nicht (Level zu niedrig)',
    ohkoMove: p => `K.O. bei Treffer (${p} %)`,
    win: 'gewinnt', trade: 'knapp', lose: 'verliert', best: 'Beste Antwort',
    // Konter-Finder (counter.js)
    counterTitle: 'Konter zum Fangen', counterBusy: 'Wird berechnet …',
    counterSum: (n, k) => `${n} Arten vor diesem Kampf fangbar – diese ${k} halten das Team am besten aus`,
    counterNone: 'Vor diesem Kampf ist noch nichts fangbar – nur dein Starter.',
    counterHow: lv => `Gerechnet mit Lv. ${lv} (Level-Cap), den Level-Attacken bis dahin und Entwicklungen per Level; DVs 15, ohne Items und TMs. Fangbar heißt: Gebiete bis zu diesem Kampf im Spielverlauf – Angel ab dem 1. Orden, Profiangel ab Route 209, Surfer ab Elyses; ohne Schwärme, Pokéradar, Honigbäume und Geschenke.`,
    counterRando: 'Wilde Pokémon und Entwicklungen aus deinem gewürfelten Spiel.',
    counterRandoOld: 'Wilde Pokémon aus deinem gewürfelten Spiel, Entwicklungen wie im Original – lade die ROM einmal neu, dann zählen auch die Entwicklungen aus deinem Spiel.',
    counterError: 'Die Daten für den Konter-Finder fehlen (offline?).',
    counterFrom: n => `aus ${n}`, counterBeats: (w, n, c) => `schlägt ${w} von ${n}${c ? ` · ${c} knapp` : ''}`,
    counterAll: n => `Alle ${n} zeigen`, counterLess: 'Weniger zeigen', counterAdd: 'Ins eigene Team', counterAdded: 'Im eigenen Team',
    counterMoves: 'Attacken', counterVs: (n, lv) => `gegen ${n} (Lv. ${lv})`, counterHowTo: { land: 'Gras/Höhle', surf: 'Surfer', old: 'Angel', good: 'Profiangel', super: 'Superangel', starter: 'Starter' },
    allMoves: 'Alle Attacken', yourMoves: 'Deine Attacken', theirMoves: 'Seine Attacken',
    crit: p => `Volltreffer: ${p}`, critKo: p => `mit Volltreffer ${p} % K.O.`,
    warnTitle: 'Achtung', overCap: (c, list) => `Über dem Level-Cap ${c}: ${list}`,
    danger: (me, list) => `${me} fällt mit einem Treffer gegen: ${list}`,
    noThreats: 'Kein Gegner-Pokémon kann eins deiner Pokémon mit einem Treffer besiegen (ohne Volltreffer).',
    hits: (a, b) => (a === b ? `${a}×` : `${a}–${b}×`),
    n: {
      intim: 'inkl. Einschüchterung (−1 Angriff)', explosion: 'halbiert die Verteidigung, besiegt den Anwender',
      fixed: 'fester Schaden', flail: 'stärker bei wenig KP (hier volle KP)', eruption: 'schwächer bei wenig KP (hier volle KP)',
      payback: 'doppelt, wenn langsamer', revenge: 'doppelt nach erlittenem Treffer (Priorität −4)',
      magnitude: 'Stärke zufällig (Durchschnitt)', charge: 'braucht eine Runde zum Aufladen', recharge: 'danach eine Runde Pause',
      berry: 'Beere halbiert den ersten Treffer', future: 'trifft nach 2 Runden, ohne Typ', facade: 'doppelt mit Statusproblem',
      brine: 'doppelt, wenn das Ziel unter halben KP ist', rollout: 'wird jede Runde stärker', return: 'nach Freundschaft',
      returnFoe: 'Freundschaft des Gegners angenommen (70)', returnFoeOras: 'Freundschaft des Gegners wie im Spiel', hiddenPower: 'Kraftreserve', firstTurn: 'nur in der ersten Runde',
      variable: 'Stärke hängt von der Situation ab', reckless: 'Rückstoß',
      rechargeGen1: 'danach eine Runde Pause – außer er besiegt das Ziel', ohkoGen1: 'trifft nur, wenn schneller',
    },
  },
  en: {
    title: 'Boss Planner',
    gameBadge: 'Platinum',
    subtitle: 'Every battle with the full enemy team – and how your team from your save file does against it.',
    loadSave: 'Load save file', starter: 'Your starter', weather: 'Weather',
    loadRom: 'Load randomizer ROM', romActive: 'Randomized:', romRemove: 'Remove randomizer data – back to the original teams',
    romReading: 'Reading ROM …', romError: 'This is not a matching ROM: Platinum (.nds) or Omega Ruby / Alpha Sapphire (.3ds/.cxi, decrypted).',
    romHint: 'For randomizer runs: load your randomized ROM (.nds) and the planner shows the real teams of your game. Only trainers and wild Pokémon are read (about 200 KB) – this then also applies to the map and run dashboard. The file stays on your device.',
    randoTag: 'Randomizer',
    wNone: 'No weather', wSun: 'Sun', wRain: 'Rain', wSand: 'Sandstorm',
    tabStory: 'Story', tabPost: 'Post-game', tabAll: 'All trainers',
    searchPlaceholder: 'Search trainer, place or Pokémon…',
    footNote: 'Teams, moves, IVs, natures and abilities from the Platinum game code (pret/pokeplatinum) or from your randomized ROM, generated like in the game. Damage uses the Gen 4 formula of the Damage Calculator – without stat changes during battle. ROM hacks such as Renegade Platinum have different teams.',
    pickTitle: 'Pokémon from your boxes', pickSearch: 'Search…',
    loadError: 'The battle data could not be loaded.',
    saveError: 'This is not a Platinum (.sav/.dsv) or Omega Ruby / Alpha Sapphire save file (“main” from Citra).',
    saveOtherGame: g => `This is a ${g} save – choose that game above under “Choose game” and it shows up here.`,
    footNoteOras: 'Teams, moves, IVs, natures and abilities from the Omega Ruby / Alpha Sapphire ROM or your randomized one – generated like in the game (a trainer Pokémon has the same nature in every battle), Mega Evolution like in battle. Damage uses the Gen 6 formula of the Damage Calculator – without stat changes during battle.',
    natureUnknown: 'unknown (treated as neutral)',
    natureReload: 'unknown – your randomizer data is older: load the randomizer ROM again once, then natures and IVs show as in the game',
    footNoteRb: 'Teams, levels, moves (with the special moves of the Gym Leaders, Elite Four and Champion) and DVs from the Red / Blue game code (pret/pokered). Damage uses the Gen 1 formula of the Damage Calculator with badge boosts, critical hits based on base Speed – without stat changes during battle. The hub cannot read Red / Blue save files yet: build your team under “Own team”.',
    footNoteYellow: 'Teams, levels, moves (with the special moves Yellow gives to many trainers) and DVs from the Yellow game code (pret/pokeyellow), plus Jessie & James. From the Pokémon Tower on, the rival’s team depends on what his Eevee evolves into. Damage uses the Gen 1 formula of the Damage Calculator with badge boosts, critical hits based on base Speed – without stat changes during battle. The hub cannot read Yellow save files yet: build your team under “Own team”.',
    special: 'Spc', itemsPerMon: 'Items per Pokémon', badgeBoost: list => `Badge boost (×1.125): ${list}`,
    manualNoteOld: 'Without a save: DVs like the trainers (Attack 9, others 8), no stat experience. Tap to edit.',
    noTeamTextOld: 'Build your team by hand or take it over from Solo or Duo (above under “Own team”).',
    version: 'Version', versionOr: 'Omega Ruby', versionAs: 'Alpha Sapphire',
    rivalMay: 'rival May', rivalBrendan: 'rival Brendan',
    rivalEevee: 'Rival’s Eevee',
    eeveeHow: { jolteon: 'won in the lab and on Route 22', flareon: 'won in the lab, not on Route 22', vaporeon: 'lost in the lab' },
    noSaveTitle: 'No save file loaded',
    noSaveText: 'Load your save file – then you see, for every enemy Pokémon, who on your team handles it best. Saves from the Save Viewer are available right away.',
    badges: n => `${n} badges`, addBox: '+ Box', resetTeam: '↺ Team', removeMon: 'Remove from planning',
    manualTab: 'Own team', addMon: '+ Pokémon', fromSolo: 'From Solo', fromDuo1: 'From Duo (player 1)', fromDuo2: 'From Duo (player 2)',
    pickSpecies: 'Choose Pokémon', editMon: 'Edit', replaceTeam: 'Replace your own team here?', allToCap: lv => `All to Lv. ${lv}`,
    manualNote: 'Without a save: IVs 15, no EVs, no item assumed. Tap to edit.',
    noTeamTitle: 'No team yet', noTeamText: 'Load your save file – or build your team by hand or take it over from Solo or Duo (above under “Own team”).',
    levelLabel: 'Level', natureLabel: 'Nature', abilityLabel: 'Ability', movesLabel: 'Moves', noMove: '—',
    learnable: 'Learns it in this game', otherMoves: 'All other moves', suggestMoves: 'Suggest level-up moves',
    changeMon: 'Other Pokémon', done: 'Done', removeFromTeam: 'Remove',
    movesOffline: 'The learnset could not be loaded (offline?) – please pick the moves yourself.',
    randoMoves: 'Randomizer: the suggested moves are from the original game – please adjust.',
    notInPlatinum: n => `${n} Pokémon ${n === 1 ? 'does' : 'do'} not exist in this game and ${n === 1 ? 'was' : 'were'} skipped.`,
    importFailed: 'Import failed – PokéAPI not reachable (offline?).',
    close: 'Close', fightLabel: 'Battle',
    next: 'Next battle', fightNo: (i, n) => `Battle ${i} of ${n}`, levelCap: 'Level cap',
    double: 'Double battle', tagWith: p => `together with ${p}`, heals: 'Heals in battle', onMap: 'On the map',
    rivalBy: p => `Team for your starter ${p}`,
    rivalEvo: p => `Team if his Eevee evolves into ${p}`,
    ability: 'Ability', item: 'Item', nature: 'Nature', ivs: 'IVs', noItem: '—', neutral: 'neutral',
    stat: ['HP', 'Atk', 'Def', 'Spe', 'SpA', 'SpD'],
    cat: { 2: 'Phys.', 3: 'Spec.', 1: 'Status' }, prio: p => `Priority ${p > 0 ? '+' : ''}${p}`,
    vsTeam: 'Against your team', you: 'You', foe: 'Foe',
    faster: 'faster', slower: 'slower', speedTie: 'speed tie',
    hko: n => (n === 1 ? 'OHKO' : `${n}HKO`),
    hkoChance: (p, n) => `${p} % to ${n === 1 ? 'OHKO' : `${n}HKO`}`,
    noKo: 'no KO in 4 hits', noDamage: 'no damage', immune: 'no effect', fails: 'fails (level too low)',
    ohkoMove: p => `KO if it hits (${p} %)`,
    win: 'wins', trade: 'close', lose: 'loses', best: 'Best answer',
    counterTitle: 'Counters to catch', counterBusy: 'Calculating …',
    counterSum: (n, k) => `${n} species catchable before this fight – these ${k} hold up best against the team`,
    counterNone: 'Nothing is catchable before this fight yet – only your starter.',
    counterHow: lv => `Calculated at Lv. ${lv} (level cap) with the level-up moves up to then and level evolutions; IVs 15, no items or TMs. Catchable means: areas up to this fight in the story – Old Rod from the 1st badge, Good Rod from Route 209, Surf from Celestic Town; no swarms, Poké Radar, Honey trees or gifts.`,
    counterRando: 'Wild Pokémon and evolutions from your randomized game.',
    counterRandoOld: 'Wild Pokémon from your randomized game, evolutions as in the original – load the ROM again once to use the evolutions from your game too.',
    counterError: 'The counter finder data is missing (offline?).',
    counterFrom: n => `from ${n}`, counterBeats: (w, n, c) => `beats ${w} of ${n}${c ? ` · ${c} close` : ''}`,
    counterAll: n => `Show all ${n}`, counterLess: 'Show fewer', counterAdd: 'Add to own team', counterAdded: 'In own team',
    counterMoves: 'Moves', counterVs: (n, lv) => `vs. ${n} (Lv. ${lv})`, counterHowTo: { land: 'grass/cave', surf: 'Surf', old: 'Old Rod', good: 'Good Rod', super: 'Super Rod', starter: 'Starter' },
    allMoves: 'All moves', yourMoves: 'Your moves', theirMoves: 'Their moves',
    crit: p => `Crit: ${p}`, critKo: p => `${p} % KO with a crit`,
    warnTitle: 'Watch out', overCap: (c, list) => `Above the level cap ${c}: ${list}`,
    danger: (me, list) => `${me} goes down in one hit to: ${list}`,
    noThreats: 'No enemy Pokémon can KO one of yours in a single hit (without a crit).',
    hits: (a, b) => (a === b ? `${a}×` : `${a}–${b}×`),
    n: {
      intim: 'incl. Intimidate (−1 Attack)', explosion: 'halves Defense, faints the user',
      fixed: 'fixed damage', flail: 'stronger at low HP (full HP here)', eruption: 'weaker at low HP (full HP here)',
      payback: 'doubled when moving second', revenge: 'doubled after being hit (priority −4)',
      magnitude: 'random power (average)', charge: 'needs a turn to charge', recharge: 'must recharge afterwards',
      berry: 'berry halves the first hit', future: 'hits two turns later, typeless', facade: 'doubled with a status condition',
      brine: 'doubled if the target is below half HP', rollout: 'gets stronger every turn', return: 'based on friendship',
      returnFoe: 'enemy friendship assumed (70)', returnFoeOras: 'enemy friendship as in the game', hiddenPower: 'Hidden Power', firstTurn: 'first turn only',
      variable: 'power depends on the situation', reckless: 'recoil',
      rechargeGen1: 'must recharge afterwards – unless it knocks out the target', ohkoGen1: 'only hits if the user is faster',
    },
  },
};
const tr = () => TEXT[window.LANG] || TEXT.de;
const isEn = () => window.LANG === 'en';
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const pct = x => (x >= 10 ? Math.round(x) : Math.round(x * 10) / 10).toLocaleString(isEn() ? 'en-US' : 'de-DE');

// ── Spiel und Spieldaten ──────────────────────────────────────────────────────
// Wie das Hub-Spiel. PT = Spieldaten des Spiels (data-pt.js / data-oras.js; Rot / Blau: Namen aus data-pt.js, Werte
// aus bosses-rb.json). saves/rom/weather: false = gibt es für das Spiel (noch) nicht. trainerDir: Ordner der Sprites.
const GAMES = {
  pt: { key: 'pt', data: () => window.PT_DATA, file: 'bosses.json', gen: 4, vg: 'platinum', maxSpecies: 493,
    sprites: 'generation-iv/platinum/', starters: ['turtwig', 'chimchar', 'piplup'], starterBase: 387, starterKey: 'bosse-starter', manualKey: 'bosse-manual-team' },
  oras: { key: 'oras', data: () => window.ORAS_DATA, file: 'bosses-oras.json', gen: 6, vg: 'omega-ruby-alpha-sapphire', maxSpecies: 721,
    sprites: 'generation-vi/omega-ruby-alpha-sapphire/', starters: ['treecko', 'torchic', 'mudkip'], starterBase: 252, starterKey: 'bosse-starter-oras', manualKey: 'bosse-manual-team-oras',
    foot: 'footNoteOras' },
  rb: { key: 'rb', data: () => window.PT_DATA, file: 'bosses-rb.json', gen: 1, vg: 'red-blue', maxSpecies: 151,
    sprites: 'generation-i/red-blue/transparent/', starters: ['bulbasaur', 'charmander', 'squirtle'], starterBase: 1, starterKey: 'bosse-starter-rb', manualKey: 'bosse-manual-team-rb',
    trainerDir: 'rb/', saves: false, rom: false, weather: false, name: { de: 'Rot / Blau', en: 'Red / Blue' }, foot: 'footNoteRb' },
  // Gelb: Pikachu ist immer dein Starter – die Auswahl gilt hier Evolis Entwicklung beim Rivalen (starterIds: Blitza,
  // Flamara, Aquana), danach richten sich seine Teams ab dem Pokémon-Turm (bosses-yellow.json, story[].ids)
  yellow: { key: 'yellow', data: () => window.PT_DATA, file: 'bosses-yellow.json', gen: 1, vg: 'yellow', maxSpecies: 151,
    sprites: 'generation-i/yellow/transparent/', starters: ['jolteon', 'flareon', 'vaporeon'], starterIds: [135, 136, 134], rivalEevee: true,
    starterKey: 'bosse-starter-yellow', manualKey: 'bosse-manual-team-yellow',
    trainerDir: 'yellow/', saves: false, rom: false, weather: false, name: { de: 'Gelb', en: 'Yellow' }, foot: 'footNoteYellow' },
};
const HUB_GAMES = { 'omega-rot-alpha-saphir': 'oras', 'rot-blau': 'rb', gelb: 'yellow' };
const gameOf = () => HUB_GAMES[window.PokeHubGame && window.PokeHubGame.get()] || 'pt';
const trainerSprite = x => (x && x.c ? `sprites/${G.trainerDir || ''}${x.c.toLowerCase()}.png` : null);
let G = GAMES[gameOf()];
let PT = G.data();
const T = () => PT.text[isEn() ? 'en' : 'de'];
const TYPES = ['normal', 'fighting', 'flying', 'poison', 'ground', 'rock', 'bug', 'ghost', 'steel', 'fire', 'water', 'grass',
  'electric', 'psychic', 'ice', 'dragon', 'dark', 'fairy'];
// Typfarben wie im Save-Viewer (Reihenfolge = Typ-Index der Spieldaten)
const TYPE_HEX = ['#bbbbaa', '#bb5544', '#96caff', '#9553cd', '#a67439', '#bbaa66', '#92c12a', '#6e4370', '#aaaabb',
  '#ff421c', '#2c9be3', '#62bc5a', '#ffdc00', '#ff6380', '#74cfc0', '#5670be', '#4e4545', '#ec8fe6', '#68a090'];   // 18 = ??? (Typ von Fluch in Gen 4)
const SPR = 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites';
const gameSpr = () => `${SPR}/pokemon/versions/${G.sprites}`;
// Große Bilder: OR/AS als 3D-Renderbild aus Pokémon HOME (weich skaliert, img.is-3d), fehlt es, das ORAS-Sprite
const HOME_SPR = `${SPR}/pokemon/other/home/`;
const bigDir = () => (G.key === 'oras' ? HOME_SPR : gameSpr());
const spriteKey = (sp, form) => (form && PT.formSprites && PT.formSprites[`${sp}-${form}`]) || sp;
const bigImg = (cls, sp, form) => `<img class="${cls}${G.key === 'oras' ? ' is-3d' : ''}" src="${bigDir()}${spriteKey(sp, form)}.png"` +
  (G.key === 'oras' ? ` data-fb="${gameSpr()}${spriteKey(sp, form)}.png" onerror="if(this.dataset.fb&&this.src!==this.dataset.fb)this.src=this.dataset.fb"` : '') + ` alt="" loading="lazy">`;
const ICON_SPR = `${SPR}/pokemon/versions/generation-vii/icons/`;
const key = s => String(s || '').toLowerCase().replace(/[^a-z]/g, ''); // englischer Name → Schlüssel
const abilityKey = m => key(PT.text.en.abilities[m.ability]);
const itemKey = m => key(PT.text.en.items[m.item]);
const moveKey = id => key(PT.text.en.moves[id]);

// Items und Fähigkeiten, die den Schaden ändern (Gen 4)
const TYPE_ITEMS = {
  silkscarf: 'normal', blackbelt: 'fighting', sharpbeak: 'flying', poisonbarb: 'poison', softsand: 'ground', hardstone: 'rock',
  silverpowder: 'bug', spelltag: 'ghost', metalcoat: 'steel', charcoal: 'fire', mysticwater: 'water', miracleseed: 'grass',
  magnet: 'electric', twistedspoon: 'psychic', nevermeltice: 'ice', dragonfang: 'dragon', blackglasses: 'dark',
  flameplate: 'fire', splashplate: 'water', zapplate: 'electric', meadowplate: 'grass', icicleplate: 'ice', fistplate: 'fighting',
  toxicplate: 'poison', earthplate: 'ground', skyplate: 'flying', mindplate: 'psychic', insectplate: 'bug', stoneplate: 'rock',
  spookyplate: 'ghost', dracoplate: 'dragon', dreadplate: 'dark', ironplate: 'steel', pixieplate: 'fairy',
  oddincense: 'psychic', rockincense: 'rock', roseincense: 'grass', waveincense: 'water',
};
const RESIST_BERRIES = {
  occaberry: 'fire', passhoberry: 'water', wacanberry: 'electric', rindoberry: 'grass', yacheberry: 'ice', chopleberry: 'fighting',
  kebiaberry: 'poison', shucaberry: 'ground', cobaberry: 'flying', payapaberry: 'psychic', tangaberry: 'bug', chartiberry: 'rock',
  kasibberry: 'ghost', habanberry: 'dragon', colburberry: 'dark', babiriberry: 'steel', chilanberry: 'normal', roseliberry: 'fairy',
};
const PUNCH = new Set(['bulletpunch', 'cometpunch', 'dizzypunch', 'drainpunch', 'dynamicpunch', 'firepunch', 'focuspunch', 'hammerarm',
  'icepunch', 'machpunch', 'megapunch', 'meteormash', 'shadowpunch', 'skyuppercut', 'thunderpunch']);
const RECOIL = new Set(['RECOIL_HALF', 'RECOIL_QUARTER', 'RECOIL_THIRD', 'RECOIL_BURN_HIT', 'RECOIL_PARALYZE_HIT', 'CRASH_ON_MISS']);
const HIGH_CRIT = new Set(['HIGH_CRITICAL', 'HIGH_CRITICAL_BURN_HIT', 'HIGH_CRITICAL_POISON_HIT', 'CHARGE_TURN_HIGH_CRIT', 'CHARGE_TURN_HIGH_CRIT_FLINCH']);
// Gen 6: Biss- und Puls-Attacken (Titankiefer, Megawumme), Typ-Fähigkeiten für Normal-Attacken
const BITE = new Set(['bite', 'crunch', 'firefang', 'icefang', 'thunderfang', 'poisonfang', 'hyperfang']);
const PULSE = new Set(['aurasphere', 'darkpulse', 'dragonpulse', 'waterpulse', 'originpulse']);
const ATE = { pixilate: 17, aerilate: 2, refrigerate: 14 };
// Attacken, deren Schaden sich nicht sinnvoll vorab rechnen lässt
const SKIP = new Set(['COUNTER', 'MIRROR_COAT', 'METAL_BURST', 'BIDE', 'SET_HP_EQUAL_TO_USER', 'BEAT_UP', 'SPIT_UP',
  'RANDOM_POWER_MAYBE_HEAL', 'FLING', 'NATURAL_GIFT']);

// ── Zustand ───────────────────────────────────────────────────────────────────
let B = null;                 // bosses.json
// Gemerkter Starter bzw. Evoli des Rivalen – nur, wenn er zum Spiel gehört (alte oder fremde Werte: der erste)
function savedStarter() {
  const s = localStorage.getItem(G.starterKey) || '';
  return G.starters.includes(s.replace(/-f$/, '')) ? s : G.starters[0];
}
const state = {
  list: 'story', fight: null, search: '', weather: '', starter: savedStarter(),
  version: localStorage.getItem('bosse-oras-version') === 'as' ? 'as' : 'or',   // Omega Rubin / Alpha Saphir
  saves: [], save: 0, team: [], open: new Set(),
  rando: loadRando(),         // Teams aus einer randomisierten ROM (rando.js), sonst null
  counter: { open: true, all: false, row: null },   // Konter-Finder: aufgeklappt, alle zeigen, offener Kandidat
};

// Randomizer-Daten bleiben auf dem Gerät (localStorage, damit sie auch im Backup landen)
// Nur der Stand des gewählten Spiels zählt (Platin-Stände haben kein „game“)
function loadRando() {
  let r = null;
  try { r = JSON.parse(localStorage.getItem('bosse-rando') || 'null'); } catch (e) { r = null; }
  return r && (r.game || 'pt') === G.key ? r : null;
}

// ── Kämpfer ───────────────────────────────────────────────────────────────────
// Basiswerte, Typen, Fähigkeiten: aus der randomisierten ROM, falls dort geändert; Formen wie im Spiel
function personalOf(sp, form) {
  const over = (state.rando && state.rando.personal) || {};
  const get = i => over[i] || PT.personal[i];
  const p = get(sp);
  return (p && form > 0 && form < p[12] && p[13] > 0 ? get(p[13] + form - 1) : null) || p || [];
}
// Starter-Art zum Schlüssel (OR/AS: „-f“ = du spielst als Mädchen, Rivale ist dann Brix)
const starterSpecies = key => {
  const i = G.starters.indexOf(String(key).replace(/-f$/, ''));
  if (G.starterIds) return G.starterIds[i];                          // Gelb: Evolis Entwicklung beim Rivalen
  return state.rando && state.rando.starters ? state.rando.starters[i] : G.starterBase + i * 3;
};

// Statuswerte wie im Spiel; Gen 1/2: DVs 0–15 (DMG rechnet mit DV × 2) und Statuspunkte statt FP, ohne Wesen
function statsOf(base, ivs, evs, level, nature, sp) {
  if (G.gen > 2) return PtSave.calcStats(base, ivs, evs, level, nature, sp);
  return base.map((b, i) => (i === 0 ? DMG.calcHP(G.gen, b, ivs[0] * 2, evs[0], level) : DMG.calcStat(G.gen, b, ivs[i] * 2, evs[i], level, 0)));
}
// Gen 1: Orden-Bonus für deine Pokémon (ApplyBadgeStatBoosts) – Felsorden Angriff, Donnerorden Verteidigung,
// Seelenorden Initiative, Vulkanorden Spezial, je + ⅛ (höchstens 999). Volltreffer rechnen ohne (raw).
const BADGE_BOOST = [[0, [1]], [2, [2]], [4, [3]], [6, [4, 5]]];
// Orden vor einem Kampf: aus dem Spielstand, sonst die Arenaleiter, die in der Story vor diesem Kampf kommen
// (Kämpfe außerhalb der Story: vor dem ersten Story-Kampf mit mindestens gleichem Level-Cap)
function badgesFor(id) {
  const sv = currentSave();
  if (sv && sv.data.trainer.badges) return sv.data.trainer.badges.map(Boolean);
  const story = storyList(), tt = trainerOf(id);
  let si = story.findIndex(g => Object.values(g.ids).includes(id));
  if (si < 0 && tt) si = story.findIndex(g => capOf(trainerOf(groupId(g))) >= capOf(tt));
  if (si < 0) si = story.length;
  return badgeLeaders().map(key => { const i = story.findIndex(g => g.key === key); return i >= 0 && i < si; });
}
function boosted(m, badges) {
  if (G.gen !== 1) return m;
  const stats = [...m.stats];
  BADGE_BOOST.forEach(([b, idx]) => { if (badges[b]) idx.forEach(i => { stats[i] = Math.min(999, stats[i] + Math.floor(stats[i] / 8)); }); });
  return { ...m, stats, raw: m.stats };
}

// Gemeinsame Form für Gegner und eigene Pokémon
// Mega-Stein der eigenen Art (OR/AS, Index 8): im Kampf Mega-Form mit deren Werten, Typen und Fähigkeit
function megaName(sp, mega) {
  const n = T().species[sp] || `#${sp}`;
  if (!mega) return n;
  const two = ((B && B.megas && B.megas[sp]) || []).length > 1;
  return `${isEn() ? 'Mega ' : 'Mega-'}${n}${two ? (mega === 1 ? ' X' : ' Y') : ''}`;
}
function foeMon(p) {
  const [sp, baseForm, level, item, moves, nature, baseAbility, iv, mega] = p;
  const form = mega || baseForm;
  const per = personalOf(sp, form);
  const ability = mega ? (per[10] || baseAbility) : baseAbility;
  const base = per.slice(0, 6);
  const ivs = Array.isArray(iv) ? iv : [iv, iv, iv, iv, iv, iv]; // Liste = vom Spiel gewürfelte DVs
  return {
    // Omega Rubin / Alpha Saphir: Freundschaft 255, mit Frustration 0 (so setzt das Spiel sie); sonst angenommen 70
    side: 'foe', species: sp, form, level, item, moves, nature, ability, ivs, friendship: G.key === 'oras' ? ((moves || []).includes(218) ? 0 : 255) : 70, base,
    types: per[6] === per[7] ? [per[6]] : [per[6], per[7]],
    stats: statsOf(base, ivs, [0, 0, 0, 0, 0, 0], level, nature, sp),
    name: megaName(sp, mega), mega: !!mega,
  };
}
function ownMon(m) {
  // Hat der Randomizer Typen/Basiswerte geändert, gelten die (Team-Werte stehen schon richtig im Spielstand)
  let types = m.types, stats = m.stats;
  const over = state.rando && state.rando.personal;
  if (over && Object.keys(over).length) {
    const per = personalOf(m.species, m.form);
    if (per.length) {
      types = per[6] === per[7] ? [per[6]] : [per[6], per[7]];
      if (m.where && m.where.area !== 'party') stats = PtSave.calcStats(per.slice(0, 6), m.iv, m.ev, m.level, m.nature, m.species);
    }
  }
  return {
    side: 'me', species: m.species, form: m.form, level: m.level, item: m.item, moves: (m.moves || []).filter(Boolean),
    nature: m.nature, ability: m.ability, ivs: m.iv, friendship: m.friendship, types, stats,
    name: m.isNicknamed && m.nickname ? m.nickname : (T().species[m.species] || `#${m.species}`), key: monKey(m),
  };
}
const monKey = m => `${(m.pid >>> 0).toString(16)}-${m.tid}-${m.sid}`;

// Kraftreserve aus den DVs (Bit-Reihenfolge KP, Ang, Vert, Init, SpAng, SpVert)
function hiddenPower(m) {
  let a = 0, b = 0;
  for (let s = 0; s < 6; s++) { a += (m.ivs[s] & 1) << s; b += ((m.ivs[s] >> 1) & 1) << s; }
  return { type: Math.floor(a * 15 / 63) + 1, power: Math.floor(b * 40 / 63) + 30 };
}

function speedOf(m) {
  let s = m.stats[3];
  const it = itemKey(m), ab = abilityKey(m);
  if (it === 'choicescarf') s = Math.floor(s * 1.5);
  if (it === 'ironball' || it === 'machobrace') s = Math.floor(s / 2);
  if ((ab === 'chlorophyll' && state.weather === 'sun') || (ab === 'swiftswim' && state.weather === 'rain')) s *= 2;
  return s;
}

// ── Schaden ───────────────────────────────────────────────────────────────────
/*
 * Ergebnis je Attacke: { kind: 'dmg' | 'immune' | 'fail' | 'ohko' | null, rolls, critRolls, hits, notes, … }
 * rolls sind die 16 möglichen Schadenswerte eines Treffers; hits = Verteilung der Trefferzahl bei Mehrfachtreffern.
 */
function calcMove(att, def, mid) {
  const mi = PT.moveInfo[mid];
  if (!mi) return null;
  const [baseType, , basePower, acc, cat] = mi;
  if (cat === 1) return null;
  const [prio, eff] = B.moveExtra[mid] || [0, 'HIT'];
  const t = tr();
  const notes = [];
  const out = (o) => ({ mid, prio, acc, cat, notes, ...o });
  if (SKIP.has(eff)) return null;

  const aAb = abilityKey(att), aIt = itemKey(att), dIt = itemKey(def);
  const dAb = aAb === 'moldbreaker' ? '' : abilityKey(def);
  const defTypes = def.types.map(x => TYPES[x]);

  // Typ und Stärke
  let type = baseType, power = basePower, typeless = false, ate = false;
  if (eff === 'RANDOM_POWER_BASED_ON_IVS') { const hp = hiddenPower(att); type = hp.type; power = hp.power; }
  if (eff === 'CHANGE_TYPE_WITH_WEATHER' && state.weather) { type = { sun: 9, rain: 10, sand: 5 }[state.weather]; power = 100; }
  if (eff === 'HIT_IN_3_TURNS') { typeless = true; notes.push(t.n.future); }
  if (aAb === 'normalize') type = 0;
  if (G.gen >= 6 && type === 0 && ATE[aAb] != null) { type = ATE[aAb]; ate = true; }   // Feenschicht & Co.: ×1,3
  const tName = TYPES[type];
  const extra = B.moveExtra[mid] || [];   // [Priorität, Wirkung, Kontakt, Schlag, Zusatzwirkung] (Kontakt … nur OR/AS)

  // Typ-Wirkung und Fähigkeiten, die Attacken schlucken
  let effs = typeless ? [1] : DMG.typeEffs(tName, defTypes, G.gen);
  if (aAb === 'scrappy' && (tName === 'normal' || tName === 'fighting')) effs = effs.map(e => (e === 0 ? 1 : e));
  const mult = DMG.product(effs);
  const swallowed = (dAb === 'levitate' && tName === 'ground') || (dAb === 'flashfire' && tName === 'fire')
    || ((dAb === 'waterabsorb' || dAb === 'dryskin') && tName === 'water') || ((dAb === 'voltabsorb' || dAb === 'motordrive') && tName === 'electric')
    || (dAb === 'wonderguard' && !typeless && mult < 2)
    || (G.gen >= 5 && ((dAb === 'stormdrain' && tName === 'water') || (dAb === 'lightningrod' && tName === 'electric') || (dAb === 'sapsipper' && tName === 'grass')));
  if (mult === 0 || swallowed) return out({ kind: 'immune', type });

  // Feste Schäden und K.O.-Attacken
  const hp = def.stats[0];
  const fixed = dmg => out({ kind: 'dmg', type, rolls: new Array(16).fill(Math.min(dmg, hp)), critRolls: null, fixed: true, notes: [...notes, t.n.fixed] });
  if (eff === 'LEVEL_DAMAGE_FLAT') return fixed(att.level);
  if (eff === '20_DAMAGE_FLAT') return fixed(20);
  if (eff === '40_DAMAGE_FLAT') return fixed(40);
  if (eff === 'HALVE_HP') return fixed(Math.max(1, Math.floor(hp / 2)));
  if (eff === 'RANDOM_DAMAGE_1_TO_150_LEVEL') { // Psystoß: 0,5- bis 1,5-faches Level
    const rolls = Array.from({ length: 16 }, (_, i) => Math.max(1, Math.floor(att.level * (50 + Math.round(i * 100 / 15)) / 100)));
    return out({ kind: 'dmg', type, rolls, critRolls: null, fixed: true });
  }
  if (eff === 'ONE_HIT_KO' && G.gen === 1) {   // Gen 1: trifft nur, wer schneller ist (Level egal)
    notes.push(t.n.ohkoGen1);
    return speedOf(att) < speedOf(def) ? out({ kind: 'fail', type }) : out({ kind: 'ohko', type, chance: acc });
  }
  if (eff === 'ONE_HIT_KO') {
    if (def.level > att.level || dAb === 'sturdy') return out({ kind: 'fail', type });
    return out({ kind: 'ohko', type, chance: Math.min(100, acc + att.level - def.level) });
  }

  // Stärke je nach Situation
  if (eff === 'INCREASE_POWER_WITH_WEIGHT') {
    const w = B.weight[def.species] || 0;
    power = w < 100 ? 20 : w < 250 ? 40 : w < 500 ? 60 : w < 1000 ? 80 : w < 2000 ? 100 : 120;
  }
  if (eff === 'POWER_BASED_ON_LOW_SPEED') power = Math.min(150, Math.floor(25 * speedOf(def) / Math.max(1, speedOf(att))) + 1);
  if (eff === 'INCREASE_POWER_WITH_LESS_HP') { power = 20; notes.push(t.n.flail); }
  if (eff === 'DECREASE_POWER_WITH_LESS_USER_HP') { power = 150; notes.push(t.n.eruption); }
  if (eff === 'INCREASE_POWER_WITH_MORE_HP') power = 121;
  if (eff === 'POWER_BASED_ON_FRIENDSHIP') { power = Math.max(1, Math.floor(att.friendship * 10 / 25)); notes.push(att.side === 'foe' ? (G.key === 'oras' ? t.n.returnFoeOras : t.n.returnFoe) : t.n.return); }
  if (eff === 'POWER_BASED_ON_LOW_FRIENDSHIP') { power = Math.max(1, Math.floor((255 - att.friendship) * 10 / 25)); notes.push(att.side === 'foe' ? (G.key === 'oras' ? t.n.returnFoeOras : t.n.returnFoe) : t.n.return); }
  if (eff === 'HIGHER_POWER_WHEN_LOW_PP') power = 40;
  if (eff === 'INCREASE_POWER_WITH_MORE_STAT_UP') power = 60;
  if (eff === 'DOUBLE_POWER_WHEN_STATUSED') notes.push(t.n.facade);
  if (eff === 'DOUBLE_POWER_WHEN_BELOW_HALF') notes.push(t.n.brine);
  if (eff === 'DOUBLE_POWER_IF_MOVING_SECOND') { if (speedOf(att) < speedOf(def)) power *= 2; notes.push(t.n.payback); }
  if (eff === 'DOUBLE_POWER_IF_HIT') { power *= 2; notes.push(t.n.revenge); }
  if (eff === 'PSYWAVE') { power = 71; notes.push(t.n.magnitude); } // Intensität (heißt in den Daten so)
  if (eff === 'DOUBLE_POWER_EACH_TURN' || eff === 'DOUBLE_POWER_EACH_TURN_LOCK_INTO') notes.push(t.n.rollout);
  if (eff.startsWith('CHARGE_TURN') || eff === 'FLY' || eff === 'DIG' || eff === 'DIVE' || eff === 'BOUNCE' || eff === 'SHADOW_FORCE') notes.push(t.n.charge);
  if (eff === 'RECHARGE_AFTER') notes.push(G.gen === 1 ? t.n.rechargeGen1 : t.n.recharge);
  if (eff === 'ALWAYS_FLINCH_FIRST_TURN_ONLY') notes.push(t.n.firstTurn);
  if (eff === 'RANDOM_POWER_BASED_ON_IVS') notes.push(`${t.n.hiddenPower} ${T().types[type]} ${power}`);
  // Gen 5/6: Stärke aus dem Gewichts- bzw. Tempo-Verhältnis, Akrobatik ohne Item, Abschlag gegen Items
  if (eff === 'WEIGHT_RATIO') {
    const r = (B.weight[att.species] || 1) / Math.max(1, B.weight[def.species] || 1);
    power = r >= 5 ? 120 : r >= 4 ? 100 : r >= 3 ? 80 : r >= 2 ? 60 : 40;
  }
  if (eff === 'SPEED_RATIO') { const r = speedOf(att) / Math.max(1, speedOf(def)); power = r >= 4 ? 150 : r >= 3 ? 120 : r >= 2 ? 80 : r >= 1 ? 60 : 40; }
  if (eff === 'DOUBLE_POWER_WITHOUT_ITEM' && !att.item) power *= 2;
  if (G.gen >= 6 && moveKey(mid) === 'knockoff' && def.item) power = Math.floor(power * 1.5);
  if (power <= 1) return null;

  // Trefferzahl
  let hits = null;
  if (eff === 'HIT_TWICE' || eff === 'POISON_MULTI_HIT') hits = { 2: 1 };
  if (eff === 'MULTI_HIT') hits = aAb === 'skilllink' ? { 5: 1 } : { 2: 0.375, 3: 0.375, 4: 0.125, 5: 0.125 };

  // Werte
  const phys = cat === 2;
  let A = eff === 'USE_TARGET_ATTACK' ? def.stats[1] : phys ? att.stats[1] : att.stats[4];   // Schmarotzer: Angriff des Ziels
  let Dv = phys || eff === 'SPECIAL_VS_DEFENSE' ? def.stats[2] : def.stats[5];             // Psychoschock: gegen Verteidigung
  if (phys && (aAb === 'hugepower' || aAb === 'purepower')) A *= 2;
  if (phys && aAb === 'hustle') A = Math.floor(A * 1.5);
  if (phys && aIt === 'choiceband') A = Math.floor(A * 1.5);
  if (!phys && aIt === 'choicespecs') A = Math.floor(A * 1.5);
  if (aIt === 'lightball' && att.species === 25) A *= 2;
  if (phys && aIt === 'thickclub' && (att.species === 104 || att.species === 105)) A *= 2;
  if (!phys && aIt === 'deepseatooth' && att.species === 366) A *= 2;
  if (!phys && aIt === 'souldew' && (att.species === 380 || att.species === 381)) A = Math.floor(A * 1.5);
  if (!phys && dIt === 'deepseascale' && def.species === 366) Dv *= 2;
  if (phys && dIt === 'metalpowder' && def.species === 132) Dv *= 2;
  if (!phys && dIt === 'souldew' && (def.species === 380 || def.species === 381)) Dv = Math.floor(Dv * 1.5);
  if (!phys && state.weather === 'sand' && def.types.includes(5)) Dv = Math.floor(Dv * 1.5);
  if (G.gen >= 6 && phys && dAb === 'furcoat') Dv *= 2;
  if (G.gen >= 6 && !phys && dIt === 'assaultvest') Dv = Math.floor(Dv * 1.5);
  // Einschüchterung: wer gegen ein Pokémon mit Einschüchterung antritt, hat −1 Angriff
  if (phys && dAb === 'intimidate' && aAb !== 'clearbody' && aAb !== 'hypercutter' && aAb !== 'whitesmoke') {
    A = Math.floor(A * 2 / 3);
    notes.push(t.n.intim);
  }
  if (dAb === 'thickfat' && (tName === 'fire' || tName === 'ice')) A = Math.floor(A / 2);

  // Stärke-Faktoren
  let bp = power;
  if (TYPE_ITEMS[aIt] === tName) bp = Math.floor(bp * 1.2);
  if (aIt === 'seaincense' && tName === 'water') bp = Math.floor(bp * 1.05);
  if (phys && aIt === 'muscleband') bp = Math.floor(bp * 1.1);
  if (!phys && aIt === 'wiseglasses') bp = Math.floor(bp * 1.1);
  if (((aIt === 'adamantorb' && att.species === 483) || (aIt === 'lustrousorb' && att.species === 484) || (aIt === 'griseousorb' && att.species === 487))
    && (tName === 'dragon' || att.types.includes(type))) bp = Math.floor(bp * 1.2);
  if (aAb === 'technician' && bp <= 60) bp = Math.floor(bp * 1.5);
  if (aAb === 'ironfist' && (PUNCH.has(moveKey(mid)) || extra[3])) bp = Math.floor(bp * 1.2);
  if (G.gen >= 6) {
    if (ate) bp = Math.floor(bp * 1.3);
    if (aAb === 'toughclaws' && extra[2]) bp = Math.floor(bp * 1.3);
    if (aAb === 'strongjaw' && BITE.has(moveKey(mid))) bp = Math.floor(bp * 1.5);
    if (aAb === 'megalauncher' && PULSE.has(moveKey(mid))) bp = Math.floor(bp * 1.5);
    if (aAb === 'sheerforce' && extra[4]) bp = Math.floor(bp * 1.3);
    if (aAb === 'sandforce' && state.weather === 'sand' && ['rock', 'ground', 'steel'].includes(tName)) bp = Math.floor(bp * 1.3);
    if (aIt === `${tName}gem`) bp = Math.floor(bp * 1.3);
  }
  if (aAb === 'reckless' && RECOIL.has(eff)) bp = Math.floor(bp * 1.2);
  if (dAb === 'heatproof' && tName === 'fire') bp = Math.floor(bp / 2);
  if (dAb === 'dryskin' && tName === 'fire') bp = Math.floor(bp * 1.25);

  const stab = !typeless && att.types.includes(type);
  const weather = state.weather === 'sun' || state.weather === 'rain' ? state.weather : null;
  const params = { gen: G.gen, level: att.level, power: bp, atk: Math.max(1, A), def: Math.max(1, Dv), physical: phys, stab, effs,
    burn: false, screens: false, weather, moveType: tName, explosion: eff === 'HALVE_DEFENSE' };
  const finish = rolls => rolls.map(x => {
    if (stab && aAb === 'adaptability') x = Math.floor(x * 4 / 3);
    if (aIt === 'lifeorb') x = Math.floor(x * 1.3);
    if (aIt === 'expertbelt' && mult > 1) x = Math.floor(x * 1.2);
    if (aAb === 'tintedlens' && mult < 1) x *= 2;
    if ((dAb === 'filter' || dAb === 'solidrock') && mult > 1) x = Math.floor(x * 0.75);
    if (dAb === 'multiscale') x = Math.floor(x / 2);   // bei vollen KP – also beim ersten Treffer
    return Math.max(1, x);
  });
  // Gen 1: Volltreffer nehmen die Werte ohne Orden-Bonus (raw)
  const crit = G.gen === 1 ? { atk: Math.max(1, (att.raw || att.stats)[phys ? 1 : 4]), def: Math.max(1, (def.raw || def.stats)[phys ? 2 : 5]) } : {};
  let rolls = finish(DMG.damageRolls({ ...params, crit: false }));
  let critRolls = finish(DMG.damageRolls({ ...params, ...crit, crit: true }));
  if (aAb === 'sniper') critRolls = critRolls.map(x => Math.floor(x * 1.5));
  // Resistenz-Beeren halbieren den ersten passenden Treffer
  const berry = RESIST_BERRIES[dIt];
  if (berry && berry === tName && (mult > 1 || berry === 'normal')) {
    rolls = rolls.map(x => Math.max(1, Math.floor(x / 2)));
    critRolls = critRolls.map(x => Math.max(1, Math.floor(x / 2)));
    notes.push(t.n.berry);
  }
  // Dreifachkick: 10, 20, 30 Stärke nacheinander
  if (eff === 'HIT_THREE_TIMES') {
    const sum = [1, 2, 3].map(k => finish(DMG.damageRolls({ ...params, power: Math.floor(bp * k), crit: false })));
    return out({ kind: 'dmg', type, rolls: sum[0].map((_, i) => sum[0][i] + sum[1][i] + sum[2][i]), critRolls: null, triple: true, mult });
  }
  if (eff === 'HALVE_DEFENSE') notes.push(t.n.explosion);
  if (RECOIL.has(eff) && aAb === 'reckless') notes.push(t.n.reckless);

  // Volltreffer-Chance: Stufe 0 = 1/16, 1 = 1/8, 2 = 1/4 … (ab Gen 6: 1/16, 1/8, 1/2, immer)
  let stage = HIGH_CRIT.has(eff) ? 1 : 0;
  if (aAb === 'superluck') stage++;
  if (aIt === 'scopelens' || aIt === 'razorclaw') stage++;
  if ((aIt === 'stick' && att.species === 83) || (aIt === 'luckypunch' && att.species === 113)) stage += 2;
  const chances = G.gen >= 6 ? [1 / 16, 1 / 8, 1 / 2, 1, 1] : [1 / 16, 1 / 8, 1 / 4, 1 / 3, 1 / 2];
  // Gen 1 (CriticalHitTest): halbe Basis-Initiative von 256, Karateschlag & Co. das Achtfache (höchstens 255)
  const critChance = G.gen === 1 ? Math.min(255, Math.floor((att.base || personalOf(att.species, att.form))[3] / 2) * (eff === 'HIGH_CRITICAL' ? 8 : 1)) / 256
    : dAb === 'battlearmor' || dAb === 'shellarmor' ? 0 : eff === 'ALWAYS_CRIT' ? 1 : chances[Math.min(stage, 4)];
  if (critChance === 1) rolls = critRolls;   // Eisesodem & Co.: jeder Treffer ist ein Volltreffer
  return out({ kind: 'dmg', type, rolls, critRolls, hits, critChance, mult, power: bp });
}

// ── Wahrscheinlichkeiten ──────────────────────────────────────────────────────
// Verteilungen als Map Schaden → Wahrscheinlichkeit, Summen bei hp gedeckelt
function convolve(a, b, cap) {
  const out = new Map();
  for (const [x, px] of a) for (const [y, py] of b) {
    const s = Math.min(cap, x + y);
    out.set(s, (out.get(s) || 0) + px * py);
  }
  return out;
}
const uniform = rolls => { const m = new Map(); for (const r of rolls) m.set(r, (m.get(r) || 0) + 1 / rolls.length); return m; };
// Schaden einer Anwendung (Mehrfachtreffer eingerechnet); withCrit mischt die Volltreffer-Chance ein
function useDist(res, cap, withCrit = false) {
  let one = uniform(res.rolls);
  if (withCrit && res.critRolls && res.critChance) {
    const c = uniform(res.critRolls), mix = new Map();
    for (const [x, p] of one) mix.set(x, (mix.get(x) || 0) + p * (1 - res.critChance));
    for (const [x, p] of c) mix.set(x, (mix.get(x) || 0) + p * res.critChance);
    one = mix;
  }
  if (!res.hits) return one;
  const out = new Map();
  for (const [n, pn] of Object.entries(res.hits)) {
    let d = new Map([[0, 1]]);
    for (let k = 0; k < +n; k++) d = convolve(d, one, cap);
    for (const [x, p] of d) out.set(x, (out.get(x) || 0) + p * pn);
  }
  return out;
}
// Wahrscheinlichkeit, nach 1, 2, 3, 4 Anwendungen besiegt zu sein
function koCurve(res, hp, withCrit = false) {
  if (!res || res.kind !== 'dmg') return [0, 0, 0, 0];
  const one = useDist(res, hp, withCrit);
  const curve = [];
  let d = new Map([[0, 1]]);
  for (let k = 0; k < 4; k++) { d = convolve(d, one, hp); curve.push(d.get(hp) || 0); }
  return curve;
}
// Spannweite einer Anwendung in Prozent der KP
function range(res, hp) {
  if (!res || res.kind !== 'dmg') return [0, 0];
  const lo = res.rolls[0], hi = res.rolls[res.rolls.length - 1];
  const nMin = res.hits ? Math.min(...Object.keys(res.hits).map(Number)) : 1, nMax = res.hits ? Math.max(...Object.keys(res.hits).map(Number)) : 1;
  return [Math.min(100, lo * nMin / hp * 100), Math.min(100, hi * nMax / hp * 100)];
}
const avgDamage = res => {
  if (!res || res.kind !== 'dmg') return 0;
  const a = res.rolls.reduce((s, x) => s + x, 0) / res.rolls.length;
  return res.hits ? a * Object.entries(res.hits).reduce((s, [n, p]) => s + n * p, 0) : a;
};

// Alle Attacken eines Pokémon gegen ein anderes, sortiert nach Wirkung
function movesAgainst(att, def) {
  const hp = def.stats[0];
  return att.moves.map(mid => {
    const res = calcMove(att, def, mid);
    if (!res) return null;
    const curve = res.kind === 'dmg' ? koCurve(res, hp) : [0, 0, 0, 0];
    const turns = res.kind === 'ohko' ? 1 : (curve.findIndex(c => c >= 0.5) + 1 || 99);
    const score = res.kind === 'ohko' ? res.chance : res.kind === 'dmg' ? Math.min(100, avgDamage(res) / hp * 100) * (res.acc ? Math.min(100, res.acc) / 100 : 1) : -1;
    return { ...res, curve, turns, score, range: range(res, hp) };
  }).filter(Boolean).sort((a, b) => b.score - a.score);
}

// Ein Duell: eigenes Pokémon gegen ein Gegner-Pokémon
function duel(me, foe) {
  const mine = movesAgainst(me, foe), theirs = movesAgainst(foe, me);
  const best = list => list.find(r => r.kind === 'dmg' || r.kind === 'ohko') || null;
  const myBest = best(mine), theirBest = best(theirs);
  const sMe = speedOf(me), sFoe = speedOf(foe);
  // Priorität: die beste schnelle Attacke zählt für die Reihenfolge
  const tMe = myBest ? myBest.turns : 99, tFoe = theirBest ? theirBest.turns : 99;
  const meFirst = sMe > sFoe || (myBest && theirBest && myBest.prio > theirBest.prio);
  const tie = sMe === sFoe;
  let verdict;
  if (tMe >= 99) verdict = tFoe >= 99 ? 'trade' : 'lose';
  else if (meFirst ? tMe <= tFoe : tMe < tFoe) verdict = (theirBest && theirBest.curve[0] >= 0.5) || tie ? 'trade' : 'win';
  else verdict = tMe === tFoe ? 'trade' : 'lose';
  // Gefahr: Gegner besiegt dich mit einem Treffer (ohne bzw. mit Volltreffer)
  const ohko = theirs.reduce((mx, r) => Math.max(mx, r.kind === 'ohko' ? r.chance / 100 : r.curve[0]), 0);
  const ohkoCrit = theirs.reduce((mx, r) => (r.kind === 'dmg' ? Math.max(mx, koCurve(r, me.stats[0], true)[0]) : mx), 0);
  return { me, foe, mine, theirs, myBest, theirBest, sMe, sFoe, tie, verdict, ohko, ohkoCrit };
}

// ── Kämpfe ────────────────────────────────────────────────────────────────────
// Trainer mit Team: aus der randomisierten ROM, falls geladen (Name, Ort, Klasse bleiben aus bosses.json)
const trainerOf = id => {
  const t = B.trainers[id], r = state.rando && state.rando.trainers[id];
  return t && r ? { ...t, d: r.d, it: r.it, p: r.p } : t;
};
// Gruppe → passende Trainer-ID (Rivale je nach Starter)
const groupId = g => g.ids.all ?? g.ids[state.starter] ?? Object.values(g.ids)[0];
function fightTitle(t) {
  const en = isEn();
  if (t.cd) return `${en ? t.ce : t.cd} ${en ? t.ne : t.nd}`.trim();   // OR/AS: Klasse und Name aus der ROM
  // Der Rivale heißt, wie du ihn im Spiel genannt hast (aus dem Spielstand), sonst Barry
  const rivalName = t.c === 'RIVAL' ? (currentSave()?.data.trainer.rival || 'Barry') : null;
  return `${TrainerClasses.className(t.c, en)} ${rivalName || TrainerClasses.trainerName(t.n, en)}`.trim();
}
const capOf = t => Math.max(...t.p.map(p => p[2]));
const locName = t => (t.l != null ? B.locs[t.l][isEn() ? 'en' : 'de'] : '');
function locText(t) {
  const area = t.a ? ` · ${(isEn() && B.areaEn?.[t.a]) || t.a}` : '';
  return `${locName(t)}${area}`;
}
const mapLink = t => (t.l != null ? `../Karte/index.html#${B.locs[t.l].slug}${t.m ? '~' + t.m.toLowerCase() : ''}` : null);

// Nächster Kampf: der erste Story-Kampf nach dem Arenaleiter des zuletzt gewonnenen Ordens
const BADGE_LEADERS = ['LEADER_ROARK', 'LEADER_GARDENIA', 'LEADER_MAYLENE', 'LEADER_WAKE', 'LEADER_FANTINA', 'LEADER_BYRON', 'LEADER_CANDICE', 'LEADER_VOLKNER'];
const badgeLeaders = () => B.badgeLeaders || BADGE_LEADERS;
// Kämpfe der Edition (OR/AS: „v“ = nur in Omega Rubin bzw. Alpha Saphir)
const inVersion = g => !g.v || g.v === state.version;
const storyList = () => B.story.filter(inVersion);
const postList = () => B.post.filter(inVersion);
function nextFightIndex() {
  const sv = currentSave();
  if (!sv) return -1;
  const badges = sv.data.trainer.badges || [], story = storyList(), leaders = badgeLeaders();
  let last = -1;
  story.forEach((g, i) => { const b = leaders.indexOf(g.key); if (b >= 0 && badges[b]) last = Math.max(last, i); });
  return Math.min(last + 1, story.length - 1);
}

// ── Spielstände (gemeinsam mit dem Save-Viewer) ───────────────────────────────
const Store = (() => {
  let dbp = null;
  const db = () => dbp || (dbp = new Promise((res, rej) => {
    if (!window.indexedDB) { rej(new Error('no idb')); return; }
    const r = indexedDB.open('pokehub-saveviewer', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('saves', { keyPath: 'slot' });
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  }));
  const run = (mode, fn) => db().then(d => new Promise((res, rej) => {
    const t = d.transaction('saves', mode);
    const req = fn(t.objectStore('saves'));
    t.oncomplete = () => res(req && req.result);
    t.onerror = () => rej(t.error);
  }));
  return {
    all: () => run('readonly', s => s.getAll()).catch(() => []),
    put: rec => run('readwrite', s => s.put(rec)).catch(() => {}),
  };
})();
const currentSave = () => state.saves[state.save] || null;
// Nur Spielstände des gewählten Spiels (der Save-Viewer kann auch die des anderen haben)
const parseRec = rec => { const data = HubSave.parse(new Uint8Array(rec.bytes)); return data.ok && data.kind === G.key ? { ...rec, data } : null; };

async function loadSaves() {
  const recs = await Store.all();
  state.saves = (recs || []).sort((a, b) => a.slot - b.slot).map(parseRec).filter(Boolean);
  state.save = Math.min(+localStorage.getItem('bosse-save') || 0, Math.max(0, state.saves.length - 1));
  applySave();
}

// Neue Datei: gleicher Trainer → dessen Platz ersetzen, sonst freien Platz nehmen (wie im Save-Viewer, max. 2)
async function loadFile(file) {
  const bytes = await file.arrayBuffer();
  const data = HubSave.parse(new Uint8Array(bytes));
  if (!data.ok) { showSaveError(tr().saveError); return; }
  if (data.kind !== G.key) { showSaveError(tr().saveOtherGame(HubSave.get(data.kind).name[isEn() ? 'en' : 'de'])); return; }
  showSaveError('');
  const same = state.saves.find(s => s.data.trainer.tid === data.trainer.tid && s.data.trainer.sid === data.trainer.sid);
  const used = new Set(state.saves.map(s => s.slot));
  const slot = same ? same.slot : [1, 2].find(s => !used.has(s));
  const rec = { slot: slot ?? 0, fileName: file.name, loadedAt: Date.now(), bytes };
  const sv = { ...rec, data };
  if (slot != null) {
    Store.put(rec);
    state.saves = state.saves.filter(s => s.slot !== slot).concat(sv).sort((a, b) => a.slot - b.slot);
  } else state.saves = state.saves.filter(s => s.slot !== 0).concat(sv); // beide Plätze belegt: nur für diese Sitzung
  state.save = state.saves.indexOf(sv);
  // Neuer Spielstand: zum nächsten Kampf dieses Spielstands springen
  history.replaceState(null, '', location.pathname + location.search);
  state.fight = null;
  applySave();
}
function showSaveError(msg) { $('save-error').hidden = !msg; $('save-error').textContent = msg; }

const teamKey = sv => `bosse-team:${sv.data.trainer.tid}-${sv.data.trainer.sid}`;
// Speichern; klappt das nicht (Speicher voll), gibt es einen sichtbaren Hinweis statt eines stillen Fehlers
function store(key, value) {
  try { localStorage.setItem(key, value); return true; }
  catch (e) { console.error('Speichern fehlgeschlagen:', e); window.PokeHubStorageWarning?.(true); return false; }
}
const allOwn = sv => [...sv.data.party, ...sv.data.boxes.flatMap(b => b.slots)].filter(m => m && !m.isEgg);

// ── Eigenes Team ohne Spielstand ──────────────────────────────────────────────
// Tab „Eigenes Team“ (state.save = -1, ohne Spielstände immer). Einträge { species, level, moves, nature, ability }
// liegen in localStorage (auch im Backup). Angenommen: DVs 15, keine EVs, kein Item.
const MANUAL = -1;
const manualKey = () => G.manualKey;   // je Spiel ein eigenes Team
const MANUAL_IV = 15;
const MANUAL_DV_OLD = [8, 9, 8, 8, 8, 8];   // Gen 1/2: wie die Trainer (KP-DV aus den anderen: 8)
const isManual = () => state.save === MANUAL || !state.saves.length;
function loadManual() {
  try {
    const v = JSON.parse(localStorage.getItem(manualKey()) || '[]');
    return Array.isArray(v) ? v.filter(e => e && e.species >= 1 && e.species <= G.maxSpecies).slice(0, 6) : [];
  } catch (e) { return []; }
}
const saveManual = list => store(manualKey(), JSON.stringify(list.slice(0, 6)));
function manualMon(e, i) {
  const per = personalOf(e.species, 0);
  const ivs = G.gen <= 2 ? [...MANUAL_DV_OLD] : new Array(6).fill(MANUAL_IV);
  return {
    side: 'me', species: e.species, form: 0, level: e.level, item: 0, moves: (e.moves || []).filter(Boolean),
    nature: e.nature || 0, ability: e.ability || per[10] || 0, ivs, friendship: 70, base: per.slice(0, 6),
    types: per[6] === per[7] ? [per[6]] : [per[6], per[7]],
    stats: statsOf(per.slice(0, 6), ivs, [0, 0, 0, 0, 0, 0], e.level, e.nature || 0, e.species),
    name: T().species[e.species] || `#${e.species}`, key: `manual-${i}`, manual: true,
  };
}

// Lernliste im gewählten Spiel von PokéAPI (danach aus dem Speicher): Level-Attacken in Reihenfolge, alle lernbaren
const learnCache = new Map();
function platinumLearnset(nameOrId) {
  const k = `${G.vg}:${String(nameOrId).toLowerCase()}`, vg = G.vg, maxMove = PT.moveInfo.length - 1;
  if (!learnCache.has(k)) {
    const p = fetch(`https://pokeapi.co/api/v2/pokemon/${String(nameOrId).toLowerCase()}`).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); }).then(d => {
      const species = +(/\/pokemon-species\/(\d+)\//.exec(d.species.url) || [])[1];
      const levelUp = [], all = new Set();
      d.moves.forEach(m => {
        const id = +(/\/move\/(\d+)\//.exec(m.move.url) || [])[1];
        if (!id || id > maxMove) return;
        m.version_group_details.forEach(v => {
          if (v.version_group.name !== vg) return;
          all.add(id);
          if (v.move_learn_method.name === 'level-up') levelUp.push([v.level_learned_at, id]);
        });
      });
      levelUp.sort((a, b) => a[0] - b[0]);
      return { species, levelUp, all };
    });
    p.catch(() => learnCache.delete(k));
    learnCache.set(k, p);
  }
  return learnCache.get(k);
}
// Wie im Spiel: Level-Attacken der Reihe nach, bei vier bekannten fliegt die älteste raus
function defaultMoves(levelUp, level) {
  const known = [];
  for (const [lv, mv] of levelUp) {
    if (lv > level) break;
    if (known.includes(mv)) continue;
    if (known.length === 4) known.shift();
    known.push(mv);
  }
  return known;
}
const currentCap = () => { const tt = state.fight != null && trainerOf(state.fight); return tt ? capOf(tt) : 5; };

// Neuer Eintrag mit Vorschlag: Level = Level-Cap des gewählten Kampfs, Attacken = Level-Attacken bis dahin
// Ergebnis: { entry } | { notInPlatinum: true } | { offline: true }
async function newManualEntry(nameOrId) {
  const level = Math.max(1, Math.min(100, currentCap()));
  let ls = null;
  try { ls = await platinumLearnset(nameOrId); } catch (e) {
    if (!(+nameOrId >= 1)) return { offline: true };   // Name ohne PokéAPI: Art unbekannt
  }
  const species = ls ? ls.species : +nameOrId;
  if (!(species >= 1 && species <= G.maxSpecies)) return { notInPlatinum: true };
  const per = personalOf(species, 0);
  return { entry: { species, level, moves: ls ? defaultMoves(ls.levelUp, level) : [], nature: 0, ability: per[10] || 0 }, offline: !ls };
}

// Teams aus Solo und Duo (Team-Builder speichern PokéAPI-Namen)
function teamSources() {
  const t = tr();
  const read = k => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } };
  const names = list => (Array.isArray(list) ? list.map(x => (typeof x === 'string' ? x : x && x.name)).filter(Boolean) : []);
  const solo = read('pokemon-team-builder-state'), duo = read('pokemon-duo-nuzlocke-state');
  return [['solo', t.fromSolo, names(solo && solo.team)], ['duo1', t.fromDuo1, names(duo && duo.team1)], ['duo2', t.fromDuo2, names(duo && duo.team2)]]
    .filter(([, , n]) => n.length);
}
async function importTeam(names) {
  if (loadManual().length && !confirm(tr().replaceTeam)) return;
  const results = await Promise.all(names.slice(0, 6).map(n => newManualEntry(n)));
  const entries = results.filter(r => r.entry).map(r => r.entry);
  const skipped = results.filter(r => r.notInPlatinum).length;
  if (results.some(r => r.offline && !r.entry)) { state.manualHint = tr().importFailed; render(); return; }
  saveManual(entries);
  state.manualHint = [skipped ? tr().notInPlatinum(skipped) : '', results.some(r => r.offline) ? tr().movesOffline : ''].filter(Boolean).join(' ');
  applySave();
}

// ── Eigenes Team: ein Pokémon bearbeiten ──────────────────────────────────────
let editorLearn = null;
async function openEditor(i) {
  state.editing = i;
  $('mon-editor').hidden = false;
  renderEditor();
  const e = loadManual()[i];
  if (!e) return;
  try { editorLearn = await platinumLearnset(e.species); } catch (err) { editorLearn = null; }
  if (state.editing === i && !$('mon-editor').hidden) renderEditor();
}
function closeEditor() { $('mon-editor').hidden = true; state.editing = null; }
function updateManual(i, change) {
  const list = loadManual();
  if (!list[i]) return;
  change(list[i]);
  saveManual(list);
  applySave();
}
function renderEditor() {
  const t = tr(), i = state.editing, e = loadManual()[i];
  if (!e) { closeEditor(); return; }
  const per = personalOf(e.species, 0);
  const abilities = [...new Set([per[10], per[11]].filter(Boolean))];
  const learn = editorLearn && editorLearn.species === e.species ? editorLearn.all : null;
  const moves = T().moves.map((n, id) => [id, n]).filter(([id, n]) => id > 0 && id < PT.moveInfo.length && n)
    .sort((a, b) => a[1].localeCompare(b[1], window.LANG));
  const opt = ([id, n], cur) => `<option value="${id}"${id === cur ? ' selected' : ''}>${esc(n)}</option>`;
  const moveSelect = slot => {
    const cur = (e.moves || [])[slot] || 0;
    const groups = learn
      ? `<optgroup label="${esc(t.learnable)}">${moves.filter(([id]) => learn.has(id)).map(m => opt(m, cur)).join('')}</optgroup>
         <optgroup label="${esc(t.otherMoves)}">${moves.filter(([id]) => !learn.has(id)).map(m => opt(m, cur)).join('')}</optgroup>`
      : moves.map(m => opt(m, cur)).join('');
    return `<select data-move-slot="${slot}" aria-label="${esc(t.movesLabel)} ${slot + 1}"><option value="0">${esc(t.noMove)}</option>${groups}</select>`;
  };
  $('editor-title').textContent = t.editMon;
  $('editor-body').innerHTML = `
    <div class="editor-head">${bigImg('', e.species, 0)}<b>${esc(T().species[e.species])}</b>
      <button type="button" class="chip-btn" id="editor-change">${esc(t.changeMon)}</button></div>
    <div class="editor-row">
      <label class="editor-field">${esc(t.levelLabel)}<input type="number" id="editor-level" min="1" max="100" inputmode="numeric" value="${e.level}"></label>
      ${G.gen >= 3 ? `<label class="editor-field">${esc(t.natureLabel)}<select id="editor-nature">${T().natures.map((n, k) => `<option value="${k}"${k === (e.nature || 0) ? ' selected' : ''}>${esc(natureText(k))}</option>`).join('')}</select></label>
      <label class="editor-field">${esc(t.abilityLabel)}<select id="editor-ability">${abilities.map(a => `<option value="${a}"${a === e.ability ? ' selected' : ''}>${esc(T().abilities[a])}</option>`).join('')}</select></label>` : ''}
    </div>
    <div class="editor-field">${esc(t.movesLabel)}<div class="editor-moves">${[0, 1, 2, 3].map(moveSelect).join('')}</div></div>
    ${state.rando ? `<p class="editor-hint">${esc(t.randoMoves)}</p>` : ''}
    ${!editorLearn ? `<p class="editor-hint">${esc(t.movesOffline)}</p>` : ''}
    <div class="editor-actions">
      <span><button type="button" class="chip-btn" id="editor-suggest"${editorLearn ? '' : ' disabled'}>${esc(t.suggestMoves)}</button>
        <button type="button" class="chip-btn" id="editor-remove">${esc(t.removeFromTeam)}</button></span>
      <button type="button" class="btn-ghost" id="editor-done">${esc(t.done)}</button>
    </div>`;
  $('editor-level').addEventListener('change', ev => {
    const lv = Math.max(1, Math.min(100, Math.floor(+ev.target.value) || 1));
    ev.target.value = lv;
    updateManual(i, x => { x.level = lv; });
  });
  $('editor-nature')?.addEventListener('change', ev => updateManual(i, x => { x.nature = +ev.target.value; }));
  $('editor-ability')?.addEventListener('change', ev => updateManual(i, x => { x.ability = +ev.target.value; }));
  $('editor-body').querySelectorAll('[data-move-slot]').forEach(sel => sel.addEventListener('change', () => {
    const picked = [...$('editor-body').querySelectorAll('[data-move-slot]')].map(s => +s.value).filter(Boolean);
    updateManual(i, x => { x.moves = [...new Set(picked)]; });
    renderEditor();
  }));
  $('editor-suggest').addEventListener('click', () => {
    if (!editorLearn) return;
    updateManual(i, x => { x.moves = defaultMoves(editorLearn.levelUp, x.level); });
    renderEditor();
  });
  $('editor-remove').addEventListener('click', () => {
    const list = loadManual();
    list.splice(i, 1);
    saveManual(list);
    closeEditor();
    applySave();
  });
  $('editor-change').addEventListener('click', () => { closeEditor(); openPicker('species', i); });
  $('editor-done').addEventListener('click', closeEditor);
}
function applySave() {
  store('bosse-save', String(state.save));
  const sv = isManual() ? null : currentSave();
  state.team = [];
  if (!sv) state.team = loadManual().map(manualMon);
  if (sv) {
    // Starter aus dem Spielstand: eigenes Pokémon aus einer Starter-Familie, das früheste zählt
    // (randomisiert: eins der drei Starter-Pokémon aus der ROM, solange es sich nicht entwickelt hat)
    const rs = state.rando && state.rando.starters, base = G.starterBase;
    const slotOf = m => (rs ? rs.indexOf(m.species) : m.species >= base && m.species < base + 9 ? Math.floor((m.species - base) / 3) : -1);
    const own = allOwn(sv).filter(m => m.tid === sv.data.trainer.tid && m.sid === sv.data.trainer.sid && slotOf(m) >= 0);
    const dateNum = d => (d ? d[0] * 10000 + d[1] * 100 + d[2] : 99999999);
    own.sort((a, b) => dateNum(a.metDate) - dateNum(b.metDate));
    // OR/AS: als Mädchen (Geschlecht im Spielstand) ist Brix der Rivale; die Edition steht auch im Spielstand
    const first = own.length ? G.starters[slotOf(own[0])] : String(state.starter).replace(/-f$/, '');
    if (own.length || G.key === 'oras') setStarter(first + (G.key === 'oras' && sv.data.trainer.gender === 1 ? '-f' : ''));
    if (G.key === 'oras' && sv.data.game) setVersion(sv.data.game);
    // Gemerkte Auswahl, sonst das Team
    const pool = new Map(allOwn(sv).map(m => [monKey(m), m]));
    let keys = null;
    try { keys = JSON.parse(localStorage.getItem(teamKey(sv)) || 'null'); } catch (e) { keys = null; }
    const chosen = keys ? keys.map(k => pool.get(k)).filter(Boolean) : sv.data.party.filter(m => m && !m.isEgg);
    state.team = chosen.slice(0, 6).map(ownMon);
  }
  if (state.fight == null || !trainerOf(state.fight)) pickDefaultFight();
  render();
}
function setStarter(s) {
  state.starter = s;
  store(G.starterKey, s);
  $('starter-select').value = s;
}
function setVersion(v) {
  state.version = v === 'as' ? 'as' : 'or';
  store('bosse-oras-version', state.version);
  $('version-select').value = state.version;
}
function saveTeamChoice() {
  const sv = currentSave();
  if (sv) store(teamKey(sv), JSON.stringify(state.team.map(m => m.key)));
}
function pickDefaultFight() {
  const fromHash = fightFromHash();
  if (fromHash != null) { selectFight(fromHash, false); return; }
  const i = Math.max(0, nextFightIndex());
  state.list = 'story';
  state.fight = groupId(storyList()[i]);
}

// ── Darstellung ───────────────────────────────────────────────────────────────
const typeBadge = ty => `<span class="type" style="--c:${TYPE_HEX[ty]}">${esc(T().types[ty])}</span>`;
const iconImg = sp => `<img class="mon-icon" src="${ICON_SPR}${sp}.png" alt="" loading="lazy">`;
const itemImg = id => (PT.itemSprites[id] ? `<img class="item-icon" src="${SPR}/items/${PT.itemSprites[id]}.png" alt="" loading="lazy">` : '');
function natureText(n) {
  // Omega Rubin / Alpha Saphir kennt alle Wesen – fehlt eins, stammt der Randomizer-Stand von vor 2026-11-14
  if (n == null) return G.key === 'oras' ? tr().natureReload : tr().natureUnknown;
  const up = Math.floor(n / 5), down = n % 5;
  const s = tr().stat;
  const name = T().natures[n];
  return up === down ? `${name} (${tr().neutral})` : `${name} (+${s[up + 1]} −${s[down + 1]})`;
}
function verdictText(r, hp) {
  const t = tr();
  if (!r) return `<span class="muted">${esc(t.noDamage)}</span>`;
  if (r.kind === 'immune') return `<span class="muted">${esc(t.immune)}</span>`;
  if (r.kind === 'fail') return `<span class="muted">${esc(t.fails)}</span>`;
  if (r.kind === 'ohko') return esc(t.ohkoMove(r.chance));
  const n = r.curve.findIndex(c => c > 0) + 1;
  if (!n) return esc(t.noKo);
  const c = r.curve[n - 1];
  return c >= 0.999 ? esc(t.hko(n)) : esc(t.hkoChance(pct(c * 100), n));
}
const rangeText = r => (r && r.kind === 'dmg' ? `${pct(r.range[0])}–${pct(r.range[1])} %` : '');
const moveName = mid => T().moves[mid] || `#${mid}`;

function render() {
  renderTeamBar();
  renderList();
  renderFight();
}

function renderTeamBar() {
  const t = tr();
  $('save-tabs').innerHTML = state.saves.map((sv, i) => {
    const tn = sv.data.trainer;
    return `<button type="button" class="save-tab${i === state.save ? ' is-on' : ''}" data-save="${i}">${esc(tn.name)} <small>${esc(t.badges(tn.badgeCount))}</small></button>`;
  }).join('') + `<button type="button" class="save-tab${isManual() ? ' is-on' : ''}" data-save="${MANUAL}">${esc(t.manualTab)}</button>`;
  document.querySelectorAll('[data-save]').forEach(b => b.addEventListener('click', () => { state.save = +b.dataset.save; applySave(); }));
  const sv = isManual() ? null : currentSave();
  const custom = sv && localStorage.getItem(teamKey(sv));
  $('team-strip').innerHTML = !sv ? manualStrip() : sv
    ? state.team.map((m, i) => `<span class="team-chip">${iconImg(m.species)}<span>${esc(m.name)} <small>Lv. ${m.level}</small></span><button type="button" data-drop="${i}" title="${esc(t.removeMon)}" aria-label="${esc(t.removeMon)}">×</button></span>`).join('')
      + (state.team.length < 6 ? `<button type="button" class="chip-btn" id="add-box">${esc(t.addBox)}</button>` : '')
      + (custom ? `<button type="button" class="chip-btn" id="reset-team">${esc(t.resetTeam)}</button>` : '')
    : '';
  document.querySelectorAll('[data-drop]').forEach(b => b.addEventListener('click', () => { state.team.splice(+b.dataset.drop, 1); saveTeamChoice(); render(); }));
  // Eigenes Team
  document.querySelectorAll('[data-edit]').forEach(b => b.addEventListener('click', () => openEditor(+b.dataset.edit)));
  document.querySelectorAll('[data-drop-manual]').forEach(b => b.addEventListener('click', () => {
    const list = loadManual();
    list.splice(+b.dataset.dropManual, 1);
    saveManual(list);
    applySave();
  }));
  $('add-manual')?.addEventListener('click', () => openPicker('species'));
  $('manual-to-cap')?.addEventListener('click', () => { const cap = currentCap(); saveManual(loadManual().map(e => ({ ...e, level: cap }))); applySave(); });
  document.querySelectorAll('[data-import]').forEach(b => b.addEventListener('click', () => {
    const src = teamSources().find(s => s[0] === b.dataset.import);
    if (src) importTeam(src[2]);
  }));
  $('add-box')?.addEventListener('click', openPicker);
  $('reset-team')?.addEventListener('click', () => { localStorage.removeItem(teamKey(currentSave())); applySave(); });
  // Starter-Auswahl je Spiel; OR/AS zusätzlich mit dem Rivalen (hängt vom Geschlecht ab)
  const sel = $('starter-select');
  if (sel.dataset.game !== G.key) {
    const opts = G.key === 'oras' ? [...G.starters, ...G.starters.map(s => `${s}-f`)] : G.starters;
    sel.innerHTML = opts.map(v => `<option value="${v}"></option>`).join('');
    sel.dataset.game = G.key;
  }
  [...sel.options].forEach(o => {
    const n = T().species[starterSpecies(o.value)] || '';
    o.textContent = G.key === 'oras' ? `${n} · ${/-f$/.test(o.value) ? t.rivalBrendan : t.rivalMay}`
      : G.rivalEevee ? `${n} · ${t.eeveeHow[o.value]}` : n;
  });
  sel.value = state.starter;
  sel.closest('label').querySelector('[data-i18n]').textContent = G.rivalEevee ? t.rivalEevee : t.starter;
  sel.closest('label').classList.toggle('is-long', !!G.rivalEevee);
  $('version-opt').hidden = G.key !== 'oras';
  $('version-select').value = state.version;
  // Was es im Spiel nicht gibt bzw. der Hub dafür nicht lesen kann: ausblenden
  $('load-save').hidden = G.saves === false;
  $('load-rom').hidden = G.rom === false;
  $('weather-select').closest('label').hidden = G.weather === false;
  document.querySelector('.list-tab[data-list="post"]').hidden = !B || !B.post.length;
  // Randomizer-ROM: Name anzeigen, entfernen
  const rd = state.rando;
  $('rando-chip').hidden = !rd;
  $('rando-chip').innerHTML = rd ? `${esc(t.romActive)} <b>${esc(rd.name)}</b><button type="button" id="rando-remove" title="${esc(t.romRemove)}" aria-label="${esc(t.romRemove)}">×</button>` : '';
  $('rando-remove')?.addEventListener('click', removeRando);
}

function manualStrip() {
  const t = tr();
  const chips = state.team.map((m, i) => `<span class="team-chip is-manual">${iconImg(m.species)}<span data-edit="${i}" role="button" tabindex="0" title="${esc(t.editMon)}">${esc(m.name)} <small>Lv. ${m.level}</small></span><button type="button" data-drop-manual="${i}" title="${esc(t.removeMon)}" aria-label="${esc(t.removeMon)}">×</button></span>`).join('');
  const add = state.team.length < 6 ? `<button type="button" class="chip-btn" id="add-manual">${esc(t.addMon)}</button>` : '';
  // Anderer Kampf gewählt: alle mit einem Tipp auf dessen Level-Cap (Attacken bleiben)
  const cap = currentCap();
  const toCap = state.team.some(m => m.level !== cap) ? `<button type="button" class="chip-btn" id="manual-to-cap">${esc(t.allToCap(cap))}</button>` : '';
  const imports = teamSources().map(([k, label]) => `<button type="button" class="chip-btn" data-import="${k}">${esc(label)}</button>`).join('');
  const note = state.manualHint
    ? `<p class="manual-note is-warn">${esc(state.manualHint)}</p>`
    : (state.team.length ? `<p class="manual-note">${esc(G.gen <= 2 ? t.manualNoteOld : t.manualNote)}</p>` : '');
  return chips + add + toCap + imports + note;
}

// ── Randomisierte ROM ─────────────────────────────────────────────────────────
async function loadRom(file) {
  const t = tr();
  showSaveError('');
  $('load-rom').disabled = true;
  $('load-rom').textContent = t.romReading;
  try {
    let res;
    if (G.key === 'oras') {
      const g = await OrasRom.readFiles([file]);
      if (!g.trainers && !g.wild) throw new Error('notOras');
      res = OrasRom.hubState(g, Object.keys(B.trainers).map(Number), B, PT.personal);
    } else res = await Rando.readRomFile(file, Object.keys(B.trainers).map(Number), B.fem, PT.personal, await counterBase());
    state.rando = { name: file.name, loadedAt: Date.now(), ...res };
    store('bosse-rando', JSON.stringify(state.rando));   // voll: gilt nur für diese Sitzung (mit Hinweis)
    applySave();
  } catch (e) {
    showSaveError(e && /^not(Platinum|Oras|Rom)$/.test(e.message) ? t.romError : `${t.romError} (${e && e.message})`);
  } finally {
    $('load-rom').disabled = false;
    $('load-rom').textContent = t.loadRom;
  }
}
// Stand in einem anderen Tab geladen oder entfernt (Karte, Run-Dashboard, Randomizer)
window.addEventListener('storage', e => {
  if (e.key !== 'bosse-rando' && e.key !== null) return;
  state.rando = loadRando();
  applySave();
});
function removeRando() {
  state.rando = null;
  localStorage.removeItem('bosse-rando');
  applySave();
}

function listEntries() {
  if (state.list === 'all') {
    const q = state.search.toLowerCase();
    return Object.keys(B.trainers)
      .map(id => ({ id: +id, t: trainerOf(+id) }))
      .filter(({ t }) => !q || `${fightTitle(t)} ${locText(t)} ${t.n || ''} ${t.p.map(p => T().species[p[0]]).join(' ')}`.toLowerCase().includes(q))
      .sort((a, b) => capOf(a.t) - capOf(b.t) || a.id - b.id);
  }
  return (state.list === 'story' ? storyList() : postList()).map((g, i) => ({ id: groupId(g), t: trainerOf(groupId(g)), i }));
}

function renderList() {
  const t = tr();
  document.querySelectorAll('.list-tab').forEach(b => b.classList.toggle('is-active', b.dataset.list === state.list));
  $('trainer-search').hidden = state.list !== 'all';
  const next = nextFightIndex();
  const entries = listEntries();
  $('fight-list').innerHTML = entries.map(({ id, t: tt, i }) => `
    <button type="button" class="fight-item${id === state.fight ? ' is-on' : ''}" data-fight="${id}">
      <span class="fi-cap">${capOf(tt)}</span>
      <span class="fi-main"><b>${esc(fightTitle(tt))}</b><small>${esc(locText(tt))}</small></span>
      ${state.list === 'story' && i === next ? `<span class="fi-next">${esc(t.next)}</span>` : ''}
    </button>`).join('');
  $('fight-list').querySelectorAll('[data-fight]').forEach(b => b.addEventListener('click', () => selectFight(+b.dataset.fight, true, true)));
  $('fight-select').innerHTML = entries.map(({ id, t: tt, i }) => `<option value="${id}"${id === state.fight ? ' selected' : ''}>Lv. ${capOf(tt)} · ${esc(fightTitle(tt))}${state.list === 'story' && i === next ? ' ★' : ''}</option>`).join('');
}

// fromList: aus der gerade sichtbaren Liste gewählt – dann bleibt diese Liste
function selectFight(id, rerender = true, fromList = false) {
  state.fight = id;
  state.open.clear();
  state.counter.row = null;
  state.counter.all = false;
  // sonst die passende Liste: Story, nach der Liga oder alle
  const inGroup = list => B[list].some(g => Object.values(g.ids).includes(id));
  if (!fromList) state.list = inGroup('story') ? 'story' : inGroup('post') ? 'post' : 'all';
  history.replaceState(null, '', `#t=${id}`);
  if (rerender) { renderTeamBar(); renderList(); renderFight(); }   // Teamleiste: „Alle auf Lv. …“ folgt dem Kampf
}
function fightFromHash() {
  const h = decodeURIComponent(location.hash.slice(1));
  if (!h) return null;
  const m = h.match(/^t=(\d+)$/);
  if (m && trainerOf(+m[1])) return +m[1];
  const k = h.replace(/^TRAINER_/, '');
  const hit = Object.entries(B.trainers).find(([, tt]) => tt.k === k);
  return hit ? +hit[0] : null;
}

function renderFight() {
  const t = tr();
  const id = state.fight, tt = trainerOf(id);
  updateScene();
  if (!tt) { $('fight').innerHTML = ''; return; }
  const cap = capOf(tt);
  const story = storyList().findIndex(g => Object.values(g.ids).includes(id));
  const foes = tt.p.map(foeMon);
  // Gen 1: deine Werte mit dem Orden-Bonus der Orden, die du vor diesem Kampf hast
  const badges = G.gen === 1 ? badgesFor(id) : null;
  const me = badges ? state.team.map(m => boosted(m, badges)) : state.team;
  const duels = foes.map(f => me.map(m => duel(m, f)));
  const link = mapLink(tt);
  const tag = tt.tag != null && trainerOf(tt.tag) ? `<button type="button" class="tag-link" data-fight="${tt.tag}">${esc(t.tagWith(fightTitle(trainerOf(tt.tag))))}</button>` : '';
  // Gen 1: die Trainer-KI hat ihre Items je Pokémon (nicht je Kampf)
  const heals = tt.it.length ? `<span class="pill">${esc(G.gen === 1 ? t.itemsPerMon : t.heals)}: ${countItems(tt.it)}</span>` : '';
  const boostNames = badges ? BADGE_BOOST.filter(([b]) => badges[b]).map(([, idx]) => (G.gen === 1 && idx[0] === 4 ? t.special : t.stat[idx[0]])) : [];
  const boost = boostNames.length && me.length ? `<span class="pill">${esc(t.badgeBoost(boostNames.join(', ')))}</span>` : '';
  const isRival = tt.r || (G.key === 'pt' ? tt.c === 'RIVAL' && /_(TURTWIG|CHIMCHAR|PIPLUP)$/.test(tt.k) : /^RIVAL_/.test(tt.k));
  const grp = isRival && [...B.story, ...B.post].find(g => Object.values(g.ids).includes(id));
  const shown = grp && Object.keys(grp.ids).find(k => k !== 'all' && grp.ids[k] === id);
  const rivalMon = T().species[starterSpecies(shown || state.starter)];
  const rival = isRival ? `<span class="pill">${esc(G.rivalEevee ? t.rivalEvo(rivalMon) : t.rivalBy(rivalMon))}</span>` : '';
  // Trainer-Sprite(s) aus dem Spiel (tools/build-sprites.py, Rot / Blau: build-badges-rb.py), bei Doppelkämpfen beide
  const sprites = [tt, tt.tag != null ? trainerOf(tt.tag) : null].filter(x => x && x.c)   // ORAS hat keine
    .map((x, i) => `<img class="fight-sprite${i ? ' is-partner' : ''}" src="${trainerSprite(x)}" alt="" width="80" height="80">`).join('');

  // Hinweise: Level-Cap und Treffer, die eins deiner Pokémon sofort besiegen
  // (alle zu hohen Pokémon in einer Zeile – sonst stand am Handy jedes einzeln untereinander)
  const warnings = [];
  const over = me.filter(m => m.level > cap).map(m => `${m.name} (Lv. ${m.level})`);
  if (over.length) warnings.push(t.overCap(cap, over.join(', ')));
  // Je eigenem Pokémon: welche Gegner es mit einem Treffer besiegen können
  const threats = me.map((m, mi) => {
    const by = duels.map(row => row[mi]).map(d => {
      const r = d.theirs.find(x => (x.kind === 'dmg' && x.curve[0] >= 0.5) || (x.kind === 'ohko' && x.chance >= 30));
      return r ? `${d.foe.name} (${moveName(r.mid)} ${pct((r.kind === 'ohko' ? r.chance / 100 : r.curve[0]) * 100)} %)` : null;
    }).filter(Boolean);
    return by.length ? t.danger(m.name, by.join(', ')) : null;
  }).filter(Boolean);

  $('fight').innerHTML = `
    <div class="fight-sprites" aria-hidden="true">${sprites}</div>
    <div class="fight-head">
      <div>
        <div class="kicker">${story >= 0 ? esc(t.fightNo(story + 1, storyList().length)) : esc(locName(tt))}</div>
        <h2>${esc(fightTitle(tt))}</h2>
        <p class="fight-loc">${esc(locText(tt))}${link ? ` · <a href="${link}">${esc(t.onMap)} →</a>` : ''}</p>
      </div>
      <div class="cap-box"><span>${esc(t.levelCap)}</span><b>${cap}</b></div>
    </div>
    <div class="fight-tags">${state.rando ? `<span class="pill pill-rando" title="${esc(state.rando.name)}">${esc(t.randoTag)}</span>` : ''}${tt.d ? `<span class="pill">${esc(t.double)}</span>` : ''}${tag}${heals}${rival}${boost}</div>
    ${me.length ? `<div class="alerts">
        ${warnings.map(w => `<p class="alert is-cap">${esc(w)}</p>`).join('')}
        ${threats.length ? threats.map(w => `<p class="alert is-danger">${esc(w)}</p>`).join('') : `<p class="alert is-ok">✓ ${esc(t.noThreats)}</p>`}
      </div>`
      : `<div class="no-save"><b>${esc(isManual() ? t.noTeamTitle : t.noSaveTitle)}</b><p>${esc(G.saves === false ? t.noTeamTextOld : isManual() ? t.noTeamText : t.noSaveText)}</p>
          ${G.saves === false ? '' : `<button type="button" class="btn-ghost" data-load>${esc(t.loadSave)}</button>`}
          ${isManual() ? `<button type="button" class="btn-ghost" data-add-manual>${esc(t.addMon)}</button>` : ''}</div>`}
    <div class="foe-grid">${foes.map((f, fi) => foeCard(f, tt.p[fi], duels[fi], fi)).join('')}</div>
    ${counterHtml()}`;

  $('fight').querySelector('[data-load]')?.addEventListener('click', () => $('file-input').click());
  $('fight').querySelector('[data-add-manual]')?.addEventListener('click', () => openPicker('species'));
  $('fight').querySelectorAll('.tag-link').forEach(b => b.addEventListener('click', () => selectFight(+b.dataset.fight)));
  $('fight').querySelectorAll('[data-duel]').forEach(b => b.addEventListener('click', () => {
    const k = b.dataset.duel;
    if (state.open.has(k)) state.open.delete(k); else state.open.add(k);
    renderFight();
  }));
  const ct = $('counter');
  if (ct) {
    ct.addEventListener('toggle', () => { state.counter.open = ct.open; });
    ct.addEventListener('click', e => {
      const row = e.target.closest('[data-counter-row]'), all = e.target.closest('[data-counter-all]'), add = e.target.closest('[data-counter-add]');
      if (row) { const sp = +row.dataset.counterRow; state.counter.row = state.counter.row === sp ? null : sp; fillCounter(id); }
      else if (all) { state.counter.all = !state.counter.all; fillCounter(id); }
      else if (add) addCounterToTeam(+add.dataset.counterAdd);
    });
    fillCounter(id);
  }
}
// Ordenkoffer & Herausforderer hinter der Karte (boss.js): Orden aus dem Spielstand, gewählter Gegner
function updateScene() {
  if (!window.BossScene) return;
  const tt = trainerOf(state.fight);
  const foes = tt ? tt.p.map(foeMon) : [];
  const ace = foes.reduce((a, f) => (!a || f.level >= a.level ? f : a), null);
  const badges = currentSave()?.data.trainer.badges || null;
  const ni = nextFightIndex();
  window.BossScene.update({
    fight: state.fight,
    title: tt ? fightTitle(tt) : '',
    place: tt ? locText(tt) : '',
    cap: tt ? capOf(tt) : null,
    sprite: trainerSprite(tt),
    party: foes.length,
    ace: ace && { species: ace.species, form: ace.form, name: ace.name, type: ace.types[0] },
    game: G.key, spriteDir: bigDir(), spriteFallback: G.key === 'oras' ? gameSpr() : null, formSprites: PT.formSprites || null,
    leaders: badgeLeaders().map((key, i) => {
      const g = storyList().find(x => x.key === key), lid = g ? groupId(g) : null, lt = lid != null ? trainerOf(lid) : null;
      const name = !lt ? '' : lt.nd ? (isEn() ? lt.ne : lt.nd) : TrainerClasses.trainerName(lt.n, isEn());
      return { id: lid, name, sprite: trainerSprite(lt), earned: badges ? !!badges[i] : null };
    }),
    canSave: G.saves !== false,
    next: ni >= 0 && storyList()[ni] ? groupId(storyList()[ni]) : null,
    pick: fid => selectFight(fid),
  });
}
function countItems(ids) {
  const c = new Map();
  ids.forEach(i => c.set(i, (c.get(i) || 0) + 1));
  return [...c].map(([i, n]) => `${n}× ${esc(T().items[i])}`).join(', ');
}

function foeCard(f, raw, row, fi) {
  const t = tr();
  const s = f.stats;
  // KP, Ang, Vert, SpAng, SpVert, Init – Gen 1 hat einen Spezial-Wert; vor Gen 3 keine Fähigkeit und kein Wesen
  const old = G.gen <= 2;
  const order = G.gen === 1 ? [0, 1, 2, 4, 3] : [0, 1, 2, 4, 5, 3];
  const statLabel = i => (G.gen === 1 && i === 4 ? t.special : t.stat[i]);
  // Beste Antwort: gewinnt das Duell und steckt am wenigsten ein
  const rank = { win: 0, trade: 1, lose: 2 };
  const best = row.length ? row.reduce((a, b) => (rank[b.verdict] < rank[a.verdict]
    || (rank[b.verdict] === rank[a.verdict] && (b.theirBest?.score ?? 0) < (a.theirBest?.score ?? 0)) ? b : a)) : null;
  return `
    <article class="foe-card">
      <div class="foe-top">
        ${bigImg('foe-sprite', f.species, f.form)}
        <div class="foe-id">
          <h3>${esc(f.name)} <small>Lv. ${f.level}</small></h3>
          <div class="types">${f.types.map(typeBadge).join('')}</div>
        </div>
      </div>
      <dl class="foe-info">
        ${old ? '' : `<dt>${esc(t.ability)}</dt><dd>${esc(T().abilities[f.ability] || '—')}</dd>`}
        ${G.gen === 1 ? '' : `<dt>${esc(t.item)}</dt><dd>${f.item ? `${itemImg(f.item)}${esc(T().items[f.item])}` : esc(t.noItem)}</dd>`}
        ${old ? '' : `<dt>${esc(t.nature)}</dt><dd>${esc(natureText(f.nature))}</dd>`}
        <dt>${esc(t.ivs)}</dt><dd>${f.ivs.every(v => v === f.ivs[0]) ? f.ivs[0] : order.map(i => f.ivs[i]).join(' / ')}</dd>
      </dl>
      <div class="stat-grid${order.length === 5 ? ' is-5' : ''}">${order.map(i => `<span><small>${esc(statLabel(i))}</small><b>${s[i]}</b></span>`).join('')}</div>
      <ul class="move-list">${f.moves.map(mid => moveRow(mid)).join('')}</ul>
      ${row.length ? `<div class="vs">
        <div class="vs-title">${esc(t.vsTeam)}</div>
        ${row.map((d, mi) => duelRow(d, `${fi}:${mi}`, d === best)).join('')}
      </div>` : ''}
    </article>`;
}

function moveRow(mid) {
  const t = tr();
  const [type, , power, acc, cat] = PT.moveInfo[mid] || [];
  const prio = (B.moveExtra[mid] || [0])[0];
  return `<li><span class="type mini" style="--c:${TYPE_HEX[type]}">${esc(T().types[type])}</span>
    <span class="mv-name">${esc(moveName(mid))}</span>
    <span class="mv-meta">${cat === 1 ? esc(t.cat[1]) : `${power > 1 ? power : '—'} · ${esc(t.cat[cat])}`}${acc && acc <= 100 ? ` · ${acc} %` : ''}${prio ? ` · <b>${esc(t.prio(prio))}</b>` : ''}</span></li>`;
}

function duelRow(d, key, isBest) {
  const t = tr();
  const spd = d.tie ? `<span class="spd is-tie" title="${esc(t.speedTie)}">=</span>`
    : d.sMe > d.sFoe ? `<span class="spd is-fast" title="${esc(t.faster)}">▲</span>` : `<span class="spd is-slow" title="${esc(t.slower)}">▼</span>`;
  const mine = d.myBest, theirs = d.theirBest;
  const open = state.open.has(key);
  return `
    <button type="button" class="vs-row is-${d.verdict}${open ? ' is-open' : ''}" data-duel="${key}" aria-expanded="${open}">
      <span class="vs-mon">${iconImg(d.me.species)}<span>${esc(d.me.name)}<small>Lv. ${d.me.level}</small></span>${isBest ? `<em class="best">★ ${esc(t.best)}</em>` : ''}</span>
      ${spd}
      <span class="vs-out"><small>${esc(t.you)}</small>${mine ? `${esc(moveName(mine.mid))} <b>${rangeText(mine)}</b> <i>${verdictText(mine)}</i>` : `<i>${esc(t.noDamage)}</i>`}</span>
      <span class="vs-in"><small>${esc(t.foe)}</small>${theirs ? `${esc(moveName(theirs.mid))} <b>${rangeText(theirs)}</b> <i>${verdictText(theirs)}</i>` : `<i>${esc(t.noDamage)}</i>`}</span>
      <span class="vs-verdict">${esc(t[d.verdict])}</span>
    </button>
    ${open ? duelDetails(d) : ''}`;
}

function duelDetails(d) {
  const t = tr();
  const list = (rows, def) => rows.map(r => `
    <li>
      <span class="type mini" style="--c:${TYPE_HEX[r.type]}">${esc(T().types[r.type])}</span>
      <span class="mv-name">${esc(moveName(r.mid))}${r.hits ? ` <small>${esc(t.hits(Math.min(...Object.keys(r.hits).map(Number)), Math.max(...Object.keys(r.hits).map(Number))))}</small>` : ''}</span>
      <span class="mv-res"><b>${rangeText(r)}</b> ${verdictText(r)}</span>
      ${r.kind === 'dmg' && r.critRolls ? `<span class="mv-crit">${esc(t.crit(`${pct(Math.min(100, r.critRolls[0] / def.stats[0] * 100))}–${pct(Math.min(100, r.critRolls[r.critRolls.length - 1] / def.stats[0] * 100))} %`))}${(() => { const c = koCurve(r, def.stats[0], true)[0]; return c > r.curve[0] + 0.005 ? ` · ${esc(t.critKo(pct(c * 100)))}` : ''; })()}</span>` : ''}
      ${r.notes.length ? `<span class="mv-notes">${r.notes.map(esc).join(' · ')}</span>` : ''}
    </li>`).join('');
  return `<div class="duel-details">
    <div><h4>${esc(t.yourMoves)} → ${esc(d.foe.name)}</h4><ul>${list(d.mine, d.foe) || `<li class="muted">${esc(t.noDamage)}</li>`}</ul></div>
    <div><h4>${esc(d.foe.name)} → ${esc(d.me.name)}</h4><ul>${list(d.theirs, d.me) || `<li class="muted">${esc(t.noDamage)}</li>`}</ul></div>
  </div>`;
}

// ── Konter-Finder (Platin, counter.js) ────────────────────────────────────────
// Welche vor dem Kampf fangbaren Pokémon – mit Level-Cap, Level-Attacken und Entwicklung – halten das Gegner-Team
// am besten aus. Gerechnet mit der Duell-Rechnung des Planers; Ergebnisse je Kampf zwischengespeichert.
let counterData = null, counterLoad = null;
const counterCache = new Map();
function loadCounterData() {
  if (!counterLoad) {
    counterLoad = fetch('counter-pt.json').then(r => { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(d => { counterData = d; return d; });
    counterLoad.catch(() => { counterLoad = null; });
  }
  return counterLoad;
}
// Original-Lernlisten und -Entwicklungen: damit merkt sich ein Randomizer-Stand nur, was anders ist (rando.js)
const counterBase = () => loadCounterData().then(d => ({ learn: d.learn, evo: d.evo })).catch(() => null);
// Story-Kampf → Schritt im Spielverlauf; nach der Liga alles; andere Trainer wie der nächste Story-Kampf (Level-Cap)
function counterStep(id) {
  const C = window.BossCounter, g = B.story.find(x => Object.values(x.ids).includes(id));
  if (g && C.FIGHT_STEP[g.key] != null) return C.FIGHT_STEP[g.key];
  if (B.post.some(x => Object.values(x.ids).includes(id))) return C.POST;
  const cap = capOf(trainerOf(id)), next = B.story.find(x => C.FIGHT_STEP[x.key] != null && capOf(trainerOf(groupId(x))) >= cap);
  return next ? C.FIGHT_STEP[next.key] : C.POST;
}
// Kandidat als Kämpfer: Level-Cap, Level-Attacken bis dahin, DVs 15, neutrales Wesen, erste Fähigkeit
function counterMon(sp, level, learn) {
  const per = personalOf(sp, 0), ivs = new Array(6).fill(MANUAL_IV);
  return {
    side: 'me', species: sp, form: 0, level, item: 0, moves: defaultMoves(learn, level), nature: 0, ability: per[10] || 0, ivs,
    friendship: 70, base: per.slice(0, 6), types: per[6] === per[7] ? [per[6]] : [per[6], per[7]],
    stats: statsOf(per.slice(0, 6), ivs, [0, 0, 0, 0, 0, 0], level, 0, sp), name: T().species[sp] || `#${sp}`, key: `counter-${sp}`,
  };
}
function counterResult(id) {
  const tt = trainerOf(id), rd = state.rando, cap = capOf(tt);
  const k = [id, state.weather, state.starter, rd ? `${rd.name}|${rd.loadedAt}` : '', isEn()].join('|');
  if (counterCache.has(k)) return counterCache.get(k);
  const D = counterData, step = counterStep(id);
  const evo = D.evo.slice();
  if (rd && rd.evo) Object.keys(rd.evo).forEach(sp => { evo[sp] = rd.evo[sp]; });
  const learnOf = sp => (rd && rd.learn && rd.learn[sp]) || D.learn[sp] || [];
  const list = window.BossCounter.candidates({
    step, level: cap, wild: rd && Array.isArray(rd.wild) ? rd.wild : D.wild, areas: window.PT_ENCOUNTER_AREAS || {},
    table: window.PokeHubRando.wildTable, evo, starter: starterSpecies(state.starter),
  });
  const foes = tt.p.map(foeMon);
  const rows = list.map(c => {
    const me = counterMon(c.species, cap, learnOf(c.species));
    const duels = foes.map(f => duel(me, f));
    const win = duels.filter(d => d.verdict === 'win').length, close = duels.filter(d => d.verdict === 'trade').length;
    const ohko = duels.filter(d => d.ohko >= 0.5).length;
    // Vorsprung: eigener bester Treffer minus der des Gegners (in % der KP), über alle Gegner
    const edge = duels.reduce((s, d) => s + (d.myBest ? Math.min(100, d.myBest.score) : 0) - (d.theirBest ? Math.min(100, d.theirBest.score) : 0), 0);
    return { c, me, duels, win, close, score: win * 2 + close - ohko * 0.5, edge };
  }).sort((a, b) => b.score - a.score || b.edge - a.edge);
  const res = { step, cap, rows, rando: !!rd, randoEvo: !!(rd && rd.evo) };
  counterCache.set(k, res);
  return res;
}
const COUNTER_TOP = 5;
function counterHtml() {
  if (G.key !== 'pt') return '';
  return `<details class="counter" id="counter"${state.counter.open ? ' open' : ''}>
    <summary><span class="counter-title">${esc(tr().counterTitle)}</span><small id="counter-sum">${esc(tr().counterBusy)}</small></summary>
    <div class="counter-body" id="counter-body"><p class="muted">${esc(tr().counterBusy)}</p></div>
  </details>`;
}
// Inhalt nachträglich: Daten laden, dann rechnen (beim ersten Mal kurz „Wird berechnet …“)
function fillCounter(id) {
  if (G.key !== 'pt' || !$('counter')) return;
  const t = tr();
  if (!counterData) {
    loadCounterData().then(() => { if (state.fight === id) fillCounter(id); },
      () => { const b = $('counter-body'); if (b) b.innerHTML = `<p class="alert is-danger">${esc(t.counterError)}</p>`; $('counter-sum').textContent = ''; });
    return;
  }
  setTimeout(() => {
    if (state.fight !== id || !$('counter')) return;
    const r = counterResult(id);
    const n = r.rows.length, shown = state.counter.all ? r.rows : r.rows.slice(0, COUNTER_TOP);
    $('counter-sum').textContent = n > 1 ? t.counterSum(n, Math.min(COUNTER_TOP, n)) : t.counterNone;
    const manual = isManual(), team = manual ? loadManual() : [];
    const how = x => (x.how === 'starter' ? t.counterHowTo.starter : `${(isEn() && window.PT_ENCOUNTER_AREAS[x.place]?.en) || x.place} · ${t.counterHowTo[x.how]}`);
    $('counter-body').innerHTML = `
      <p class="counter-how">${esc(t.counterHow(r.cap))}${r.rando ? ` ${esc(r.randoEvo ? t.counterRando : t.counterRandoOld)}` : ''}</p>
      <ol class="counter-list">${shown.map((row, i) => {
        const sp = row.c.species, open = state.counter.row === sp;
        const bases = [...new Set(row.c.from.map(f => f.species).filter(x => x !== sp))];
        const ways = row.c.from.map(how).filter((x, j, a) => a.indexOf(x) === j);
        const inTeam = team.some(e => e.species === sp);
        return `<li class="counter-row${open ? ' is-open' : ''}">
          <button type="button" class="counter-main" data-counter-row="${sp}" aria-expanded="${open}">
            <span class="counter-rank">${i + 1}</span>
            <span class="counter-mon">${iconImg(sp)}<span><b>${esc(row.me.name)}</b><small>Lv. ${r.cap}${bases.length ? ` · ${esc(t.counterFrom(bases.map(b => T().species[b]).join(', ')))}` : ''}</small></span></span>
            <span class="counter-vs">${row.duels.map(d => `<span class="counter-foe is-${d.verdict}" title="${esc(`${d.foe.name}: ${t[d.verdict]}`)}">${iconImg(d.foe.species)}</span>`).join('')}</span>
            <span class="counter-beats">${esc(t.counterBeats(row.win, row.duels.length, row.close))}</span>
            <span class="counter-where">${esc(ways.slice(0, 3).join(', '))}${ways.length > 3 ? ` <small>+${ways.length - 3}</small>` : ''}</span>
          </button>
          ${open ? `<div class="counter-detail">
            <p class="counter-moves"><b>${esc(t.counterMoves)}:</b> ${row.me.moves.map(m => esc(moveName(m))).join(', ') || '—'}</p>
            <div class="vs">${row.duels.map((d, fi) => `<div class="vs-title">${esc(t.counterVs(d.foe.name, d.foe.level))}</div>${duelRow(d, `c${sp}-${fi}`, false)}`).join('')}</div>
            ${manual ? `<button type="button" class="btn-ghost" data-counter-add="${sp}"${inTeam || team.length >= 6 ? ' disabled' : ''}>${esc(inTeam ? t.counterAdded : t.counterAdd)}</button>` : ''}
          </div>` : ''}
        </li>`;
      }).join('')}</ol>
      ${n > COUNTER_TOP ? `<button type="button" class="btn-ghost counter-more" data-counter-all>${esc(state.counter.all ? t.counterLess : t.counterAll(n))}</button>` : ''}`;
    $('counter-body').querySelectorAll('[data-duel]').forEach(b => b.addEventListener('click', () => {
      const key = b.dataset.duel;
      if (state.open.has(key)) state.open.delete(key); else state.open.add(key);
      renderFight();
    }));
  }, counterCache.size ? 0 : 30);
}
// Kandidat ins eigene Team (Level-Cap, Level-Attacken wie oben)
function addCounterToTeam(sp) {
  const list = loadManual(), r = counterResult(state.fight), row = r.rows.find(x => x.c.species === sp);
  if (!row || list.length >= 6 || list.some(e => e.species === sp)) return;
  list.push({ species: sp, level: r.cap, moves: row.me.moves.slice(), nature: 0, ability: row.me.ability });
  saveManual(list);
  applySave();
}

// ── Box-Auswahl ───────────────────────────────────────────────────────────────
// mode 'box' = aus dem Spielstand; 'species' = alle Pokémon aus Platin fürs eigene Team (replace = Index zum Ersetzen)
function openPicker(mode = 'box', replace = null) {
  state.pickMode = mode;
  state.pickReplace = replace;
  $('picker-title').textContent = mode === 'species' ? tr().pickSpecies : tr().pickTitle;
  $('box-picker').hidden = false;
  $('picker-search').value = '';
  renderPicker();
  $('picker-search').focus();
}
function renderSpeciesPicker() {
  const q = $('picker-search').value.trim().toLowerCase();
  const names = sp => [PT.text.de.species[sp], PT.text.en.species[sp]].join(' ').toLowerCase();
  const list = [];
  for (let sp = 1; sp <= G.maxSpecies; sp++) if (!q || names(sp).includes(q) || String(sp) === q) list.push(sp);
  $('picker-list').innerHTML = list.map(sp => `<button type="button" class="pick" data-species="${sp}">${iconImg(sp)}<span>${esc(T().species[sp])}</span><small>#${sp}</small></button>`).join('');
  $('picker-list').querySelectorAll('[data-species]').forEach(b => b.addEventListener('click', async () => {
    $('box-picker').hidden = true;
    const res = await newManualEntry(+b.dataset.species);
    if (!res.entry) return;
    const list = loadManual();
    let i = state.pickReplace;
    if (i != null && list[i]) list[i] = res.entry; else { list.push(res.entry); i = list.length - 1; }
    saveManual(list);
    state.manualHint = res.offline ? tr().movesOffline : '';
    applySave();
    openEditor(i);
  }));
}
function renderPicker() {
  if (state.pickMode === 'species') { renderSpeciesPicker(); return; }
  const sv = currentSave();
  if (!sv) return;
  const q = $('picker-search').value.toLowerCase();
  const taken = new Set(state.team.map(m => m.key));
  const mons = allOwn(sv).filter(m => !taken.has(monKey(m)))
    .map(ownMon).filter(m => !q || m.name.toLowerCase().includes(q) || (T().species[m.species] || '').toLowerCase().includes(q))
    .sort((a, b) => b.level - a.level);
  $('picker-list').innerHTML = mons.map(m => `<button type="button" class="pick" data-pick="${esc(m.key)}">${iconImg(m.species)}<span>${esc(m.name)}</span><small>Lv. ${m.level}</small></button>`).join('');
  $('picker-list').querySelectorAll('[data-pick]').forEach(b => b.addEventListener('click', () => {
    const m = mons.find(x => x.key === b.dataset.pick);
    if (m && state.team.length < 6) { state.team.push(m); saveTeamChoice(); }
    $('box-picker').hidden = true;
    render();
  }));
}

// ── Sprache ───────────────────────────────────────────────────────────────────
function applyLang() {
  const t = tr();
  document.querySelectorAll('[data-i18n]').forEach(el => { const v = t[el.dataset.i18n]; if (typeof v === 'string') el.textContent = v; });
  document.querySelectorAll('[data-i18n-placeholder]').forEach(el => { const v = t[el.dataset.i18nPlaceholder]; if (typeof v === 'string') el.placeholder = v; });
  document.querySelectorAll('[data-i18n-title]').forEach(el => { const v = t[el.dataset.i18nTitle]; if (typeof v === 'string') el.title = v; });
  document.querySelectorAll('[data-i18n-aria]').forEach(el => { const v = t[el.dataset.i18nAria]; if (typeof v === 'string') el.setAttribute('aria-label', v); });
  $('lang-toggle').textContent = window.LANG.toUpperCase();
  // Spiel im Titel, Fußnote je Spiel
  const badge = document.querySelector('.game-badge');
  if (badge) badge.textContent = (G.name || HubSave.get(G.key).name)[isEn() ? 'en' : 'de'];
  const foot = document.querySelector('[data-i18n="footNote"]');
  if (foot && G.foot) foot.textContent = t[G.foot];
  // Team neu benennen (Artnamen hängen an der Sprache)
  const sv = isManual() ? null : currentSave();
  if (sv) {
    const pool = new Map(allOwn(sv).map(m => [monKey(m), m]));
    state.team = state.team.map(m => (pool.get(m.key) ? ownMon(pool.get(m.key)) : m));
  } else state.team = loadManual().map(manualMon);
  if (!$('mon-editor').hidden) renderEditor();
  if (B) render();
}

// ── Start ─────────────────────────────────────────────────────────────────────
async function init() {
  applyLang();
  try {
    const r = await fetch(G.file);
    if (!r.ok) throw new Error(r.status);
    B = await r.json();
    // Rot / Blau: Gen-1-Werte der Pokémon und Attacken aus bosses-rb.json, Namen aus dem Spiel davor
    PT = B.personal ? { ...G.data(), personal: B.personal, moveInfo: B.moveInfo } : G.data();
  } catch (e) {
    $('fight').innerHTML = `<p class="alert is-danger">${esc(tr().loadError)}</p>`;
    return;
  }
  $('starter-select').value = state.starter;
  await loadSaves();
}
// Anderes Hub-Spiel gewählt (Chip „Spiel wählen“, auch aus einem anderen Tab): Daten des Spiels laden
async function switchGame() {
  const k = gameOf();
  if (k === G.key) return;
  G = GAMES[k];
  PT = G.data();
  B = null;
  Object.assign(state, { fight: null, list: 'story', team: [], saves: [], save: 0, starter: savedStarter(), rando: loadRando() });
  if (G.weather === false) { state.weather = ''; $('weather-select').value = ''; }
  history.replaceState(null, '', location.pathname + location.search);
  await init();
}
document.addEventListener('hubgamechange', () => { switchGame(); });

$('lang-toggle').addEventListener('click', () => {
  window.LANG = window.LANG === 'de' ? 'en' : 'de';
  localStorage.setItem('hub-lang', window.LANG);
  document.documentElement.lang = window.LANG;
  applyLang();
});
$('load-save').addEventListener('click', () => $('file-input').click());
$('load-rom').addEventListener('click', () => $('rom-input').click());
$('rom-input').addEventListener('change', e => { const f = e.target.files[0]; e.target.value = ''; if (f) loadRom(f); });
$('file-input').addEventListener('change', e => { const f = e.target.files[0]; e.target.value = ''; if (f) loadFile(f).catch(() => showSaveError(tr().saveError)); });
$('starter-select').addEventListener('change', e => {
  if (!B || e.target.dataset.game !== G.key) { e.target.value = state.starter; return; }
  setStarter(e.target.value);
  // Rivale: auf die passende Variante wechseln
  const g = [...B.story, ...B.post].find(x => Object.values(x.ids).includes(state.fight));
  if (g && !g.ids.all) state.fight = groupId(g);
  render();
});
$('weather-select').addEventListener('change', e => { state.weather = e.target.value; renderFight(); });
$('version-select').addEventListener('change', e => {
  setVersion(e.target.value);
  const id = state.fight;
  if (![...storyList(), ...postList()].some(g => Object.values(g.ids).includes(id)) && B.trainers[id] && !state.search) pickDefaultFight();
  render();
});
document.querySelectorAll('.list-tab').forEach(b => b.addEventListener('click', () => { state.list = b.dataset.list; renderList(); }));
$('trainer-search').addEventListener('input', e => { state.search = e.target.value; renderList(); });
$('fight-select').addEventListener('change', e => selectFight(+e.target.value, true, true));
$('picker-close').addEventListener('click', () => { $('box-picker').hidden = true; });
$('box-picker').addEventListener('click', e => { if (e.target === $('box-picker')) $('box-picker').hidden = true; });
$('picker-search').addEventListener('input', renderPicker);
$('editor-close').addEventListener('click', closeEditor);
$('mon-editor').addEventListener('click', e => { if (e.target === $('mon-editor')) closeEditor(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('mon-editor').hidden) closeEditor(); });
$('team-strip').addEventListener('keydown', e => { const el = e.target.closest('[data-edit]'); if (el && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); openEditor(+el.dataset.edit); } });
window.addEventListener('hashchange', () => { if (!B) return; const id = fightFromHash(); if (id != null && id !== state.fight) selectFight(id); });

init();
