/*
 * Save-Viewer – Oberfläche. Liest Spielstände mit HubSave (hub-save.js: Platin, Diamant/Perl, HeartGold/SoulSilver oder Omega Rubin /
 * Alpha Saphir) und zeigt
 * Trainer, Team, Boxen, Fangorte und Pokédex an. Bis zu zwei Spielstände gleichzeitig
 * (z. B. für Duo/Soul Link), die letzten Dateien bleiben in IndexedDB auf dem Gerät.
 */
(function () {
  'use strict';

  // Spiel des gerade gezeigten Spielstands (useGame): Infos aus hub-save.js und seine Spieldaten
  var G = HubSave.get('pt'), D = G.D;
  var SPR = 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites';
  var ICON_SPR = SPR + '/pokemon/versions/generation-vii/icons/';
  var MAX_SAVES = 2;

  // Typfarben wie im restlichen Hub, Reihenfolge = PKHeX-Typ-Index
  var TYPE_HEX = ['#bbbbaa', '#bb5544', '#96caff', '#9553cd', '#a67439', '#bbaa66', '#92c12a', '#6e4370', '#aaaabb',
    '#ff421c', '#2c9be3', '#62bc5a', '#ffdc00', '#ff6380', '#74cfc0', '#5670be', '#4e4545', '#ec8fe6', '#68a090'];   // 18 = ??? (Typ von Fluch in Gen 4)
  var TYPE_RGB = TYPE_HEX.map(function (h) {
    return [1, 3, 5].map(function (i) { return parseInt(h.substr(i, 2), 16); }).join(',');
  });
  var ARCEUS = ['normal', 'fighting', 'flying', 'poison', 'ground', 'rock', 'bug', 'ghost', 'steel', 'unknown',
    'fire', 'water', 'grass', 'electric', 'psychic', 'ice', 'dragon', 'dark'];
  var ARCEUS_TYPE = [0, 1, 2, 3, 4, 5, 6, 7, 8, -1, 9, 10, 11, 12, 13, 14, 15, 16];
  var FEMALE = new Set(D.femaleSprites);
  function useGame(sv) {
    G = sv ? sv.game : HubSave.get('pt');
    D = G.D;
    FEMALE = new Set(D.femaleSprites);
  }
  // Zwei Spielstände aus verschiedenen Spielen: kein Soul Link, Fangorte nur vom gezeigten
  function sameGame() { return state.saves.length < 2 || state.saves[0].game.key === state.saves[1].game.key; }
  // Formen, deren Grundform einen eigenen Namen hat (Burmy-Umhang, Westliches Meer, Vivillon-Muster …)
  var FORM0_NAMED = [412, 413, 422, 423, 550, 585, 586, 666, 669, 670, 671, 710, 711];

  var FORMS = {
    de: {
      172: ['', 'Strubbelohr'],
      386: ['Normalform', 'Angriffsform', 'Verteidigungsform', 'Initiativeform'],
      412: ['Pflanzenumhang', 'Sandumhang', 'Lumpenumhang'], 413: ['Pflanzenumhang', 'Sandumhang', 'Lumpenumhang'],
      422: ['Westliches Meer', 'Östliches Meer'], 423: ['Westliches Meer', 'Östliches Meer'],
      479: ['', 'Hitze', 'Wasch', 'Frost', 'Wirbel', 'Schneid'],
      487: ['Wandelform', 'Urform'], 492: ['Landform', 'Zenitform']
    },
    en: {
      172: ['', 'Spiky-eared'],
      386: ['Normal Forme', 'Attack Forme', 'Defense Forme', 'Speed Forme'],
      412: ['Plant Cloak', 'Sandy Cloak', 'Trash Cloak'], 413: ['Plant Cloak', 'Sandy Cloak', 'Trash Cloak'],
      422: ['West Sea', 'East Sea'], 423: ['West Sea', 'East Sea'],
      479: ['', 'Heat', 'Wash', 'Frost', 'Fan', 'Mow'],
      487: ['Altered Forme', 'Origin Forme'], 492: ['Land Forme', 'Sky Forme']
    }
  };

  var VERSIONS = {
    de: { 1: 'Saphir', 2: 'Rubin', 3: 'Smaragd', 4: 'Feuerrot', 5: 'Blattgrün', 7: 'HeartGold', 8: 'SoulSilver', 10: 'Diamant', 11: 'Perl', 12: 'Platin', 15: 'Colosseum/XD',
      20: 'Weiß', 21: 'Schwarz', 22: 'Weiß 2', 23: 'Schwarz 2', 24: 'X', 25: 'Y', 26: 'Alpha Saphir', 27: 'Omega Rubin' },
    en: { 1: 'Sapphire', 2: 'Ruby', 3: 'Emerald', 4: 'FireRed', 5: 'LeafGreen', 7: 'HeartGold', 8: 'SoulSilver', 10: 'Diamond', 11: 'Pearl', 12: 'Platinum', 15: 'Colosseum/XD',
      20: 'White', 21: 'Black', 22: 'White 2', 23: 'Black 2', 24: 'X', 25: 'Y', 26: 'Alpha Sapphire', 27: 'Omega Ruby' }
  };
  var LANGS = { 1: 'JPN', 2: 'ENG', 3: 'FRA', 4: 'ITA', 5: 'GER', 7: 'SPA', 8: 'KOR' };

  var I18N = {
    de: {
      'nav.home': 'Home', 'nav.run': 'Run', 'nav.team': 'Team', 'nav.trio': 'Trio', 'nav.catchrate': 'Fangrate',
      'nav.damage': 'Schaden', 'nav.types': 'Typen', 'nav.info': 'Dex', 'nav.map': 'Karte', 'nav.save': 'Save', 'nav.rules': 'Regeln',
      'subtitle': 'Lade deinen Spielstand (Platin, Diamant/Perl, HeartGold/SoulSilver, Omega Rubin / Alpha Saphir oder X / Y) und sieh dir Team, Boxen und Fangorte an. Ändern (Bonbons, Beutel, Geld …) geht im <a href="../SaveEditor/index.html">Save-Editor</a>.',
      'drop.title': 'Spielstand hier reinziehen oder antippen',
      'drop.sub': 'Pokémon Platin, Diamant/Perl oder HeartGold/SoulSilver (.sav/.dsv) oder Omega Rubin / Alpha Saphir bzw. X / Y („main“ von Citra). Die Datei wird nur auf deinem Gerät gelesen und nirgendwo hochgeladen.',
      'drop.offline': '✓ Funktioniert offline',
      'tab.team': 'Team', 'tab.boxes': 'Boxen', 'tab.encounters': 'Fangorte', 'tab.dex': 'Pokédex', 'tab.link': 'Soul Link',
      'help.title': 'Wo finde ich meinen Spielstand?',
      'help.intro': 'Du brauchst den normalen Spielstand, der beim Speichern im Spiel entsteht – nicht einen Savestate des Emulators. Also vorher im Spiel speichern!',
      'help.desmume': 'Ordner <code>Battery</code>, Datei endet auf <code>.dsv</code>',
      'help.melon': 'Liegt als <code>.sav</code> neben der ROM-Datei',
      'help.drastic': 'Ordner <code>DraStic/backup</code>, Datei endet auf <code>.dsv</code>',
      'help.delta': 'Spiel lange drücken → Spielstand exportieren → in Dateien sichern',
      'help.citra': 'Am PC: Rechtsklick aufs Spiel → <i>Speicherdatenordner öffnen</i> → Datei <code>main</code>. Am Handy (Citra/Azahar): im beim ersten Start gewählten Ordner unter <code>sdmc/Nintendo 3DS/…/title/00040000/0011c400/data/00000001</code> (Omega Rubin; Alpha Saphir <code>0011c500</code>, X <code>00055d00</code>, Y <code>00055e00</code>)',
      'help.hacks': 'ROM-Hacks auf Platin-, Diamant/Perl- oder HG/SS-Basis (z. B. Renegade Platinum) lassen sich meist auch lesen – Basiswerte und Typen können dort aber vom Original abweichen.',
      'foot.local': 'Alles passiert lokal in deinem Browser. Zuletzt geladene Spielstände bleiben nur auf diesem Gerät gespeichert.',
      'foot.credits': 'Speicherformat nach PKHeX · Sprites von PokéAPI',
      addSave: '+ Zweiter Spielstand', addSaveTitle: 'z. B. für Duo- oder Soul-Link-Runs',
      remove: 'Entfernen', loadedAt: 'geladen',
      errSize: function (kb) { return 'Das sieht nicht nach einem Spielstand aus (' + kb + ' KB – Platin, Diamant/Perl und HG/SS haben 512 KB, Omega Rubin / Alpha Saphir 472 KB, X / Y 406 KB). Nimm den Ingame-Spielstand (.sav/.dsv bzw. „main“), keinen Savestate.'; },
      errGame: function (g) { return 'Das ist ein Spielstand von ' + g + ' – unterstützt werden Platin, Diamant/Perl, HeartGold/SoulSilver, Omega Rubin / Alpha Saphir und X / Y.'; },
      errUnknown: 'Kein Spielstand von Platin, Diamant/Perl, HeartGold/SoulSilver, Omega Rubin / Alpha Saphir oder X / Y erkannt. Nimm den Ingame-Spielstand (.sav/.dsv bzw. „main“ von Citra) und speichere im Spiel mindestens einmal.',
      errRead: 'Die Datei konnte nicht gelesen werden.',
      errStore: 'Der Spielstand wird angezeigt, konnte auf diesem Gerät aber nicht dauerhaft gespeichert werden (Speicher voll?). Nach einem Neustart ist der alte Stand zu sehen.',
      warnChecksum: 'Die Prüfsumme des Spielstands stimmt nicht – die Datei ist eventuell beschädigt. Angezeigte Werte können falsch sein.',
      warnFallback: 'Der neueste Speicherblock ist beschädigt (Speichern abgebrochen?). Angezeigt wird der vorherige Spielstand.',
      warnBad: function (n) { return n + (n === 1 ? ' Platz enthält' : ' Plätze enthalten') + ' ein beschädigtes Pokémon („Böses Ei“) und wird ausgeblendet.'; },
      id: 'ID', playTime: 'Spielzeit', money: 'Geld', rival: 'Rivale', coins: 'Münzen', started: 'Abenteuer seit', champion: 'Champ',
      regionDex: function (r) { return r + '-Dex'; }, nationalDex: 'Nationaldex', caught: 'gefangen', seen: 'gesehen',
      badgeOf: function (c) { return 'Orden aus ' + c; },
      team: 'Team', emptyTeam: 'Kein Pokémon im Team.', daycare: 'Pension', daycareGain: function (n) { return '+' + n + ' EP in der Pension'; },
      box: 'Box', boxEmpty: 'Diese Box ist leer.', graveyard: 'Friedhof-Box', none: 'keine', search: 'In allen Boxen suchen …',
      noResults: 'Nichts gefunden.', inBox: function (b) { return 'Box ' + b; },
      encSummary: function (l, n) { return l + ' Fangorte · ' + n + ' Pokémon'; },
      encDead: function (n) { return n + ' im Friedhof'; },
      location: 'Ort', noLocation: 'Ohne Fangort', eggs: 'Eier (noch nicht geschlüpft)', hatched: 'aus Ei',
      tagTeam: 'Team', tagDaycare: 'Pension', tagDead: '†', traded: 'getauscht',
      dexMode: { national: 'National' }, legendCaught: 'gefangen', legendSeen: 'gesehen', legendUnseen: 'unbekannt',
      lv: 'Lv.', egg: 'Ei', nature: 'Wesen', ability: 'Fähigkeit', hiddenAbility: 'versteckt', item: 'Item', noItem: '—', hiddenPower: 'Kraftreserve',
      friendship: 'Freundschaft', eggCycles: 'Ei-Zyklen übrig', pokerus: 'Pokérus', pkrsActive: 'infiziert', pkrsCured: 'immun',
      exp: 'EP', toNext: function (n) { return 'noch ' + n.toLocaleString('de-DE') + ' EP bis zum nächsten Level'; }, maxLevel: 'Maximales Level',
      stats: 'Statuswerte', statNames: ['KP', 'Angriff', 'Verteidigung', 'Initiative', 'Sp.-Angr.', 'Sp.-Vert.'], statShort: ['KP', 'Ang', 'Vert', 'Init', 'SpA', 'SpV'],
      colValue: 'Wert', colBase: 'Basis', total: 'Summe',
      moves: 'Attacken', noMoves: 'Keine Attacken.', ppUnit: 'AP', cat: { 1: 'Status', 2: 'Phys.', 3: 'Spez.' }, acc: 'Gen.', power: 'Stärke',
      origin: 'Herkunft', metAt: 'Gefangen in', metLevel: 'Fanglevel', metDate: 'Fangdatum', ball: 'Ball', eggFrom: 'Ei erhalten in', hatchedAt: 'Geschlüpft in',
      ot: 'Originaltrainer', game: 'Spiel', language: 'Sprache', fateful: 'Event-Pokémon',
      openDex: 'Im Pokédex ansehen →', close: 'Schließen',
      status: { slp: 'SLF', psn: 'GIF', brn: 'BRT', frz: 'GFR', par: 'PAR', tox: 'GIF', ko: 'K.O.' },
      link: {
        sameTrainer: 'Beide Spielstände gehören demselben Trainer – für Soul Link brauchst du die Spielstände von zwei Spielern.',
        howTitle: 'So wird verknüpft',
        how: 'Automatisch nach Fangort. Gibt es an einem Ort mehrere Fänge, entscheidet das Fangdatum – solche Paare sind mit „prüfen“ markiert. Deine Korrekturen werden auf diesem Gerät gespeichert und gelten auch für spätere Spielstände.',
        src: { auto: 'auto', check: 'prüfen', manual: 'manuell' },
        srcTitle: { auto: 'Einziger Fang beider Spieler an diesem Ort', check: 'Mehrere Fänge am Ort – nach Fangdatum zugeordnet', manual: 'Von dir festgelegt' },
        confirm: '✓ Passt', change: 'Ändern', unlink: 'Trennen', link: 'Verknüpfen', ignore: 'Nicht im Run', restore: 'Zurückholen', auto: 'Automatisch',
        pickPartner: 'Partner wählen',
        reset: 'Korrekturen zurücksetzen', resetConfirm: 'Alle manuellen Verknüpfungen, Ausnahmen und Festlegungen für diesen Run löschen?',
        fixLead: 'Hier lösen:',
        fix: { team: 'Beide ins Team', box: 'Beide in die Box', dead: 'Beide tot' },
        fixTitle: {
          team: 'Für Duo zählen beide als Team – im Spiel dann bei Gelegenheit beide ins Team holen.',
          box: 'Für Duo zählen beide als Box – im Spiel dann bei Gelegenheit beide in die Box legen.',
          dead: 'Für Duo zählt der Partner auch als tot – im Spiel dann bei Gelegenheit in die Friedhof-Box legen.'
        },
        teamFull: 'Das Team in Duo ist schon voll (6 Paare).',
        unfix: 'Wie im Spiel', unfixTitle: 'Festlegung aufheben – wieder so zählen, wie es im Spielstand steht',
        fixedTitle: function (st) { return 'Im Spielstand: ' + st + ' – hier für Duo anders festgelegt'; },
        ignored: function (n) { return n + ' nicht im Run'; }, ignoredHint: 'Gehören nicht zum Run (z. B. VM-Helfer) und werden weder verknüpft noch nach Duo übernommen.',
        reasons: {
          noMatch: function (p) { return p + ' hat hier nichts'; }, extra: 'Weiterer Fang am Ort', traded: 'Getauscht',
          blocked: 'Manuell getrennt', partnerGone: 'Partner nicht mehr da', noLocation: 'Kein Fangort'
        },
        st: { team: 'Team', box: 'Box', daycare: 'Pension', dead: 'Tot', fainted: 'K.O.' },
        // Abschnitte: [Überschrift, Hinweis]
        sec: {
          todo: ['Zu klären', 'Erst danach kann es nach Duo.'],
          team: ['Team', 'Gleicher Platz in Duo = Paar.'],
          box: ['Box', ''],
          grave: ['Friedhof', ''],
          solo: ['Ohne Partner', 'Bleiben in Duo draußen – oder Partner wählen, falls einer fehlt.']
        },
        // Gruppen in „Zu klären“: [Überschrift, was zu tun ist]
        todo: {
          death: ['Einer tot, Partner lebt noch', 'Mit „Beide tot“ direkt hier lösen (im Spiel den Partner dann in die Friedhof-Box legen) – oder „Ändern“, falls die Verknüpfung falsch ist.'],
          team: ['Partner nicht im Team', 'Direkt hier festlegen, ob beide ins Team oder in die Box gehören (im Spiel dann genauso umlegen) – oder „Ändern“, falls die Verknüpfung falsch ist.'],
          solo: ['Im Team, aber ohne Partner', 'Partner wählen – oder „Nicht im Run“, wenn es nicht zum Run gehört (z. B. ein VM-Helfer).']
        },
        toEditor: 'Ohne Spiel umräumen: im Save-Editor verschieben →',
        pickTitle: 'Partner wählen', pickSame: 'Gleicher Fangort', pickFree: 'Ohne Partner', pickTaken: 'Schon verknüpft – wird dabei getrennt', pickNone: 'Keinen Partner',
        partner: 'Soul-Link-Partner', noPartner: 'Kein Partner', isIgnored: 'Nicht im Run',
        duo: {
          ready: 'Alles passt – bereit für Duo.',
          blocked: function (n) { return (n === 1 ? '1 Sache' : n + ' Sachen') + ' unten zu klären, dann kann es nach Duo.'; },
          team: function (n) { return n + (n === 1 ? ' Team-Paar' : ' Team-Paare'); },
          box: function (n) { return n + (n === 1 ? ' Box-Paar' : ' Box-Paare'); },
          grave: function (n) { return n + ' im Friedhof'; },
          solo: function (n) { return n + ' ohne Partner'; },
          p1: 'Spieler 1', p2: 'Spieler 2', swap: '⇄ Tauschen', swapTitle: 'Wer in Duo Spieler 1 ist',
          go: 'In Duo übernehmen →',
          note: 'Ersetzt in Duo Teams, Box und Friedhof. Seid ihr in Duo verbunden, bekommt dein Mitspieler es gleich mit.',
          soloNote: function (n) { return n + (n === 1 ? ' Pokémon ohne Partner bleibt' : ' Pokémon ohne Partner bleiben') + ' draußen.'; },
          checkNote: function (n) { return n + (n === 1 ? ' Paar wurde' : ' Paare wurden') + ' nach Fangdatum zugeordnet – kurz prüfen.'; },
          fixNote: function (n) { return n + (n === 1 ? ' Pokémon steht' : ' Pokémon stehen') + ' hier anders als im Spiel – im Spiel bei Gelegenheit genauso umlegen.'; },
          eggs: function (n) { return n + (n === 1 ? ' Ei wird' : ' Eier werden') + ' übersprungen.'; },
          pTeam: function (n, max) { return n + ' Team-Paare – Duo hat nur ' + max + ' Plätze.'; },
          pBox: function (n, max) { return n + ' Box-Paare – Duo hat nur ' + max + ' Plätze.'; },
          pName: function (n) { return n + ' Pokémon, die Duo nicht kennt.'; }
        }
      }
    },
    en: {
      'nav.home': 'Home', 'nav.run': 'Run', 'nav.team': 'Team', 'nav.trio': 'Trio', 'nav.catchrate': 'Catch Rate',
      'nav.damage': 'Damage', 'nav.types': 'Types', 'nav.info': 'Dex', 'nav.map': 'Map', 'nav.save': 'Save', 'nav.rules': 'Rules',
      'subtitle': 'Load your save file (Platinum, Diamond/Pearl, HeartGold/SoulSilver, Omega Ruby / Alpha Sapphire or X / Y) and browse your team, boxes and catch locations. To change things (candies, bag, money …) use the <a href="../SaveEditor/index.html">Save Editor</a>.',
      'drop.title': 'Drop your save file here or tap',
      'drop.sub': 'Pokémon Platinum, Diamond/Pearl or HeartGold/SoulSilver (.sav/.dsv) or Omega Ruby / Alpha Sapphire or X / Y (“main” from Citra). The file is only read on your device and never uploaded.',
      'drop.offline': '✓ Works offline',
      'tab.team': 'Team', 'tab.boxes': 'Boxes', 'tab.encounters': 'Encounters', 'tab.dex': 'Pokédex', 'tab.link': 'Soul Link',
      'help.title': 'Where do I find my save file?',
      'help.intro': 'You need the regular save file the game writes when you save in-game – not an emulator save state. So save in the game first!',
      'help.desmume': 'Folder <code>Battery</code>, file ends with <code>.dsv</code>',
      'help.melon': 'Stored as <code>.sav</code> next to the ROM',
      'help.drastic': 'Folder <code>DraStic/backup</code>, file ends with <code>.dsv</code>',
      'help.delta': 'Long-press the game → Export Save File → Save to Files',
      'help.citra': 'On PC: right-click the game → <i>Open Save Data Location</i> → file <code>main</code>. On a phone (Citra/Azahar): in the folder chosen on first start, under <code>sdmc/Nintendo 3DS/…/title/00040000/0011c400/data/00000001</code> (Omega Ruby; Alpha Sapphire <code>0011c500</code>, X <code>00055d00</code>, Y <code>00055e00</code>)',
      'help.hacks': 'Platinum-, Diamond/Pearl- or HG/SS-based ROM hacks (e.g. Renegade Platinum) usually load too – base stats and types may differ from vanilla, though.',
      'foot.local': 'Everything happens locally in your browser. Recently loaded saves are only kept on this device.',
      'foot.credits': 'Save format per PKHeX · Sprites from PokéAPI',
      addSave: '+ Second save', addSaveTitle: 'e.g. for Duo or Soul Link runs',
      remove: 'Remove', loadedAt: 'loaded',
      errSize: function (kb) { return 'This doesn\'t look like a save file (' + kb + ' KB – Platinum, Diamond/Pearl and HG/SS have 512 KB, Omega Ruby / Alpha Sapphire 472 KB, X / Y 406 KB). Use the in-game save (.sav/.dsv or “main”), not a save state.'; },
      errGame: function (g) { return 'This is a ' + g + ' save – supported are Platinum, Diamond/Pearl, HeartGold/SoulSilver, Omega Ruby / Alpha Sapphire and X / Y.'; },
      errUnknown: 'No Platinum, Diamond/Pearl, HeartGold/SoulSilver, Omega Ruby / Alpha Sapphire or X / Y save detected. Use the in-game save (.sav/.dsv or “main” from Citra) and save in the game at least once.',
      errRead: 'The file could not be read.',
      errStore: 'The save is shown, but it could not be stored permanently on this device (storage full?). After a restart you will see the previous state.',
      warnChecksum: 'The save checksum doesn\'t match – the file may be corrupted. Values shown could be wrong.',
      warnFallback: 'The newest save block is corrupted (interrupted save?). Showing the previous save instead.',
      warnBad: function (n) { return n + (n === 1 ? ' slot contains' : ' slots contain') + ' a corrupted Pokémon ("Bad Egg") and is hidden.'; },
      id: 'ID', playTime: 'Play time', money: 'Money', rival: 'Rival', coins: 'Coins', started: 'Adventure started', champion: 'Champion',
      regionDex: function (r) { return r + ' Dex'; }, nationalDex: 'National Dex', caught: 'caught', seen: 'seen',
      badgeOf: function (c) { return 'Badge from ' + c; },
      team: 'Team', emptyTeam: 'No Pokémon in the party.', daycare: 'Day Care', daycareGain: function (n) { return '+' + n + ' EXP at the Day Care'; },
      box: 'Box', boxEmpty: 'This box is empty.', graveyard: 'Graveyard box', none: 'none', search: 'Search all boxes …',
      noResults: 'Nothing found.', inBox: function (b) { return 'Box ' + b; },
      encSummary: function (l, n) { return l + ' locations · ' + n + ' Pokémon'; },
      encDead: function (n) { return n + ' in the graveyard'; },
      location: 'Location', noLocation: 'No location', eggs: 'Eggs (not hatched yet)', hatched: 'from egg',
      tagTeam: 'Team', tagDaycare: 'Day Care', tagDead: '†', traded: 'traded',
      dexMode: { national: 'National' }, legendCaught: 'caught', legendSeen: 'seen', legendUnseen: 'unknown',
      lv: 'Lv.', egg: 'Egg', nature: 'Nature', ability: 'Ability', hiddenAbility: 'hidden', item: 'Item', noItem: '—', hiddenPower: 'Hidden Power',
      friendship: 'Friendship', eggCycles: 'Egg cycles left', pokerus: 'Pokérus', pkrsActive: 'infected', pkrsCured: 'cured',
      exp: 'EXP', toNext: function (n) { return n.toLocaleString('en-US') + ' EXP to the next level'; }, maxLevel: 'Max level',
      stats: 'Stats', statNames: ['HP', 'Attack', 'Defense', 'Speed', 'Sp. Atk', 'Sp. Def'], statShort: ['HP', 'Atk', 'Def', 'Spe', 'SpA', 'SpD'],
      colValue: 'Stat', colBase: 'Base', total: 'Total',
      moves: 'Moves', noMoves: 'No moves.', ppUnit: 'PP', cat: { 1: 'Status', 2: 'Phys.', 3: 'Spec.' }, acc: 'Acc.', power: 'Power',
      origin: 'Origin', metAt: 'Met at', metLevel: 'Met level', metDate: 'Met on', ball: 'Ball', eggFrom: 'Egg received at', hatchedAt: 'Hatched at',
      ot: 'Original trainer', game: 'Game', language: 'Language', fateful: 'Event Pokémon',
      openDex: 'Open in Pokédex →', close: 'Close',
      status: { slp: 'SLP', psn: 'PSN', brn: 'BRN', frz: 'FRZ', par: 'PAR', tox: 'TOX', ko: 'FNT' },
      link: {
        sameTrainer: 'Both saves belong to the same trainer – Soul Link needs the saves of two players.',
        howTitle: 'How linking works',
        how: 'Automatically by catch location. If there are several catches at one location, the catch date decides – those pairs are marked “check”. Your corrections are stored on this device and also apply to later saves.',
        src: { auto: 'auto', check: 'check', manual: 'manual' },
        srcTitle: { auto: 'Only catch of both players at this location', check: 'Several catches here – matched by catch date', manual: 'Set by you' },
        confirm: '✓ Correct', change: 'Change', unlink: 'Unlink', link: 'Link', ignore: 'Not in run', restore: 'Bring back', auto: 'Automatic',
        pickPartner: 'Choose partner',
        reset: 'Reset corrections', resetConfirm: 'Delete all manual links, exceptions and overrides for this run?',
        fixLead: 'Fix here:',
        fix: { team: 'Both in team', box: 'Both in box', dead: 'Both dead' },
        fixTitle: {
          team: 'Both count as team for Duo – move both into the team in the game when you get the chance.',
          box: 'Both count as box for Duo – move both into the box in the game when you get the chance.',
          dead: 'The partner counts as dead for Duo too – move it to the graveyard box in the game when you get the chance.'
        },
        teamFull: 'The team in Duo is already full (6 pairs).',
        unfix: 'As in game', unfixTitle: 'Remove the override – count it the way the save says again',
        fixedTitle: function (st) { return 'In the save: ' + st + ' – overridden here for Duo'; },
        ignored: function (n) { return n + ' not in run'; }, ignoredHint: 'Not part of the run (e.g. HM helpers) – never linked and not sent to Duo.',
        reasons: {
          noMatch: function (p) { return p + ' has nothing here'; }, extra: 'Extra catch here', traded: 'Traded',
          blocked: 'Unlinked manually', partnerGone: 'Partner no longer there', noLocation: 'No location'
        },
        st: { team: 'Team', box: 'Box', daycare: 'Day Care', dead: 'Dead', fainted: 'Fainted' },
        // Sections: [heading, hint]
        sec: {
          todo: ['To sort out', 'Needed before sending to Duo.'],
          team: ['Team', 'Same slot in Duo = pair.'],
          box: ['Box', ''],
          grave: ['Graveyard', ''],
          solo: ['Without partner', 'Stay out of Duo – or choose a partner if one is missing.']
        },
        // Groups in “To sort out”: [heading, what to do]
        todo: {
          death: ['One dead, partner still alive', 'Fix it right here with “Both dead” (then move the partner to the graveyard box in the game) – or “Change” if the link is wrong.'],
          team: ['Partner not in the team', 'Decide right here whether both belong in the team or the box (then move them the same way in the game) – or “Change” if the link is wrong.'],
          solo: ['In the team but without partner', 'Choose a partner – or “Not in run” if it is not part of the run (e.g. an HM helper).']
        },
        toEditor: 'Move them without the game: in the Save Editor →',
        pickTitle: 'Choose partner', pickSame: 'Same location', pickFree: 'Without partner', pickTaken: 'Already linked – will be unlinked', pickNone: 'No partner',
        partner: 'Soul Link partner', noPartner: 'No partner', isIgnored: 'Not in run',
        duo: {
          ready: 'Everything fits – ready for Duo.',
          blocked: function (n) { return (n === 1 ? '1 thing' : n + ' things') + ' to sort out below, then it can go to Duo.'; },
          team: function (n) { return n + (n === 1 ? ' team pair' : ' team pairs'); },
          box: function (n) { return n + (n === 1 ? ' box pair' : ' box pairs'); },
          grave: function (n) { return n + ' in the graveyard'; },
          solo: function (n) { return n + ' without partner'; },
          p1: 'Player 1', p2: 'Player 2', swap: '⇄ Swap', swapTitle: 'Who is player 1 in Duo',
          go: 'Send to Duo →',
          note: 'Replaces the teams, box and graveyard in Duo. If you are connected in Duo, your partner gets it right away.',
          soloNote: function (n) { return n + ' Pokémon without partner ' + (n === 1 ? 'stays' : 'stay') + ' out.'; },
          checkNote: function (n) { return n + (n === 1 ? ' pair was' : ' pairs were') + ' matched by catch date – give it a quick check.'; },
          fixNote: function (n) { return n + ' Pokémon ' + (n === 1 ? 'is' : 'are') + ' placed differently here than in the game – move ' + (n === 1 ? 'it' : 'them') + ' the same way in the game when you get the chance.'; },
          eggs: function (n) { return n + (n === 1 ? ' egg is' : ' eggs are') + ' skipped.'; },
          pTeam: function (n, max) { return n + ' team pairs – Duo only has ' + max + ' slots.'; },
          pBox: function (n, max) { return n + ' box pairs – Duo only has ' + max + ' slots.'; },
          pName: function (n) { return n + ' Pokémon Duo does not know.'; }
        }
      }
    }
  };

  /* ── Zustand ───────────────────────────────────────────────────── */
  var lang = 'de';
  try { lang = localStorage.getItem('hub-lang') === 'en' ? 'en' : 'de'; } catch (e) {}
  var state = { saves: [], active: 0, tab: 'team', dexMode: 'regional', search: '', pendingSlot: null, link: null };

  var $ = function (id) { return document.getElementById(id); };
  function L() { return I18N[lang]; }
  function T() { return D.text[lang]; }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function num(n) { return Number(n).toLocaleString(lang === 'de' ? 'de-DE' : 'en-US'); }
  function pad(n, w) { return String(n).padStart(w, '0'); }

  /* ── Speicher auf dem Gerät (IndexedDB) ────────────────────────── */
  var Store = (function () {
    var dbp = null;
    function db() {
      if (!dbp) {
        dbp = new Promise(function (res, rej) {
          if (!window.indexedDB) { rej(new Error('no idb')); return; }
          var r = indexedDB.open('pokehub-saveviewer', 1);
          r.onupgradeneeded = function () { r.result.createObjectStore('saves', { keyPath: 'slot' }); };
          r.onsuccess = function () { res(r.result); };
          r.onerror = function () { rej(r.error); };
        });
      }
      return dbp;
    }
    function run(mode, fn) {
      return db().then(function (d) {
        return new Promise(function (res, rej) {
          var t = d.transaction('saves', mode);
          var req = fn(t.objectStore('saves'));
          t.oncomplete = function () { res(req && req.result); };
          t.onerror = t.onabort = function () { rej(t.error); };
        });
      });
    }
    return {
      all: function () { return run('readonly', function (s) { return s.getAll(); }).catch(function () { return []; }); },
      // true = dauerhaft gespeichert bzw. gelöscht; false wird angezeigt (sonst fehlt der Spielstand
      // nach dem Neustart oder taucht wieder auf, ohne dass man es merkt)
      put: function (rec) { return run('readwrite', function (s) { return s.put(rec); }).then(function () { return true; }, function () { return false; }); },
      del: function (slot) { return run('readwrite', function (s) { return s.delete(slot); }).then(function () { return true; }, function () { return false; }); }
    };
  })();

  /* ── Namen & Bilder ────────────────────────────────────────────── */
  function speciesName(sp) { return T().species[sp] || ('#' + sp); }
  function monName(m) {
    if (m.isEgg) return L().egg;
    return m.isNicknamed && m.nickname ? m.nickname : speciesName(m.species);
  }
  function formName(m) {
    if (D.formNames) {                                   // Omega Rubin / Alpha Saphir: Namen aus den Spieldaten
      if (m.species === 201) return m.form < 26 ? String.fromCharCode(65 + m.form) : (m.form === 26 ? '!' : '?');
      if (m.species === 493) return m.form ? T().types[m.form] || '' : '';
      var names = D.formNames[m.species];
      if (!names || (!m.form && FORM0_NAMED.indexOf(m.species) < 0)) return '';
      return names[lang][m.form] || '';
    }
    if (m.species === 201) return m.form < 26 ? String.fromCharCode(65 + m.form) : (m.form === 26 ? '!' : '?');
    if (m.species === 493) { var t = ARCEUS_TYPE[m.form]; return t >= 0 && m.form ? T().types[t] : ''; }
    var f = FORMS[lang][m.species];
    if (!f) return '';
    if (!m.form && m.species !== 412 && m.species !== 413 && m.species !== 422 && m.species !== 423) return '';
    return f[m.form] || '';
  }
  function locName(id) {
    if (!id) return '—';
    return HubSave.locName(D, lang, id) || ('#' + id);
  }
  function ballItem(b) { return b >= 1 && b <= 16 ? b : (b >= 17 && b <= 24 ? 492 + (b - 17) : b === 25 ? 576 : 4); }
  function itemImg(id, cls) {
    var s = D.itemSprites[id];
    return s ? '<img class="' + (cls || '') + '" src="' + SPR + '/items/' + s + '.png" alt="" loading="lazy">' : '';
  }

  function formKey(sp, form) {
    if (!form) {
      if (sp === 412) return '412-plant';
      if (sp === 422 || sp === 423) return sp + '-west';
      return String(sp);
    }
    switch (sp) {
      case 172: return '172-spiky-eared';
      case 201: return '201-' + (form < 26 ? String.fromCharCode(97 + form) : (form === 26 ? 'exclamation' : 'question'));
      case 386: return String(10000 + form);
      case 412: return '412-' + (['plant', 'sandy', 'trash'][form] || 'plant');
      case 413: return form === 1 ? '10004' : form === 2 ? '10005' : '413';
      case 422: case 423: return sp + '-east';
      case 479: return String(10007 + form);
      case 487: return '10007';
      case 492: return '10006';
      case 493: return '493-' + (ARCEUS[form] || 'normal');
    }
    return String(sp);
  }
  // Bilddatei einer Form: Omega Rubin / Alpha Saphir aus den Spieldaten (PokeAPI-Ordner), Platin wie oben
  function spriteKey(sp, form) {
    if (D.formSprites) return (form && D.formSprites[sp + '-' + form]) || String(sp);
    return formKey(sp, form);
  }
  function spriteTag(m, cls) {
    var fb = SPR + '/pokemon/' + m.species + '.png';
    if (m.isEgg) return '<img class="' + cls + '" src="' + SPR + '/pokemon/egg.png" alt="">';
    var sub = (m.shiny ? 'shiny/' : '') + (m.gender === 1 && !m.form && FEMALE.has(m.species) ? 'female/' : ''), key = spriteKey(m.species, m.form);
    // OR/AS: 3D-Bild aus Pokémon HOME, fehlt es, das ORAS-Sprite, dann das Standard-Bild
    var fb2 = G.spriteFallback ? ' data-fb2="' + fb + '"' : '';
    if (G.spriteFallback) fb = G.spriteFallback + sub + key + '.png';
    return '<img class="' + cls + (m.shiny ? ' is-shiny' : '') + (G.sprite3d ? ' is-3d' : '') + '" src="' + G.spriteDir + sub + key + '.png" data-fb="' + fb + '"' + fb2 + ' alt="" loading="lazy">';
  }
  function iconTag(m, cls) {
    if (m.isEgg) return '<img class="' + (cls || '') + '" src="' + ICON_SPR + 'egg.png" alt="" loading="lazy">';
    return '<img class="' + (cls || '') + '" src="' + ICON_SPR + spriteKey(m.species, m.form) + '.png" data-fb="' + ICON_SPR + m.species + '.png" alt="" loading="lazy">';
  }
  function iconSpecies(sp) {
    return '<img src="' + ICON_SPR + sp + '.png" alt="" loading="lazy">';
  }
  function typeBadge(t) {
    return '<span class="type" style="--c:' + TYPE_HEX[t] + '">' + esc(T().types[t]) + '</span>';
  }
  function genderTag(m) {
    if (m.isEgg || m.gender === 2) return '';
    return m.gender === 1 ? '<span class="g-f">♀\uFE0E</span>' : '<span class="g-m">♂\uFE0E</span>';
  }
  function statusInfo(m) {
    var s = m.status, k = null;
    if (m.where.area === 'party' && m.hp === 0 && !m.isEgg) k = 'ko';
    else if (s & 7) k = 'slp';
    else if (s & 0x80) k = 'tox';
    else if (s & 8) k = 'psn';
    else if (s & 0x10) k = 'brn';
    else if (s & 0x20) k = 'frz';
    else if (s & 0x40) k = 'par';
    if (!k) return '';
    var col = { ko: '#e0475b', slp: '#8a8aa0', tox: '#8e3fa0', psn: '#a040a0', brn: '#e8742e', frz: '#5fb8c8', par: '#d4a91a' }[k];
    return '<span class="status" style="--sc:' + col + '">' + L().status[k] + '</span>';
  }
  function cardRgb(m) { return m.types && m.types.length ? TYPE_RGB[m.types[0]] : '87,210,255'; }

  // Bilder, die es nicht gibt: auf Standard-Sprite ausweichen
  document.addEventListener('error', function (e) {
    var t = e.target;
    if (!t || t.tagName !== 'IMG') return;
    if (t.dataset.fb && t.src !== t.dataset.fb && t.src !== t.dataset.fb2) { t.src = t.dataset.fb; return; }
    if (t.dataset.fb2 && t.src !== t.dataset.fb2) { t.src = t.dataset.fb2; return; }
    t.style.visibility = 'hidden';
  }, true);

  /* ── Spielstände laden ─────────────────────────────────────────── */
  function cur() { return state.saves[state.active]; }

  function showError(msg) {
    var el = $('error');
    if (!msg) { el.hidden = true; el.textContent = ''; return; }
    el.hidden = false;
    el.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3.5 22 20.5H2z"/><path d="M12 10v4.5M12 17.5v.01"/></svg><span>' + esc(msg) + '</span>';
  }

  function errorText(r) {
    var l = L();
    if (r.error === 'size') return l.errSize(Math.round((r.size || 0) / 1024));
    if (r.error === 'game') return l.errGame(r.game);
    return l.errUnknown;
  }

  function graveKey(data) { return 'saveviewer-grave-' + data.trainer.tid + '-' + data.trainer.sid; }
  function autoGrave(data) {
    var rx = /friedhof|grab|tot|rip|grave|dead|☠|✝|†/i;
    for (var i = 0; i < data.boxes.length; i++) if (rx.test(data.boxes[i].name)) return i;
    return -1;
  }
  function loadGrave(data) {
    try {
      var v = localStorage.getItem(graveKey(data));
      if (v !== null) return parseInt(v, 10);
    } catch (e) {}
    return autoGrave(data);
  }

  function makeSave(rec) {
    var data = HubSave.parse(new Uint8Array(rec.bytes));
    if (!data.ok) return { error: data };
    return {
      slot: rec.slot, fileName: rec.fileName, loadedAt: rec.loadedAt, bytes: rec.bytes, data: data, game: HubSave.get(data.kind),
      box: Math.min(Math.max(data.currentBox, 0), data.boxes.length - 1), grave: loadGrave(data)
    };
  }

  function freeSlot() {
    for (var s = 1; s <= MAX_SAVES; s++) if (!state.saves.some(function (x) { return x.slot === s; })) return s;
    return null;
  }

  function handleFile(file, slot) {
    if (!file) return;
    showError(null);
    file.arrayBuffer().then(function (buf) {
      var target = slot || freeSlot() || (cur() && cur().slot) || 1;
      var rec = { slot: target, fileName: file.name, loadedAt: Date.now(), bytes: buf };
      var sv = makeSave(rec);
      if (sv.error) { showError(errorText(sv.error)); return; }
      var before = state.saves.length;
      state.saves = state.saves.filter(function (x) { return x.slot !== target; });
      state.saves.push(sv);
      state.saves.sort(function (a, b) { return a.slot - b.slot; });
      state.active = state.saves.indexOf(sv);
      if (before === 1 && state.saves.length === 2) state.tab = 'link';
      Store.put(rec).then(function (ok) { if (!ok) showError(L().errStore); });
      render();
    }).catch(function () { showError(L().errRead); });
  }

  function pickFile(slot) {
    state.pendingSlot = slot || null;
    var input = $('file-input');
    input.value = '';
    input.click();
  }

  function removeSave(idx) {
    var sv = state.saves[idx];
    if (!sv) return;
    state.saves.splice(idx, 1);
    Store.del(sv.slot).then(function (ok) { if (!ok) showError(L().errStore); });
    state.active = Math.max(0, Math.min(state.active, state.saves.length - 1));
    render();
  }

  /* ── Rendering ─────────────────────────────────────────────────── */
  function render() {
    useGame(cur());
    applyLang();
    var has = state.saves.length > 0;
    $('drop-section').hidden = has;
    $('loaded').hidden = !has;
    if (!has) { closeModal(); updateScene(); return; }
    renderSaveBar();
    renderNotices();
    renderTrainer();
    renderTabs();
    renderPanel();
  }

  // Im PC hinter der Karte (pc.js): die gerade gezeigte Box mit Tapete und Icons, dazu das Team
  function updateScene() {
    if (!window.PcScene) return;
    var sv = cur(), l = L();
    if (!sv) { window.PcScene.update({ empty: true, boxes: [], team: [] }); return; }
    var mon = function (m) {
      return m ? { ref: ref(state.active, m.where), icon: iconTag(m), name: monName(m), lv: m.isEgg ? '' : l.lv + ' ' + m.level, shiny: !!m.shiny } : null;
    };
    window.PcScene.update({
      empty: false,
      trainer: sv.data.trainer.name || '',
      box: sv.box,
      grave: sv.grave,
      boxes: sv.data.boxes.map(function (b, i) { return { name: boxLabel(sv.data, i), wallpaper: b.wallpaper, slots: b.slots.map(mon) }; }),
      team: sv.data.party.map(mon)
    });
  }

  function renderSaveBar() {
    var l = L();
    var html = state.saves.map(function (sv, i) {
      var d = new Date(sv.loadedAt);
      var title = sv.fileName + ' · ' + l.loadedAt + ' ' + d.toLocaleString(lang === 'de' ? 'de-DE' : 'en-US');
      return '<span class="save-chip' + (i === state.active ? ' is-active' : '') + '">' +
        '<button type="button" data-act="activate" data-i="' + i + '" title="' + esc(title) + '" style="all:unset;cursor:pointer">' +
        esc(sv.data.trainer.name || sv.fileName) + ' <span class="muted" style="font-weight:600">· ' + esc(sv.fileName) + '</span></button>' +
        '<button type="button" class="x" data-act="remove" data-i="' + i + '" aria-label="' + l.remove + '" title="' + l.remove + '">×</button></span>';
    }).join('');
    if (state.saves.length < MAX_SAVES) {
      html += '<button type="button" class="ghost-btn" data-act="add" title="' + esc(l.addSaveTitle) + '">' + l.addSave + '</button>';
    }
    $('save-bar').innerHTML = html;
  }

  function renderNotices() {
    var sv = cur(), l = L(), out = [];
    var c = sv.data.checksums;
    if (c.fallback) out.push(l.warnFallback);
    else if (!c.general || !c.storage) out.push(l.warnChecksum);
    if (sv.data.badSlots.length) out.push(l.warnBad(sv.data.badSlots.length));
    $('notices').innerHTML = out.map(function (t) { return '<div class="notice">' + esc(t) + '</div>'; }).join('');
  }

  function gameDate(sec) {
    if (!sec || sec > 0x7FFFFFFF) return '';
    var d = new Date(Date.UTC(2000, 0, 1) + sec * 1000);
    return d.toLocaleDateString(lang === 'de' ? 'de-DE' : 'en-US', { timeZone: 'UTC', year: 'numeric', month: 'short', day: 'numeric' });
  }

  function renderTrainer() {
    var t = cur().data.trainer, dex = cur().data.dex, l = L();
    var pt = t.playTime;
    var meta = [
      '<span>' + l.id + ' <b>' + pad(t.tid, 5) + '</b></span>',
      '<span>' + l.playTime + ' <b>' + pt.h + ':' + pad(pt.m, 2) + '</b></span>',
      '<span>' + l.money + ' <b>₽' + num(t.money) + '</b></span>'
    ];
    if (t.rival) meta.push('<span>' + l.rival + ' <b>' + esc(t.rival) + '</b></span>');
    if (t.coins) meta.push('<span>' + l.coins + ' <b>' + num(t.coins) + '</b></span>');
    var started = gameDate(t.started);
    if (started) meta.push('<span>' + l.started + ' <b>' + started + '</b></span>');
    if (t.gameClear) meta.push('<span class="pill" style="color:var(--color-accent);border-color:rgba(var(--t-acc),0.35)">' + l.champion + '</span>');

    var badges = G.badges.map(function (b, i) {
      var on = t.badges[b.bit];
      return '<span class="badge' + (on ? ' on' : '') + (i === 8 ? ' is-next-region' : '') + '" style="--bc:' + b.color + '" title="' + esc(l.badgeOf(locName(b.city))) + '"><span>' + (i % 8 + 1) + '</span></span>';
    }).join('');

    var sPct = Math.round(dex.regionalCaught / dex.regionalTotal * 100);
    var dexHtml = '<div class="dex-box">' +
      '<div class="dex-row"><span>' + l.regionDex(G.region[lang]) + '</span><span><b>' + dex.regionalCaught + '</b> / ' + dex.regionalTotal + ' ' + l.caught + '</span></div>' +
      '<div class="bar"><span style="width:' + sPct + '%"></span></div>' +
      '<div class="dex-row"><span>' + dex.regionalSeen + ' ' + l.seen + '</span>' +
      (t.nationalDex ? '<span>' + l.nationalDex + ' <b>' + dex.caught.length + '</b> / ' + (D.speciesCount || 493) + '</span>' : '<span></span>') + '</div></div>';

    $('trainer').innerHTML =
      '<div class="avatar' + (t.gender === 1 ? ' is-f' : '') + '">' + esc((t.name || '?').charAt(0)) + '</div>' +
      '<div style="min-width:0"><div class="trainer-name">' + esc(t.name || '—') + ' ' +
      (t.gender === 1 ? '<span class="g-f">♀\uFE0E</span>' : '<span class="g-m">♂\uFE0E</span>') + '</div>' +
      '<div class="trainer-meta">' + meta.join('') + '</div><div class="badges">' + badges + '</div></div>' + dexHtml;
  }

  function boxCount(data) {
    return data.boxes.reduce(function (n, b) { return n + b.slots.filter(Boolean).length; }, 0);
  }

  function renderTabs() {
    computeLinks();
    var data = cur().data;
    var two = state.saves.length === 2 && sameGame();
    if (!two && state.tab === 'link') state.tab = 'team';
    var counts = {
      team: data.party.length,
      boxes: boxCount(data),
      encounters: encounterGroups(cur()).groups.length,
      dex: (state.dexMode === 'regional' ? data.dex.regionalCaught : data.dex.caught.length),
      link: state.link && state.link.ok ? state.link.result.pairs.length : '–'
    };
    $('tabs').style.setProperty('--n', two ? 5 : 4);
    Array.prototype.forEach.call(document.querySelectorAll('.tab'), function (b) {
      var k = b.dataset.tab;
      b.hidden = k === 'link' && !two;
      b.classList.toggle('is-active', k === state.tab);
      var warn = k === 'link' && state.link && state.link.ok && state.link.result.warnings.length;
      b.innerHTML = esc(L()['tab.' + k]) + '<span class="count">' + counts[k] + (warn ? ' <span class="tab-warn">!</span>' : '') + '</span>';
    });
  }

  function renderPanel() {
    var p = $('panel');
    if (state.tab === 'team') p.innerHTML = teamHtml();
    else if (state.tab === 'boxes') p.innerHTML = boxesHtml();
    else if (state.tab === 'encounters') p.innerHTML = encountersHtml();
    else if (state.tab === 'link') p.innerHTML = linkHtml();
    else p.innerHTML = dexHtml();
    updateScene();
  }

  /* Team */
  function ref(saveIdx, w) {
    return [saveIdx, w.area, w.box == null ? '' : w.box, w.slot].join(':');
  }
  function hpColor(p) { return p > 0.5 ? '#62dc96' : p > 0.2 ? '#ffd23f' : '#ff5f5f'; }

  function monCard(m, saveIdx) {
    var l = L();
    var name = monName(m);
    var sub = m.isEgg ? '' : (m.isNicknamed ? esc(speciesName(m.species)) + ' · ' : '');
    var fn = formName(m);
    if (fn && !m.isEgg) sub += esc(fn) + ' · ';
    var hpPct = m.stats[0] ? Math.max(0, Math.min(1, m.hp / m.stats[0])) : 0;
    var moves = m.isEgg ? '' : '<div class="moves">' + m.moves.map(function (mv, i) {
      var info = D.moveInfo[mv] || [0, 0];
      var maxPP = info[1] + Math.floor(info[1] * m.ppUps[i] / 5);
      return '<span class="move" style="--rgb:' + TYPE_RGB[info[0]] + '"><span class="mn">' + esc(T().moves[mv]) + '</span><span class="pp">' + m.pp[i] + '/' + maxPP + '</span></span>';
    }).join('') + '</div>';
    var facts = m.isEgg ? '<div class="mon-facts"><span>' + l.eggCycles + ' <b>' + m.friendship + '</b></span></div>' :
      '<div class="mon-facts">' +
      (m.item ? '<span>' + itemImg(m.item) + '<b>' + esc(T().items[m.item]) + '</b></span>' : '') +
      '<span>' + l.nature + ' <b>' + esc(T().natures[m.nature]) + '</b></span>' +
      '<span>' + l.ability + ' <b>' + esc(T().abilities[m.ability]) + '</b></span></div>';
    var hp = m.isEgg ? '' : '<div class="hp"><span>' + (lang === 'de' ? 'KP' : 'HP') + '</span><div class="bar" style="--hpc:' + hpColor(hpPct) + '"><span style="width:' + (hpPct * 100).toFixed(1) + '%"></span></div><span>' + m.hp + '/' + m.stats[0] + '</span></div>';
    return '<button type="button" class="mon-card' + (m.where.area === 'party' && m.hp === 0 && !m.isEgg ? ' is-fainted' : '') + '" data-mon="' + ref(saveIdx, m.where) + '" style="--tc:' + cardRgb(m) + '">' +
      '<div class="sprite-wrap">' + spriteTag(m, 'sprite') + '</div>' +
      '<div class="mon-head"><div class="mon-name"><span class="nm">' + esc(name) + '</span>' + genderTag(m) +
      (m.shiny ? '<span class="shiny-star" title="Shiny">✦</span>' : '') + statusInfo(m) + '</div>' +
      '<div class="mon-sub">' + sub + (m.isEgg ? '' : '<span class="lv">' + l.lv + ' ' + m.level + '</span>') + '</div>' +
      (m.isEgg ? '' : '<div class="types">' + m.types.map(typeBadge).join('') + '</div>') + '</div>' +
      '<div style="grid-column:2">' + hp + '</div>' + facts + partnerLine(m, saveIdx) + moves + '</button>';
  }

  function teamHtml() {
    var sv = cur(), l = L(), idx = state.active;
    var html = sv.data.party.length
      ? '<div class="team-grid">' + sv.data.party.map(function (m) { return monCard(m, idx); }).join('') + '</div>'
      : '<div class="empty-team">' + l.emptyTeam + '</div>';
    if (sv.data.daycare.length) {
      html += '<div class="subhead"><h3>' + l.daycare + '</h3></div><div class="daycare">' +
        sv.data.daycare.map(function (m) {
          return '<button type="button" class="mini" data-mon="' + ref(idx, m.where) + '">' + spriteTag(m, '') +
            '<span>' + esc(monName(m)) + ' ' + genderTag(m) + '<small>' + l.lv + ' ' + m.level +
            (m.levelNow > m.level ? ' → ' + m.levelNow : '') + ' · ' + esc(l.daycareGain(num(m.daycareExp))) + '</small></span></button>';
        }).join('') + '</div>';
    }
    return html;
  }

  /* Boxen */
  function boxLabel(data, i) { return data.boxes[i].name || (L().box + ' ' + (i + 1)); }

  function graveSelect(sv, saveIdx) {
    var l = L();
    var opts = '<option value="-1">' + l.none + '</option>' + sv.data.boxes.map(function (b, i) {
      return '<option value="' + i + '"' + (sv.grave === i ? ' selected' : '') + '>' + esc(boxLabel(sv.data, i)) + '</option>';
    }).join('');
    return '<label class="grave-select">† ' + l.graveyard + ' <select data-act="grave" data-i="' + saveIdx + '">' + opts + '</select></label>';
  }

  function boxesHtml() {
    var sv = cur(), data = sv.data, l = L(), idx = state.active;
    var list = data.boxes.map(function (b, i) {
      var n = b.slots.filter(Boolean).length;
      return '<button type="button" class="box-btn' + (i === sv.box ? ' is-active' : '') + (n ? '' : ' is-empty') + '" data-act="box" data-i="' + i + '">' +
        '<span>' + (sv.grave === i ? '† ' : '') + esc(boxLabel(data, i)) + '</span><span class="n">' + n + '</span></button>';
    }).join('');

    var box = data.boxes[sv.box];
    var slots = box.slots.map(function (m) {
      if (!m) return '<button type="button" class="slot" disabled></button>';
      return '<button type="button" class="slot" data-mon="' + ref(idx, m.where) + '" title="' + esc(monName(m) + (m.isEgg ? '' : ' · ' + l.lv + ' ' + m.level)) + '">' +
        iconTag(m) + (m.isEgg ? '' : '<span class="lvl">' + m.level + '</span>') + (m.shiny ? '<span class="star">✦</span>' : '') +
        (m.item ? '<span class="itm"></span>' : '') + '</button>';
    }).join('');
    var count = box.slots.filter(Boolean).length;

    var search = '<input type="search" id="box-search" placeholder="' + esc(l.search) + '" value="' + esc(state.search) + '" style="max-width:280px;color:var(--color-text);background:rgba(var(--t-ink),0.07);border:1px solid rgba(var(--t-ink),0.14);border-radius:12px;padding:8px 12px;outline:none;width:100%">';
    var results = '';
    if (state.search.trim()) {
      var q = state.search.trim().toLowerCase();
      var hits = [];
      data.boxes.forEach(function (b, bi) {
        b.slots.forEach(function (m) {
          if (!m) return;
          var hay = (monName(m) + ' ' + speciesName(m.species) + ' ' + D.text.en.species[m.species] + ' ' + D.text.de.species[m.species]).toLowerCase();
          if (hay.indexOf(q) >= 0) hits.push({ m: m, b: bi });
        });
      });
      results = '<div class="enc-mons" style="margin:0 0 14px">' + (hits.length ? hits.map(function (h) {
        return '<button type="button" class="enc-mon" data-mon="' + ref(idx, h.m.where) + '">' + iconTag(h.m) + esc(monName(h.m)) +
          ' <small>' + esc(boxLabel(data, h.b)) + '</small></button>';
      }).join('') : '<span class="muted">' + l.noResults + '</span>') + '</div>';
    }

    return '<div class="box-layout"><div class="box-list">' + list + '</div><div>' +
      '<div class="box-title"><h3>' + (sv.grave === sv.box ? '† ' : '') + esc(boxLabel(data, sv.box)) + ' <span class="muted" style="font-size:0.85rem;font-weight:700">' + count + '/30</span></h3>' + search + '</div>' +
      results +
      '<div class="box-grid' + (sv.grave === sv.box ? ' is-grave' : '') + '">' + slots + '</div>' +
      (count ? '' : '<p class="muted" style="margin-top:10px;font-size:0.85rem">' + l.boxEmpty + '</p>') +
      '<div style="margin-top:14px">' + graveSelect(sv, idx) + '</div></div></div>';
  }

  /* Fangorte */
  function allMons(sv) {
    var out = [];
    sv.data.party.forEach(function (m) { out.push({ m: m, tag: 'team' }); });
    sv.data.boxes.forEach(function (b, bi) {
      b.slots.forEach(function (m) { if (m) out.push({ m: m, tag: bi === sv.grave ? 'dead' : 'box' }); });
    });
    sv.data.daycare.forEach(function (m) { out.push({ m: m, tag: 'daycare' }); });
    return out;
  }

  function groupKey(m) {
    if (m.isEgg) return 'egg';
    if (m.eggLocation) return 'L' + m.eggLocation;
    if (m.metLocation) return 'L' + m.metLocation;
    return 'none';
  }

  function encounterGroups(sv) {
    var map = {};
    allMons(sv).forEach(function (e) {
      var k = groupKey(e.m);
      (map[k] = map[k] || []).push(e);
    });
    var keys = Object.keys(map).sort(function (a, b) {
      var ra = a === 'egg' ? 1e6 : a === 'none' ? 1e6 + 1 : +a.slice(1);
      var rb = b === 'egg' ? 1e6 : b === 'none' ? 1e6 + 1 : +b.slice(1);
      return ra - rb;
    });
    return { map: map, groups: keys.filter(function (k) { return k !== 'egg' && k !== 'none'; }), keys: keys };
  }

  function groupLabel(k) {
    if (k === 'egg') return L().eggs;
    if (k === 'none') return L().noLocation;
    return locName(+k.slice(1));
  }

  function encMon(e, saveIdx, trainer) {
    var m = e.m, l = L();
    var tags = '';
    if (e.tag === 'team') tags += ' <span class="tag team">' + l.tagTeam + '</span>';
    if (e.tag === 'daycare') tags += ' <span class="tag">' + l.tagDaycare + '</span>';
    if (e.tag === 'dead') tags += ' <span class="tag dead">' + l.tagDead + '</span>';
    if (m.eggLocation && !m.isEgg) tags += ' <span class="tag">' + l.hatched + '</span>';
    if (m.tid !== trainer.tid || m.sid !== trainer.sid) tags += ' <span class="tag">' + l.traded + '</span>';
    return '<button type="button" class="enc-mon' + (e.tag === 'dead' ? ' is-dead' : '') + '" data-mon="' + ref(saveIdx, m.where) + '">' +
      iconTag(m) + esc(monName(m)) + (m.isEgg ? '' : ' <small>' + l.lv + ' ' + m.level + '</small>') + tags + '</button>';
  }

  function encountersHtml() {
    var l = L();
    // Verschiedene Spiele lassen sich nicht nach Ort vergleichen – dann nur der gezeigte Spielstand
    var saves = sameGame() ? state.saves : [cur()];
    var idxOf = function (i) { return saves.length === state.saves.length ? i : state.active; };
    var groups = saves.map(encounterGroups);
    var keys = [];
    groups.forEach(function (g) { g.keys.forEach(function (k) { if (keys.indexOf(k) < 0) keys.push(k); }); });
    keys.sort(function (a, b) {
      var r = function (k) { return k === 'egg' ? 1e6 : k === 'none' ? 1e6 + 1 : +k.slice(1); };
      return r(a) - r(b);
    });

    var summary = saves.map(function (sv, i) {
      var all = allMons(sv);
      var dead = all.filter(function (e) { return e.tag === 'dead'; }).length;
      return '<div class="card" style="padding:12px 16px;display:flex;gap:12px;align-items:center;flex-wrap:wrap;justify-content:space-between">' +
        '<div><b style="color:rgb(var(--t-white))">' + esc(sv.data.trainer.name) + '</b> <span class="muted">· ' + l.encSummary(groups[i].groups.length, all.length) +
        (dead ? ' · ' + l.encDead(dead) : '') + '</span></div>' + graveSelect(sv, idxOf(i)) + '</div>';
    }).join('');

    var multi = saves.length > 1;
    var head = '<thead><tr><th>' + l.location + '</th>' + saves.map(function (sv) {
      return '<th>' + (multi ? esc(sv.data.trainer.name) : '') + '</th>';
    }).join('') + '</tr></thead>';
    var rows = keys.map(function (k) {
      return '<tr><td>' + esc(groupLabel(k)) + '</td>' + saves.map(function (sv, i) {
        var list = groups[i].map[k];
        return '<td data-label="' + esc(multi ? sv.data.trainer.name : '') + '"' + (multi ? '' : ' data-single') + '>' +
          (list ? '<div class="enc-mons">' + list.map(function (e) { return encMon(e, idxOf(i), sv.data.trainer); }).join('') + '</div>' : '<span class="enc-none">—</span>') + '</td>';
      }).join('') + '</tr>';
    }).join('');

    return '<div style="display:grid;gap:8px;margin-bottom:14px">' + summary + '</div>' +
      '<table class="enc-table' + (multi ? ' is-multi' : '') + '">' + head + '<tbody>' + rows + '</tbody></table>';
  }

  /* Pokédex */
  function dexHtml() {
    var data = cur().data, l = L();
    var caught = new Set(data.dex.caught), seen = new Set(data.dex.seen);
    var list = state.dexMode === 'regional' ? (D.regionalDex || D.sinnohDex) : Array.from({ length: D.speciesCount || 493 }, function (_, i) { return i + 1; });
    var cells = list.map(function (sp, i) {
      var st = caught.has(sp) ? 'caught' : seen.has(sp) ? 'seen' : 'unseen';
      var no = state.dexMode === 'regional' ? i + 1 : sp;
      var title = st === 'unseen' ? '???' : speciesName(sp);
      return '<a class="dex-cell ' + st + '" href="../PokemonInfo/index.html#' + sp + '" title="' + esc('#' + pad(no, 3) + ' ' + title) + '">' + iconSpecies(sp) + '<span>' + pad(no, 3) + '</span></a>';
    }).join('');
    var c = state.dexMode === 'regional' ? data.dex.regionalCaught : data.dex.caught.length;
    var s = state.dexMode === 'regional' ? data.dex.regionalSeen : data.dex.seen.length;
    return '<div class="dex-tools"><div class="seg">' +
      ['regional', 'national'].map(function (k) {
        return '<button type="button" data-act="dexmode" data-k="' + k + '" class="' + (state.dexMode === k ? 'is-active' : '') + '">' + (k === 'regional' ? G.region[lang] : l.dexMode[k]) + '</button>';
      }).join('') + '</div>' +
      '<div class="legend"><span><i style="background:#62dc96"></i>' + c + ' ' + l.legendCaught + '</span><span><i style="background:#8a8aa0"></i>' + (s - c) + ' ' + l.legendSeen + '</span><span><i style="background:rgba(var(--t-ink),0.12)"></i>' + (list.length - s) + ' ' + l.legendUnseen + '</span></div></div>' +
      '<div class="dex-grid">' + cells + '</div>';
  }


  /* ── Soul Link ─────────────────────────────────────────────────── */
  var CHAIN = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7"/><path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7"/></svg>';
  var BROKEN = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18.8 13.4l1.7-1.7a5 5 0 0 0-7-7l-1.7 1.7"/><path d="M5.2 10.6l-1.7 1.7a5 5 0 0 0 7 7l1.7-1.7"/><path d="M8 2v3M2 8h3M16 22v-3M22 16h-3"/></svg>';

  function trainerKey(sv) { return sv.data.trainer.tid + '-' + sv.data.trainer.sid; }
  function runId() { return [trainerKey(state.saves[0]), trainerKey(state.saves[1])].sort().join('_'); }
  // Verknüpfungen (Pins) und Festlegungen für Duo (Fixes), je Run auf diesem Gerät
  function pinsKey() { return 'saveviewer-links-' + runId(); }
  function fixesKey() { return 'saveviewer-fixes-' + runId(); }
  function readObj(key) {
    try { return JSON.parse(localStorage.getItem(key) || '{}') || {}; } catch (e) { return {}; }
  }
  function writeObj(key, o) {
    try {
      if (Object.keys(o).length) localStorage.setItem(key, JSON.stringify(o));
      else localStorage.removeItem(key);
    } catch (e) { if (window.PokeHubStorageWarning) window.PokeHubStorageWarning(true); }
  }
  function getPins() { return readObj(pinsKey()); }
  function getFixes() { return readObj(fixesKey()); }
  function setPins(p) { writeObj(pinsKey(), p); renderTabs(); renderPanel(); }
  function setFixes(f) { writeObj(fixesKey(), f); renderTabs(); renderPanel(); }

  function linkEntries(sv) {
    var t = sv.data.trainer, out = [], order = 0;
    function add(m, status) {
      out.push({ m: m, key: SoulLink.monKey(m), own: m.tid === t.tid && m.sid === t.sid, status: status, order: order++ });
    }
    sv.data.party.forEach(function (m) { add(m, m.hp === 0 && !m.isEgg ? 'fainted' : 'team'); });
    sv.data.boxes.forEach(function (b, bi) { b.slots.forEach(function (m) { if (m) add(m, bi === sv.grave ? 'dead' : 'box'); }); });
    sv.data.daycare.forEach(function (m) { add(m, 'daycare'); });
    return out;
  }

  function computeLinks() {
    if (state.saves.length !== 2 || !sameGame()) { state.link = null; return; }
    if (trainerKey(state.saves[0]) === trainerKey(state.saves[1])) { state.link = { ok: false }; return; }
    var A = linkEntries(state.saves[0]), B = linkEntries(state.saves[1]);
    var fixes = getFixes();
    var r = SoulLink.compute(A, B, getPins(), fixes);
    // Im Spiel umgeräumt → die Festlegung ist überholt
    if (r.staleFixes.length) writeObj(fixesKey(), SoulLink.dropFixes(fixes, r.staleFixes));
    var by = [{}, {}];
    r.pairs.forEach(function (p) {
      by[0][p.a.key] = { pair: p, self: p.a, partner: p.b, other: 1 };
      by[1][p.b.key] = { pair: p, self: p.b, partner: p.a, other: 0 };
    });
    r.unpairedA.forEach(function (u) { by[0][u.e.key] = { unpaired: u, self: u.e }; });
    r.unpairedB.forEach(function (u) { by[1][u.e.key] = { unpaired: u, self: u.e }; });
    r.ignoredA.forEach(function (e) { by[0][e.key] = { ignored: true, self: e }; });
    r.ignoredB.forEach(function (e) { by[1][e.key] = { ignored: true, self: e }; });
    state.link = { ok: true, result: r, by: by, A: A, B: B };
  }

  function linkInfo(saveIdx, m) {
    if (!state.link || !state.link.ok) return null;
    return state.link.by[saveIdx][SoulLink.monKey(m)] || null;
  }

  function pairState(p) {
    var da = SoulLink.isDead(p.a), db = SoulLink.isDead(p.b);
    if (da && db) return 'dead';
    if (da !== db) return 'death';
    if ((p.a.status === 'team') !== (p.b.status === 'team')) return 'team';
    return 'ok';
  }
  function srcKey(p) { return p.source === 'manual' ? 'manual' : (p.sure ? 'auto' : 'check'); }
  function srcBadge(p) {
    var k = srcKey(p), l = L().link;
    return '<span class="src src--' + k + '" title="' + esc(l.srcTitle[k]) + '">' + l.src[k] + '</span>';
  }
  function trName(i) { return state.saves[i].data.trainer.name || ('#' + (i + 1)); }

  // Status zum Anzeigen; ist er nur für Duo festgelegt, steht auch da, wo das Pokémon im Spiel ist
  function stLabel(e) {
    var st = L().link.st;
    return e.gameStatus ? st[e.gameStatus] + ' → ' + st[e.status] : st[e.status];
  }

  function lchip(e, saveIdx, extraCls) {
    var m = e.m, l = L();
    var cls = 'lchip st-' + e.status + (extraCls ? ' ' + extraCls : '') + (e.gameStatus ? ' is-fixed' : '');
    var title = e.gameStatus ? ' title="' + esc(l.link.fixedTitle(l.link.st[e.gameStatus])) + '"' : '';
    return '<button type="button" class="' + cls + '"' + title + ' data-mon="' + ref(saveIdx, m.where) + '">' + iconTag(m) +
      '<span class="lc-txt"><span class="lc-name">' + esc(monName(m)) + '</span>' +
      '<span class="lc-sub">' + (m.isEgg ? '' : '<span class="lc-lv">' + l.lv + ' ' + m.level + ' · </span>') + '<span class="lc-st">' + esc(stLabel(e)) + '</span></span></span></button>';
  }

  function unfixBtn(p) {
    var l = L().link;
    return '<button type="button" class="mini-btn" data-act="lunfix" data-a="' + p.a.key + '" data-b="' + p.b.key + '" title="' + esc(l.unfixTitle) + '">' + l.unfix + '</button>';
  }

  // Regelverstoß direkt hier lösen: festlegen, wie Duo das Paar zählt (im Spiel später genauso umlegen)
  function fixHtml(p, st, plan) {
    var l = L().link, full = plan.team.length >= DUO_TEAM;
    var opts = st === 'death' ? ['dead'] : ['team', 'box'];
    return '<div class="lk-fix"><span>' + esc(l.fixLead) + '</span>' + opts.map(function (to) {
      var off = to === 'team' && full;
      return '<button type="button" class="mini-btn mini-btn--primary" data-act="lfix" data-a="' + p.a.key + '" data-b="' + p.b.key + '" data-to="' + to + '"' +
        ' title="' + esc(off ? l.teamFull : l.fixTitle[to]) + '"' + (off ? ' disabled' : '') + '>' + esc(l.fix[to]) + '</button>';
    }).join('') + '</div>';
  }

  function partnerLine(m, saveIdx) {
    var info = linkInfo(saveIdx, m);
    if (!info || !info.pair) return '';
    var st = pairState(info.pair);
    return '<div class="mon-link is-' + st + '">' + CHAIN + iconTag(info.partner.m) + '<b>' + esc(monName(info.partner.m)) + '</b><span class="muted">· ' + esc(trName(info.other)) + ' · ' + esc(stLabel(info.partner)) + '</span></div>';
  }

  function partnerSection(m, saveIdx) {
    if (!state.link || !state.link.ok || saveIdx == null) return '';
    var info = linkInfo(saveIdx, m), l = L().link;
    if (!info) return '';
    var key = SoulLink.monKey(m), body;
    if (info.pair) {
      body = '<div class="sl-row"><span class="pair-link is-' + pairState(info.pair) + '">' + CHAIN + '</span>' + lchip(info.partner, info.other) +
        '<span class="muted" style="font-size:0.8rem">' + esc(trName(info.other)) + '</span>' + srcBadge(info.pair) +
        '<span class="sl-btns">' + (info.pair.fixed ? unfixBtn(info.pair) : '') +
        '<button type="button" class="mini-btn" data-act="lpick" data-side="' + saveIdx + '" data-k="' + key + '">' + l.change + '</button>' +
        '<button type="button" class="mini-btn" data-act="lunlink" data-a="' + info.pair.a.key + '" data-b="' + info.pair.b.key + '">' + l.unlink + '</button></span></div>';
    } else if (info.ignored) {
      body = '<div class="sl-row"><span class="muted">' + l.isIgnored + '</span><span class="sl-btns"><button type="button" class="mini-btn" data-act="lrestore" data-k="' + key + '">' + l.restore + '</button></span></div>';
    } else {
      body = '<div class="sl-row"><span class="pair-link is-none">' + BROKEN + '</span><span class="muted">' + l.noPartner + ' · ' + esc(reasonText(info.unpaired, saveIdx)) + '</span>' +
        '<span class="sl-btns"><button type="button" class="mini-btn mini-btn--primary" data-act="lpick" data-side="' + saveIdx + '" data-k="' + key + '">' + l.link + '</button></span></div>';
    }
    return '<div class="d-section sl-section"><h4>' + l.partner + '</h4>' + body + '</div>';
  }

  function reasonText(u, side) {
    var r = L().link.reasons[u.reason];
    return typeof r === 'function' ? r(trName(1 - side)) : r;
  }

  /* ── Übersicht ─────────────────────────────────────────────────── */
  // Aufgebaut wie Duo: Spieler 1 links, Spieler 2 rechts; Abschnitte Zu klären → Team → Box → Friedhof →
  // Ohne Partner. Jedes Pokémon steht genau einmal da. Die Übernahme nach Duo blockieren nur Regelverstöße
  // (sie betreffen Team und Friedhof) – Partnerlose außerhalb des Teams bleiben in Duo einfach draußen.
  function linkHtml() {
    var l = L().link, ll = state.link;
    if (!ll) return '';
    if (!ll.ok) return '<div class="notice">' + esc(l.sameTrainer) + '</div>';
    var plan = duoPlan(), rows = plan.rows, o = plan.order;
    var head = '<div class="lk-head"><span></span><span>' + esc(trName(o[0])) + '</span><span></span><span>' + esc(trName(o[1])) + '</span><span></span></div>';
    var lists = ['todo', 'team', 'box', 'grave', 'solo'].map(function (k) { return sectionHtml(k, rows[k], plan); }).join('');
    return statusCard(plan) + (lists ? head + lists : '') + ignoredHtml();
  }

  function statusCard(plan) {
    var l = L().link, d = l.duo, o = plan.order, rows = plan.rows;
    var pills = '<div class="sl-stats">' +
      '<span class="pill pill--ok">' + d.team(rows.team.length) + '</span>' +
      (rows.box.length ? '<span class="pill">' + d.box(rows.box.length) + '</span>' : '') +
      (rows.grave.length ? '<span class="pill">' + d.grave(rows.grave.length) + '</span>' : '') +
      (rows.solo.length ? '<span class="pill">' + d.solo(rows.solo.length) + '</span>' : '') + '</div>';
    var notes = [];
    if (plan.fixed) notes.push(d.fixNote(plan.fixed));
    if (plan.solo) notes.push(d.soloNote(plan.solo));
    if (plan.check) notes.push(d.checkNote(plan.check));
    if (plan.eggs) notes.push(d.eggs(plan.eggs));
    var status = plan.ok
      ? '<p class="lk-status-msg is-ok">✓ ' + esc(d.ready) + '</p>'
      : '<p class="lk-status-msg is-bad">' + plan.problems.map(esc).join(' ') + '</p>';
    return '<div class="card lk-status' + (plan.ok ? ' is-ready' : '') + '">' +
      '<div class="lk-top">' +
        '<div class="lk-players"><span><small>' + d.p1 + '</small><b>' + esc(trName(o[0])) + '</b></span>' +
          '<span class="pair-link is-ok">' + CHAIN + '</span>' +
          '<span><small>' + d.p2 + '</small><b>' + esc(trName(o[1])) + '</b></span></div>' +
        '<button type="button" class="mini-btn" data-act="duo-swap" title="' + esc(d.swapTitle) + '">' + d.swap + '</button>' +
      '</div>' + pills + status +
      (notes.length ? '<p class="lk-notes">' + notes.map(esc).join(' ') + '</p>' : '') +
      '<div class="lk-go"><button type="button" class="duo-go" data-act="duo-go"' + (plan.ok ? '' : ' disabled') + '>' + esc(d.go) + '</button>' +
        '<span class="duo-note">' + esc(d.note) + '</span></div>' +
      '<div class="sl-tools">' + [0, 1].map(function (i) {
        return '<div class="sl-grave"><b>' + esc(trName(o[i])) + '</b>' + graveSelect(state.saves[o[i]], o[i]) + '</div>';
      }).join('') +
      (Object.keys(getPins()).length || Object.keys(getFixes()).length ? '<button type="button" class="mini-btn" data-act="lreset">' + l.reset + '</button>' : '') + '</div>' +
      '<details class="lk-how"><summary>' + esc(l.howTitle) + '</summary><p>' + esc(l.how) + '</p></details>' +
    '</div>';
  }

  function sectionHtml(key, rows, plan) {
    if (!rows.length) return '';
    var l = L().link, s = l.sec[key];
    var list = function (rs) { return '<div class="lk-list">' + rs.map(function (row) { return rowHtml(row, plan); }).join('') + '</div>'; };
    var body = list(rows);
    // Zu klären: nach Art des Problems gruppiert, der Hinweis steht einmal pro Gruppe
    if (key === 'todo') {
      body = ['death', 'team', 'solo'].map(function (why) {
        var rs = rows.filter(function (row) { return row.why === why; });
        if (!rs.length) return '';
        var g = l.todo[why];
        // Umräumen geht auch im Save-Editor (Team ↔ Box, Friedhof-Box) – den Spielstand wählt man dort selbst aus,
        // nur so kann er die Datei auch ersetzen
        var editor = why === 'solo' ? '' : '<a class="lk-editor" href="../SaveEditor/index.html">' + esc(l.toEditor) + '</a>';
        return '<div class="lk-group"><b>' + esc(g[0]) + ' <span class="lk-count">' + rs.length + '</span></b><span>' + esc(g[1]) + '</span>' + editor + '</div>' + list(rs);
      }).join('');
    }
    return '<div class="subhead lk-sub lk-sub--' + key + '"><h3>' + esc(s[0]) + ' <span class="lk-count">' + rows.length + '</span></h3>' +
      (s[1] ? '<span class="lk-subnote">' + esc(s[1]) + '</span>' : '') + '</div>' + body;
  }

  // Eine Zeile = ein Paar oder ein Pokémon ohne Partner. Wo der Partner fehlt, ist der leere Platz selbst
  // der Knopf zum Auswählen.
  function rowHtml(row, plan) {
    var l = L().link, o = plan.order, a, b, acts = '', badge = '', link, fix = '';
    if (row.pair) {
      var p = row.pair, k = srcKey(p), left = plan.side(p, 0), right = plan.side(p, 1);
      a = lchip(left, o[0]);
      b = lchip(right, o[1]);
      if (k === 'check') {
        badge = srcBadge(p);
        acts += '<button type="button" class="mini-btn mini-btn--primary" data-act="lconfirm" data-a="' + p.a.key + '" data-b="' + p.b.key + '">' + l.confirm + '</button>';
      }
      if (p.fixed) acts += unfixBtn(p);
      acts += '<button type="button" class="mini-btn" data-act="lpick" data-side="' + o[0] + '" data-k="' + left.key + '">' + l.change + '</button>';
      link = '<span class="pair-link is-' + row.st + '">' + CHAIN + '</span>';
      if (row.st === 'team' || row.st === 'death') fix = fixHtml(p, row.st, plan);
    } else {
      var u = row.solo, e = u.e, manual = u.reason === 'blocked' || u.reason === 'partnerGone';
      var mine = lchip(e, row.save);
      var empty = '<button type="button" class="lk-empty" data-act="lpick" data-side="' + row.save + '" data-k="' + e.key + '">' +
        '<span>+ ' + esc(l.pickPartner) + '</span><small>' + esc(reasonText(u, row.save)) + '</small></button>';
      a = row.save === o[0] ? mine : empty;
      b = row.save === o[0] ? empty : mine;
      if (manual) acts += '<button type="button" class="mini-btn" data-act="lrestore" data-k="' + e.key + '">' + l.auto + '</button>';
      acts += '<button type="button" class="mini-btn" data-act="lignore" data-k="' + e.key + '">' + l.ignore + '</button>';
      link = '<span class="pair-link is-none">' + BROKEN + '</span>';
    }
    return '<div class="lk-row is-' + row.st + '">' +
      '<div class="lk-loc"><b>' + esc(locName(row.loc)) + '</b>' + badge + '</div>' +
      '<div class="lk-a">' + a + '</div>' + link + '<div class="lk-b">' + b + '</div>' +
      '<div class="lk-act">' + acts + '</div>' + fix + '</div>';
  }

  function ignoredHtml() {
    var l = L().link, r = state.link.result, n = r.ignoredA.length + r.ignoredB.length;
    if (!n) return '';
    return '<details class="help lk-ignored"><summary>' + l.ignored(n) + '</summary><div class="help-body"><p>' + esc(l.ignoredHint) + '</p><div class="enc-mons">' +
      [[r.ignoredA, 0], [r.ignoredB, 1]].map(function (x) {
        return x[0].map(function (e) {
          return '<span class="ign">' + lchip(e, x[1]) + '<button type="button" class="mini-btn" data-act="lrestore" data-k="' + e.key + '">' + l.restore + '</button></span>';
        }).join('');
      }).join('') + '</div></div></details>';
  }

  /* ── Nach Duo übernehmen ───────────────────────────────────────── */
  // Duo speichert Pokémon unter ihrem PokeAPI-Namen: meist der englische Artname in Kleinbuchstaben,
  // dazu ein paar Sonderfälle und Arten, deren Standardform bei PokeAPI einen Zusatz trägt
  // (Index = Form im Spielstand, Reihenfolge wie in Gen 4).
  var API_NAME_FIX = { 29: 'nidoran-f', 32: 'nidoran-m', 83: 'farfetchd', 122: 'mr-mime', 439: 'mime-jr' };
  var API_FORMS = {
    386: ['deoxys-normal', 'deoxys-attack', 'deoxys-defense', 'deoxys-speed'],
    413: ['wormadam-plant', 'wormadam-sandy', 'wormadam-trash'],
    479: ['rotom', 'rotom-heat', 'rotom-wash', 'rotom-frost', 'rotom-fan', 'rotom-mow'],
    487: ['giratina-altered', 'giratina-origin'],
    492: ['shaymin-land', 'shaymin-sky']
  };
  function apiName(m) {
    if (D.apiSpecies) {                                  // Omega Rubin / Alpha Saphir: Namen aus den Spieldaten
      var af = D.apiForms && D.apiForms[m.species];
      return (af && af[m.form]) || D.apiSpecies[m.species] || null;
    }
    var f = API_FORMS[m.species];
    if (f) return f[m.form] || f[0];
    var en = D.text.en.species[m.species];
    return API_NAME_FIX[m.species] || (en ? en.toLowerCase().replace(/[^a-z0-9-]/g, '') : null) || null;
  }

  var DUO_TEAM = 6, DUO_BOX = 30;
  var DUO_P1_KEY = 'saveviewer-duo-p1';   // Trainer (ID), der in Duo Spieler 1 ist
  var DUO_IMPORT_KEY = 'duo-import';      // Übergabe an Duo/main.js

  // Fangort für Duos Routenliste: deutscher Name wie in ../locations.js (dort heißen ein paar Orte anders als im
  // Spiel). Der Starter steht im Spiel als Route 201 mit Lv. 5 (wilde Pokémon dort: Lv. 2–4) – auch im Randomizer,
  // wo er eine andere Art ist – und wird zu „Starter-Pokémon“.
  // In Omega Rubin / Alpha Saphir bekommt man den Starter auf Route 101 mit Lv. 5, in HG/SS in Neuborkia mit Lv. 5.
  var DUO_ROUTE_ALIAS = {
    pt: {
      'Feuriohütte': 'Feurio-Hütte', 'Vollmond-Insel': 'Vollmondinsel', 'Neumond-Insel': 'Neumondinsel',
      'Halle d. Beginns': 'Halle des Beginns', 'Erholungsgebiet': 'Erholungsareal', 'PKMN-Landgut': 'Pokémon-Landgut',
      'Maniac-Höhle': 'Ruinengrotte'
    },
    hgss: {
      'DIGDAs Höhle': 'Digda-Höhle', 'KNOFENSA-Turm': 'Knofensa-Turm', 'FLEGMON-Brunnen': 'Flegmon-Brunnen',
      'Safari-Zone': 'Johto-Safari-Zone', 'Rocket-Versteck': 'Team Rocket-Hauptquartier'
    },
    oras: { 'Metaflurtunnel': 'Metarost-Tunnel' }
  };
  DUO_ROUTE_ALIAS.dp = DUO_ROUTE_ALIAS.pt;   // Diamant/Perl: dieselben Sinnoh-Namen
  DUO_ROUTE_ALIAS.xy = { 'Magnum-Opus-Palast': 'Parfum-Palast', 'Leuchthöhle': 'Glitzerhöhle' };
  function duoRoute(m) {
    if (!m || m.isEgg) return null;
    if (m.metLocation === G.starterMet.location && m.metLevel === G.starterMet.level && !m.eggLocation) return 'Starter-Pokémon';
    var n = HubSave.locName(D, 'de', SoulLink.encounterLocation(m));
    var alias = DUO_ROUTE_ALIAS[G.key] || {};
    return n ? (alias[n] || n) : null;
  }

  // [Spielstand von Spieler 1, Spielstand von Spieler 2] – so stehen sie auch hier links und rechts
  function duoOrder() {
    var p1 = null;
    try { p1 = localStorage.getItem(DUO_P1_KEY); } catch (e) {}
    return p1 && p1 === trainerKey(state.saves[1]) ? [1, 0] : [0, 1];
  }

  // Alle Paare und Partnerlosen, einsortiert in die Abschnitte der Übersicht
  function linkRows(order) {
    var r = state.link.result;
    var rows = { todo: [], team: [], box: [], grave: [], solo: [] };
    r.pairs.forEach(function (p) {
      var st = pairState(p);
      var row = { pair: p, st: st, why: st, loc: p.loc, date: Math.min(SoulLink.dateNum(p.a.m), SoulLink.dateNum(p.b.m)) };
      if (st === 'death' || st === 'team') rows.todo.push(row);
      else if (st === 'dead') rows.grave.push(row);
      else if (p.a.status === 'team') rows.team.push(row);
      else rows.box.push(row);
    });
    [[r.unpairedA, 0], [r.unpairedB, 1]].forEach(function (x) {
      x[0].forEach(function (u) {
        var inTeam = u.e.status === 'team' && !u.e.m.isEgg;
        var row = { solo: u, save: x[1], st: inTeam ? 'todo' : 'solo', why: 'solo', loc: SoulLink.encounterLocation(u.e.m), date: SoulLink.dateNum(u.e.m) };
        rows[inTeam ? 'todo' : 'solo'].push(row);
      });
    });
    var byDate = function (a, b) { return (a.date - b.date) || (a.loc - b.loc); };
    ['todo', 'box', 'grave', 'solo'].forEach(function (k) { rows[k].sort(byDate); });
    // Team in der Reihenfolge von Spieler 1 – so steht es danach auch in Duo. Paare, die nur per Festlegung
    // im Team sind, kommen hinter die echten Team-Plätze (in der Reihenfolge von Spieler 2).
    var teamSlot = function (row) {
      var p1 = order[0] === 0 ? row.pair.a : row.pair.b, p2 = order[0] === 0 ? row.pair.b : row.pair.a;
      if (p1.m.where.area === 'party') return p1.m.where.slot;
      return 10 + (p2.m.where.area === 'party' ? p2.m.where.slot : 10);
    };
    rows.team.sort(function (a, b) { return (teamSlot(a) - teamSlot(b)) || (a.date - b.date); });
    return rows;
  }

  // Was nach Duo käme – und was dem noch im Weg steht. Blockiert wird nur von „Zu klären“ (Regelverstöße),
  // zu vielen Team- oder Box-Paaren und unbekannten Arten. Ungeprüfte Paare, Partnerlose und Festlegungen
  // (anders als im Spiel) sind nur Hinweise.
  function duoPlan() {
    var order = duoOrder(), rows = linkRows(order), d = L().link.duo;
    function side(p, i) { return order[i] === 0 ? p.a : p.b; }
    var noEgg = function (row) { return !row.pair.a.m.isEgg && !row.pair.b.m.isEgg; };
    var pick = function (list) { return list.filter(noEgg).map(function (row) { return row.pair; }); };
    var team = pick(rows.team), box = pick(rows.box), grave = pick(rows.grave);
    var all = team.concat(box, grave);
    var eggs = rows.team.length + rows.box.length + rows.grave.length - all.length +
      rows.solo.filter(function (row) { return row.solo.e.m.isEgg; }).length;

    var problems = [];
    if (rows.todo.length) problems.push(d.blocked(rows.todo.length));
    if (team.length > DUO_TEAM) problems.push(d.pTeam(team.length, DUO_TEAM));
    if (box.length > DUO_BOX) problems.push(d.pBox(box.length, DUO_BOX));
    var unknown = 0;
    all.forEach(function (p) { if (!apiName(p.a.m)) unknown++; if (!apiName(p.b.m)) unknown++; });
    if (unknown) problems.push(d.pName(unknown));

    return {
      rows: rows, order: order, side: side, team: team, box: box, grave: grave, eggs: eggs,
      ok: !problems.length && all.length > 0, problems: problems,
      check: all.filter(function (p) { return srcKey(p) === 'check'; }).length,
      fixed: all.reduce(function (n, p) { return n + (p.a.gameStatus ? 1 : 0) + (p.b.gameStatus ? 1 : 0); }, 0),
      solo: rows.solo.filter(function (row) { return !row.solo.e.m.isEgg; }).length
    };
  }

  function duoAction(act) {
    if (!state.link || !state.link.ok) return;
    if (act === 'duo-swap') {
      var o = duoOrder();
      try { localStorage.setItem(DUO_P1_KEY, trainerKey(state.saves[o[1]])); } catch (e) {}
      renderPanel();
      return;
    }
    var plan = duoPlan();
    if (act !== 'duo-go' || !plan.ok) return;
    function names(list, i, size, fn) {
      var out = list.map(function (p) { return (fn || apiName)(plan.side(p, i).m); });
      while (size && out.length < size) out.push(null);
      return out;
    }
    var data = {
      v: 1, at: Date.now(),
      names: [trName(plan.order[0]), trName(plan.order[1])],
      team1: names(plan.team, 0, DUO_TEAM), team2: names(plan.team, 1, DUO_TEAM),
      box1: names(plan.box, 0, DUO_BOX), box2: names(plan.box, 1, DUO_BOX),
      graves1: names(plan.grave, 0), graves2: names(plan.grave, 1),
      // Fangorte (gleiche Plätze wie oben) und das Spiel für Duos Routenliste
      routes: {
        team1: names(plan.team, 0, DUO_TEAM, duoRoute), team2: names(plan.team, 1, DUO_TEAM, duoRoute),
        box1: names(plan.box, 0, DUO_BOX, duoRoute), box2: names(plan.box, 1, DUO_BOX, duoRoute),
        graves1: names(plan.grave, 0, 0, duoRoute), graves2: names(plan.grave, 1, 0, duoRoute)
      },
      game: G.hubGame
    };
    try { localStorage.setItem(DUO_IMPORT_KEY, JSON.stringify(data)); } catch (e) { if (window.PokeHubStorageWarning) window.PokeHubStorageWarning(true); return; }
    location.href = '../Duo/index.html';
  }

  /* Partner auswählen */
  function openPicker(side, key) {
    var ll = state.link;
    if (!ll || !ll.ok) return;
    var l = L().link, own = side === 0 ? ll.A : ll.B, other = side === 0 ? ll.B : ll.A;
    var self = own.filter(function (e) { return e.key === key; })[0];
    if (!self) return;
    var loc = SoulLink.encounterLocation(self.m);
    var cur = SoulLink.partnerOf(ll.result, key);
    var same = [], free = [], taken = [];
    other.forEach(function (e) {
      if (e.key === cur) return;
      var info = ll.by[1 - side][e.key];
      if (info && info.ignored) return;
      if (SoulLink.encounterLocation(e.m) === loc) same.push(e);
      else if (info && info.pair) taken.push(e);
      else free.push(e);
    });
    function btn(e) {
      var info = ll.by[1 - side][e.key];
      var sub = esc(locName(SoulLink.encounterLocation(e.m)));
      if (info && info.pair) sub += ' · ⇄ ' + esc(monName(info.partner.m));
      return '<button type="button" class="pick" data-act="lpickset" data-k="' + key + '" data-p="' + e.key + '">' + iconTag(e.m) +
        '<span class="lc-txt"><span class="lc-name">' + esc(monName(e.m)) + (e.m.isEgg ? '' : ' <small>' + L().lv + ' ' + e.m.level + '</small>') + '</span><span class="lc-sub">' + sub + '</span></span>' +
        '<span class="lc-st st-' + e.status + '">' + l.st[e.status] + '</span></button>';
    }
    function section(title, list) {
      return list.length ? '<h4 class="pick-h">' + esc(title) + '</h4><div class="pick-list">' + list.map(btn).join('') + '</div>' : '';
    }
    $('modal-card').innerHTML = '<button type="button" class="modal-close" data-act="close" aria-label="' + L().close + '">×</button>' +
      '<div class="pick-head">' + iconTag(self.m) + '<div><div class="d-name" style="font-size:1.25rem">' + l.pickTitle + '</div>' +
      '<div class="d-sub">' + esc(monName(self.m)) + ' (' + esc(trName(side)) + ') · ' + esc(locName(loc)) + '</div></div></div>' +
      section(l.pickSame, same) + section(l.pickFree, free) + section(l.pickTaken, taken) +
      '<div style="margin-top:14px"><button type="button" class="mini-btn" data-act="lpicknone" data-k="' + key + '">' + l.pickNone + '</button></div>';
    $('modal').hidden = false;
    document.body.style.overflow = 'hidden';
    $('modal-card').scrollTop = 0;
  }

  function linkAction(act, d) {
    var ll = state.link;
    if (!ll || !ll.ok) return false;
    var pins = getPins(), r = ll.result;
    switch (act) {
      case 'lconfirm': setPins(SoulLink.confirm(pins, d.a, d.b)); return true;
      case 'lunlink': setPins(SoulLink.unlink(pins, d.a, d.b)); refreshModal(); return true;
      case 'lpick': openPicker(+d.side, d.k); return true;
      case 'lpickset': setPins(SoulLink.link(pins, r, d.k, d.p)); closeModal(); return true;
      case 'lpicknone': {
        var partner = SoulLink.partnerOf(r, d.k);
        if (partner) pins = SoulLink.unlink(pins, d.k, partner);
        else { pins = SoulLink.restore(pins, d.k); pins[d.k] = null; }
        setPins(pins); closeModal(); return true;
      }
      case 'lignore': setPins(SoulLink.ignore(pins, r, d.k)); return true;
      case 'lrestore': setPins(SoulLink.restore(pins, d.k)); refreshModal(); return true;
      case 'lfix': {
        var p = r.pairs.filter(function (x) { return x.a.key === d.a && x.b.key === d.b; })[0];
        if (p) setFixes(SoulLink.fix(getFixes(), p, d.to));
        return true;
      }
      case 'lunfix': setFixes(SoulLink.unfix(getFixes(), d.a, d.b)); refreshModal(); return true;
      case 'lreset':
        if (confirm(L().link.resetConfirm)) { writeObj(fixesKey(), {}); setPins({}); }
        return true;
    }
    return false;
  }

  var lastModalRef = null;
  function refreshModal() {
    if (!$('modal').hidden && lastModalRef) openModal(lastModalRef);
  }

  /* ── Detailansicht ─────────────────────────────────────────────── */
  function findMon(refStr) {
    var p = refStr.split(':');
    var sv = state.saves[+p[0]];
    if (!sv) return null;
    var area = p[1], box = p[2] === '' ? null : +p[2], slot = +p[3];
    var m = null;
    if (area === 'party') m = sv.data.party.filter(function (x) { return x.where.slot === slot; })[0];
    else if (area === 'box') m = sv.data.boxes[box].slots[slot];
    else if (area === 'daycare') m = sv.data.daycare.filter(function (x) { return x.where.slot === slot; })[0];
    return m ? { m: m, sv: sv } : null;
  }

  function fmtDate(arr) {
    if (!arr) return '—';
    var d = new Date(Date.UTC(arr[0], arr[1] - 1, arr[2]));
    return d.toLocaleDateString(lang === 'de' ? 'de-DE' : 'en-US', { timeZone: 'UTC', year: 'numeric', month: 'short', day: 'numeric' });
  }

  function detailHtml(m, sv, saveIdx) {
    var l = L(), t = T();
    var trainer = sv.data.trainer;
    var up = Math.floor(m.nature / 5), down = m.nature % 5;
    var neutral = up === down;
    var fn = formName(m);

    var head = '<div class="d-head" style="--tc:' + cardRgb(m) + '"><div class="d-sprite-wrap">' + spriteTag(m, '') + '</div><div>' +
      '<div class="d-name">' + esc(monName(m)) + ' ' + genderTag(m) + (m.shiny ? '<span class="shiny-star">✦</span>' : '') + statusInfo(m) + '</div>' +
      '<div class="d-sub">' + (m.isEgg ? '' : '#' + pad(m.species, 3) + ' ' + esc(speciesName(m.species)) + (fn ? ' (' + esc(fn) + ')' : '') + ' · <span class="lv">' + l.lv + ' ' + m.level + '</span>') + '</div>' +
      (m.isEgg ? '' : '<div class="types" style="margin-top:8px">' + m.types.map(typeBadge).join('') + '</div>') +
      '<div class="d-sub" style="margin-top:8px;font-size:0.85rem"><a href="../PokemonInfo/index.html#' + m.species + '">' + l.openDex + '</a></div>' +
      '</div></div>' + partnerSection(m, saveIdx);

    if (m.isEgg) {
      return head + '<div class="d-grid"><div class="d-section"><h4>' + l.origin + '</h4><dl class="kv">' +
        '<dt>' + l.eggFrom + '</dt><dd>' + esc(locName(m.eggLocation)) + '</dd>' +
        '<dt>' + l.metDate + '</dt><dd>' + fmtDate(m.eggDate) + '</dd>' +
        '<dt>' + l.eggCycles + '</dt><dd>' + m.friendship + '</dd></dl></div></div>';
    }

    // Allgemeines
    var hpType = m.hiddenPower.type;
    var expLine = m.expNext != null
      ? '<div class="bar" style="margin-top:6px"><span style="width:' + (Math.max(0, Math.min(1, (m.exp - m.expThis) / (m.expNext - m.expThis))) * 100).toFixed(1) + '%"></span></div><div class="exp-note">' + l.toNext(m.expNext - m.exp) + '</div>'
      : '<div class="exp-note">' + l.maxLevel + '</div>';
    var pkrs = '';
    if (m.pokerus >> 4) pkrs = (m.pokerus & 15) ? l.pkrsActive : l.pkrsCured;
    var general = '<div class="d-section"><h4>' + esc(speciesName(m.species)) + '</h4><dl class="kv">' +
      '<dt>' + l.nature + '</dt><dd>' + esc(t.natures[m.nature]) + (neutral ? '' : ' <span class="up">↑' + l.statShort[up + 1] + '</span> <span class="down">↓' + l.statShort[down + 1] + '</span>') + '</dd>' +
      '<dt>' + l.ability + '</dt><dd>' + esc(t.abilities[m.ability]) + (m.abilityNumber === 4 ? ' <span class="muted">(' + l.hiddenAbility + ')</span>' : '') + '</dd>' +
      '<dt>' + l.item + '</dt><dd>' + (m.item ? itemImg(m.item) + esc(t.items[m.item]) : l.noItem) + '</dd>' +
      '<dt>' + l.hiddenPower + '</dt><dd>' + typeBadge(hpType) + ' ' + m.hiddenPower.power + '</dd>' +
      '<dt>' + l.friendship + '</dt><dd>' + m.friendship + ' / 255</dd>' +
      (pkrs ? '<dt>' + l.pokerus + '</dt><dd>' + pkrs + '</dd>' : '') +
      '<dt>' + l.exp + '</dt><dd>' + num(m.exp) + '</dd></dl>' + expLine + '</div>';

    // Werte
    var rows = m.stats.map(function (v, i) {
      var cls = (!neutral && i === up + 1) ? 'up' : (!neutral && i === down + 1) ? 'down' : '';
      var b = m.base[i];
      var col = b >= 120 ? '#62dc96' : b >= 90 ? '#a4e36b' : b >= 60 ? '#ffd23f' : '#ff9a5f';
      return '<tr><td>' + l.statNames[i] + '</td><td class="' + cls + '">' + v + '</td>' +
        '<td class="barcell"><div class="bar"><span style="width:' + Math.min(100, b / 180 * 100).toFixed(1) + '%;background:' + col + '"></span></div></td>' +
        '<td class="dim">' + b + '</td><td class="' + (m.iv[i] === 31 ? 'iv-max' : '') + '">' + m.iv[i] + '</td><td class="dim">' + m.ev[i] + '</td></tr>';
    }).join('');
    var sum = function (a) { return a.reduce(function (x, y) { return x + y; }, 0); };
    var stats = '<div class="d-section"><h4>' + l.stats + '</h4><table class="stat-table"><thead><tr><th></th><th>' + l.colValue + '</th><th></th><th>' + l.colBase + '</th><th>IV</th><th>EV</th></tr></thead><tbody>' + rows +
      '<tr class="total"><td>' + l.total + '</td><td></td><td></td><td class="dim">' + sum(m.base) + '</td><td>' + sum(m.iv) + '</td><td class="dim">' + sum(m.ev) + '</td></tr></tbody></table></div>';

    // Attacken
    var moves = m.moves.length ? m.moves.map(function (mv, i) {
      var info = D.moveInfo[mv] || [0, 0, 0, 0, 1];
      var maxPP = info[1] + Math.floor(info[1] * m.ppUps[i] / 5);
      var extra = [];
      if (info[2] > 1) extra.push(l.power + ' ' + info[2]);
      if (info[3]) extra.push(l.acc + ' ' + info[3] + '%');
      return '<tr><td style="width:1%">' + typeBadge(info[0]) + '</td><td><span class="mname">' + esc(t.moves[mv]) + '</span> <span class="cat cat-' + info[4] + '">' + l.cat[info[4]] + '</span>' +
        (extra.length ? '<div class="muted" style="font-size:0.74rem;margin-top:2px">' + extra.join(' · ') + '</div>' : '') + '</td>' +
        '<td>' + m.pp[i] + '/' + maxPP + ' ' + l.ppUnit + '</td></tr>';
    }).join('') : '';
    var movesHtml = '<div class="d-section" style="grid-column:1/-1"><h4>' + l.moves + '</h4>' +
      (moves ? '<table class="move-table"><tbody>' + moves + '</tbody></table>' : '<p class="muted">' + l.noMoves + '</p>') + '</div>';

    // Herkunft
    var traded = m.tid !== trainer.tid || m.sid !== trainer.sid;
    var originRows = '';
    if (m.eggLocation) {
      originRows += '<dt>' + l.eggFrom + '</dt><dd>' + esc(locName(m.eggLocation)) + '</dd>' +
        '<dt>' + l.hatchedAt + '</dt><dd>' + esc(locName(m.metLocation)) + '</dd>' +
        '<dt>' + l.metDate + '</dt><dd>' + fmtDate(m.metDate) + '</dd>';
    } else {
      originRows += '<dt>' + l.metAt + '</dt><dd>' + esc(locName(m.metLocation)) + '</dd>' +
        '<dt>' + l.metLevel + '</dt><dd>' + (m.metLevel || '—') + '</dd>' +
        '<dt>' + l.metDate + '</dt><dd>' + fmtDate(m.metDate) + '</dd>';
    }
    var bi = ballItem(m.ball);
    originRows += '<dt>' + l.ball + '</dt><dd>' + itemImg(bi) + esc(t.items[bi]) + '</dd>' +
      '<dt>' + l.ot + '</dt><dd>' + esc(m.otName) + ' <span class="' + (m.otGender ? 'g-f' : 'g-m') + '">' + (m.otGender ? '♀\uFE0E' : '♂\uFE0E') + '</span> · ' + pad(m.tid, 5) + (traded ? ' <span class="tag">' + l.traded + '</span>' : '') + '</dd>' +
      '<dt>' + l.game + '</dt><dd>' + esc(VERSIONS[lang][m.version] || ('#' + m.version)) + '</dd>' +
      '<dt>' + l.language + '</dt><dd>' + (LANGS[m.language] || '—') + '</dd>' +
      (m.fateful ? '<dt>' + l.fateful + '</dt><dd>✓</dd>' : '');
    var origin = '<div class="d-section"><h4>' + l.origin + '</h4><dl class="kv">' + originRows + '</dl></div>';

    return head + '<div class="d-grid">' + general + stats + movesHtml + origin + '</div>';
  }

  function openModal(refStr) {
    var r = findMon(refStr);
    if (!r) return;
    useGame(r.sv);
    lastModalRef = refStr;
    $('modal-card').innerHTML = '<button type="button" class="modal-close" data-act="close" aria-label="' + L().close + '">×</button>' + detailHtml(r.m, r.sv, +refStr.split(':')[0]);
    $('modal').hidden = false;
    document.body.style.overflow = 'hidden';
    $('modal-card').scrollTop = 0;
  }
  function closeModal() {
    lastModalRef = null;
    $('modal').hidden = true;
    document.body.style.overflow = '';
  }

  /* ── Sprache ───────────────────────────────────────────────────── */
  function applyLang() {
    document.documentElement.lang = lang;
    $('lang-toggle').textContent = lang.toUpperCase();
    var l = L();
    Array.prototype.forEach.call(document.querySelectorAll('[data-i18n]'), function (el) {
      var v = l[el.dataset.i18n];
      if (typeof v === 'string') el.innerHTML = v;
    });
  }

  /* ── Ereignisse ────────────────────────────────────────────────── */
  $('file-input').addEventListener('change', function (e) {
    var f = e.target.files && e.target.files[0];
    var slot = state.pendingSlot;
    state.pendingSlot = null;
    handleFile(f, slot);
  });
  $('drop').addEventListener('click', function () { pickFile(null); });

  ['dragenter', 'dragover'].forEach(function (ev) {
    window.addEventListener(ev, function (e) {
      if (!e.dataTransfer || Array.prototype.indexOf.call(e.dataTransfer.types || [], 'Files') < 0) return;
      e.preventDefault();
      $('drop').classList.add('is-over');
    });
  });
  ['dragleave', 'drop'].forEach(function (ev) {
    window.addEventListener(ev, function (e) {
      if (ev === 'dragleave' && e.relatedTarget) return;
      $('drop').classList.remove('is-over');
    });
  });
  window.addEventListener('drop', function (e) {
    if (!e.dataTransfer || !e.dataTransfer.files || !e.dataTransfer.files.length) return;
    e.preventDefault();
    var slot = state.saves.length >= MAX_SAVES && cur() ? cur().slot : null;
    handleFile(e.dataTransfer.files[0], slot);
  });

  $('lang-toggle').addEventListener('click', function () {
    lang = lang === 'de' ? 'en' : 'de';
    try { localStorage.setItem('hub-lang', lang); } catch (e) {}
    render();
    if (!$('modal').hidden) closeModal();
  });

  document.addEventListener('click', function (e) {
    var a = e.target.closest('[data-act]');
    if (a) {
      var act = a.dataset.act;
      if (act === 'activate') { state.active = +a.dataset.i; state.search = ''; render(); return; }
      if (act === 'remove') { removeSave(+a.dataset.i); return; }
      if (act === 'add') { pickFile(freeSlot()); return; }
      if (act === 'box') { cur().box = +a.dataset.i; renderPanel(); return; }
      if (act === 'dexmode') { state.dexMode = a.dataset.k; renderTabs(); renderPanel(); return; }
      if (act === 'close') { closeModal(); return; }
      if (act.indexOf('duo-') === 0) { duoAction(act); return; }
      if (act.charAt(0) === 'l' && linkAction(act, a.dataset)) return;
      return;
    }
    var t = e.target.closest('.tab');
    if (t) { state.tab = t.dataset.tab; renderTabs(); renderPanel(); return; }
    var mon = e.target.closest('[data-mon]');
    if (mon) { openModal(mon.dataset.mon); return; }
    if (e.target === $('modal')) closeModal();
  });

  document.addEventListener('change', function (e) {
    var s = e.target.closest('select[data-act="grave"]');
    if (!s) return;
    var sv = state.saves[+s.dataset.i];
    sv.grave = +s.value;
    try { localStorage.setItem(graveKey(sv.data), String(sv.grave)); } catch (err) { if (window.PokeHubStorageWarning) window.PokeHubStorageWarning(true); }
    renderTabs();
    renderPanel();
  });

  document.addEventListener('input', function (e) {
    if (e.target.id !== 'box-search') return;
    state.search = e.target.value;
    var pos = e.target.selectionStart;
    renderPanel();
    var inp = $('box-search');
    if (inp) { inp.focus(); try { inp.setSelectionRange(pos, pos); } catch (err) {} }
  });

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && !$('modal').hidden) closeModal();
  });

  /* ── Start ─────────────────────────────────────────────────────── */
  applyLang();
  Store.all().then(function (recs) {
    (recs || []).sort(function (a, b) { return a.slot - b.slot; }).forEach(function (rec) {
      var sv = makeSave(rec);
      if (!sv.error) state.saves.push(sv);
    });
    render();
  });

  // Für Tests im Browser
  window.SaveViewer = { state: state, openModal: openModal };
})();

