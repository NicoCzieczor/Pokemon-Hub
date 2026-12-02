/*
 * Randomizer – würfelt aus der Original-ROM von Platin, HeartGold / SoulSilver oder Omega Rubin / Alpha Saphir ein neues
 * Spiel, komplett im Browser.
 *
 * Dafür läuft der echte Universal Pokémon Randomizer ZX 4.6.1 (PokeRandoZX.jar, Java) über CheerpJ
 * (Java-Laufzeit als WebAssembly, wird beim ersten Würfeln von cjrtnc.leaningtech.com geladen).
 * Aufgerufen wird sein Kommandozeilen-Ablauf, genau wie am PC („cli -s settings.rnqs -i rom.nds -o out.nds -l“) –
 * über das kleine SeededCli (PokeHubSeed.jar, Quelltext in tools/), das zusätzlich einen festen Seed annimmt:
 *   -s settings.rnqs -i rom.nds -o out.nds -l [-seed N]
 * Die Einstellungen kommen aus editor.js: was man dort für das Spiel der ROM ausgewählt oder aus einer .rnqs-Datei
 * geladen hat. Am Anfang ist nichts gewählt – dann lässt sich noch nicht würfeln.
 * Nach jedem Wurf merkt sich die Seite Seed und Einstellungen („Frühere Würfe“, localStorage rando-history). Mit
 * derselben Original-ROM entsteht daraus dasselbe Spiel noch einmal, Byte für Byte – oder nur sein Spoiler-Log.
 * „Spiel teilen“: Seed + Einstellungen als Code (share.js) – oder für jede gewürfelte .nds ein BPS-Patch gegen die
 * Original-ROM (bps.js); ein Freund mit derselben Original-ROM bekommt daraus genau dasselbe Spiel.
 *
 * CheerpJ-Dateisystem: /app/… = Dateien vom Webserver (das Jar), /str/… = Daten aus JavaScript
 * (ROM, Einstellungen), /files/… = Browser-Speicher (Ausgabe; wird danach wieder gelöscht).
 * Die Original-ROM bleibt in IndexedDB, damit sie nur einmal ausgewählt werden muss.
 * Nach dem Würfeln liest rando.js Teams und wilde Pokémon aus der neuen ROM – das ist dann der Randomizer-Stand des
 * Hubs (rando-state.js) für Boss-Planer, Karte, Run-Dashboard und Duo. HeartGold / SoulSilver läuft wie Platin (.nds,
 * dieselbe Gen-4-Technik im Randomizer); einen Boss-Planer dafür gibt es noch nicht – die Starter kommen dort aus dem Log.
 *
 * Omega Rubin / Alpha Saphir (3DS, entschlüsselte .3ds/.cxi, rund 2 GB): Die ROM passt nicht in den Speicher. CheerpJ
 * liest sie stattdessen stückweise über /app/…/__rom/… – das beantwortet der Service Worker (sw.js, romResponse) aus der
 * Datei, die ihm die Seite vorher schickt. Gewürfelt wird mit „-d“: Ergebnis sind nur die geänderten Teile (romfs +
 * code.bin, zusammen ein paar MB). Daraus und aus der ROM setzt cxi-build.js das ganze gewürfelte Spiel (.cxi) zusammen.
 */
(function () {
  'use strict';

  const D = window.PT_DATA;
  const SPR = 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites';
  const PT_SPR = SPR + '/pokemon/versions/generation-iv/platinum/';
  const HGSS_SPR = SPR + '/pokemon/versions/generation-iv/heartgold-soulsilver/';
  const CJ_LOADER = 'https://cjrtnc.leaningtech.com/4.2/loader.js';
  // Gewürfelt wird über SeededCli (PokeHubSeed.jar, Quelltext in tools/): wie „cli“ des Randomizers, nur mit Seed
  const MAIN_CLASS = 'com.pokehub.SeededCli';
  const JAR = '/app' + decodeURIComponent(new URL('PokeRandoZX.jar', location.href).pathname);
  const CLASSPATH = JAR + ':/app' + decodeURIComponent(new URL('PokeHubSeed.jar', location.href).pathname);
  // Frühere Würfe: Seed und Einstellungen, damit sich ein Spiel genau so nochmal würfeln lässt (ohne die ROM selbst)
  const HIST_KEY = 'rando-history', HIST_MAX = 25;
  const OUT = '/files/randomizer-out.nds';
  const ORIGINAL_STARTERS = [387, 390, 393], ORAS_STARTERS = [252, 255, 258];
  const ORAS_OUT = '/files/oras-out';
  const OD = window.ORAS_DATA;
  const PHONE = !!(window.matchMedia && matchMedia('(pointer: coarse)').matches);
  const ANDROID = /Android/i.test(navigator.userAgent);

  const I18N = {
    de: {
      title1: 'Rando', title2: 'mizer', gameBadge: 'Platin', gameOrasBoth: 'Omega Rubin / Alpha Saphir', gameHgssBoth: 'HeartGold / SoulSilver',
      subtitle: 'Verloren? Würfel dir ein neues zufälliges Platin, HeartGold / SoulSilver oder Omega Rubin / Alpha Saphir – direkt hier im Browser. Was gewürfelt wird, wählst du vorher selbst aus.',
      gameOras: { or: 'Omega Rubin', as: 'Alpha Saphir' }, gameHgss: { hg: 'HeartGold', ss: 'SoulSilver' },
      s1Title: 'Original-Spiel auswählen <small>(nur einmal)</small>',
      dropTitle: 'Original-ROM hier reinziehen oder antippen',
      dropSub: 'Die unveränderte Spiel-Datei: Platin oder HeartGold / SoulSilver (.nds, ca. 128 MB) bzw. Omega Rubin / Alpha Saphir (.3ds/.cxi, entschlüsselt, ca. 2 GB). Sie wird nur auf diesem Gerät gespeichert – nichts wird hochgeladen.',
      dropOther: 'Andere ROM wählen',
      romSaved: 'gespeichert – musst du nicht nochmal auswählen',
      romSession: 'nur bis zum Schließen der Seite gemerkt',
      romRemove: 'Entfernen',
      regions: { D: 'deutsch', E: 'englisch (USA)', P: 'englisch (Europa)', F: 'französisch', I: 'italienisch', S: 'spanisch', J: 'japanisch', K: 'koreanisch' },
      romName: function (r) { return 'Pokémon Platin' + (r ? ' (' + r + ')' : ''); },
      romNameOras: function (g) { return g === 'as' ? 'Pokémon Alpha Saphir' : 'Pokémon Omega Rubin'; },
      romNameHgss: function (g, r) { return 'Pokémon ' + (g === 'hg' ? 'HeartGold' : 'SoulSilver') + (r ? ' (' + r + ')' : ''); },
      warnRandomized: 'Diese ROM ist schon randomisiert (andere Starter als Chelast, Panflam und Plinfa). Nimm am besten die unveränderte Original-ROM – sonst wird doppelt gewürfelt.',
      warnRandomizedOras: 'Diese ROM ist schon randomisiert (andere Starter als Geckarbor, Flemmli und Hydropi). Nimm am besten die unveränderte Original-ROM – sonst wird doppelt gewürfelt.',
      warnNotStored: 'Die ROM konnte auf diesem Gerät nicht dauerhaft gespeichert werden (zu wenig Speicher?). Würfeln geht trotzdem – beim nächsten Mal musst du sie aber wieder auswählen.',
      errNotPlatinum: 'Das ist weder Pokémon Platin, HeartGold / SoulSilver noch Omega Rubin / Alpha Saphir. Hier gehen nur diese Spiele.',
      errNotRom: 'Das sieht nicht nach einer passenden ROM aus. Nimm die .nds-Datei (Platin, HeartGold / SoulSilver) bzw. die .3ds/.cxi-Datei (Omega Rubin / Alpha Saphir).',
      errEncrypted: 'Diese 3DS-ROM ist verschlüsselt. Der Randomizer braucht – wie Citra – eine entschlüsselte .3ds/.cxi.',
      errNoSw: 'Die ROM passt so nicht in den Speicher. Lade die Seite einmal neu – dann reicht ihr Offline-Speicher die ROM stückweise an den Randomizer weiter – und würfel nochmal.',
      runHintOras: 'Beim ersten Mal wird der Randomizer geladen (braucht Internet, ca. 30 Sekunden). Das Würfeln selbst dauert etwa 20 Sekunden – gelesen werden nur ein paar MB der ROM.',
      // Ganzes Spiel (.cxi) aus der ROM und den gewürfelten Teilen (cxi-build.js)
      outName: 'Dateiname', saveCxi: 'Spiel speichern (.cxi)', cxiInfo: function (gb) { return 'ganzes Spiel, ca. ' + gb + ' GB'; },
      cxiBuilding: 'Spiel wird zusammengesetzt …', cxiSaving: function (pct) { return 'Spiel wird gespeichert … ' + pct + ' %'; },
      cxiSaved: function (n) { return '„' + n + '“ ist gespeichert.'; }, cxiStarted: function (n) { return 'Download von „' + n + '“ gestartet (ca. 1,8 GB – das dauert einen Moment).'; },
      errCxi: 'Das Spiel ließ sich nicht speichern: ', errCxiNew: 'Das gewürfelte Spiel enthält Dateien, die es im Original nicht gibt – so lässt es sich nicht speichern. Würfel bitte nochmal.',
      playStepsCxi: function (f) {
        return [
          'Speichere <code>' + f + '</code> – am besten in den Ordner deiner ROM, dann zeigt Citra es gleich in der Spieleliste. Das ist ein ganzes, fertig gewürfeltes Spiel.',
          'In Citra <code>' + f + '</code> starten: Doppelklick in der Spieleliste (sonst <i>Datei → Datei laden…</i>).',
          '<b>Wichtig:</b> Das Spiel nutzt denselben Spielstand wie das Original. Sichere deinen Spielstand (Rechtsklick → <i>Speicherdatenordner öffnen</i>, Datei <code>main</code> kopieren) und lösch ihn dann – sonst geht es mit dem alten Stand weiter.',
          'Neues Abenteuer beginnen!'
        ];
      },
      playPhoneCxi: function (f) { return 'Die Datei <code>' + f + '</code> landet unter „Download“ (ca. 1,8 GB). In Citra bzw. Azahar mit <i>+</i> den Ordner „Download“ als Spieleordner hinzufügen – dann steht das Spiel in der Liste.'; },
      s2Title: 'Neues Spiel würfeln',
      run: 'Neues Spiel würfeln',
      runAgain: 'Nochmal würfeln',
      runBusy: 'Wird gewürfelt…',
      runHint: 'Beim ersten Mal wird der Randomizer geladen (braucht Internet, ca. 30 Sekunden). Danach dauert es nur ein paar Sekunden.',
      runNeed: 'Noch ist nichts gewählt. Öffne oben „Einstellungen“ und wähle aus, was gewürfelt werden soll – oder lade dort eine Einstellungsdatei (.rnqs).',
      runMobile: 'Am Handy braucht das viel Arbeitsspeicher. Schließ vorher andere Apps und Tabs. Lädt die Seite mittendrin neu oder stürzt ab, reicht der Speicher nicht – dann am PC würfeln.',
      phase: { load: 'Randomizer wird geladen…', prepare: 'Spiel wird vorbereitet…', run: 'Pokémon, Trainer und Items werden gewürfelt…', again: 'Dein Spiel wird genau so nochmal gewürfelt…', log: 'Spoiler-Log wird erzeugt (dafür wird das Spiel einmal neu gewürfelt)…', finish: 'Fast fertig…' },
      errLoader: 'Der Randomizer konnte nicht geladen werden. Bist du mit dem Internet verbunden? Dann lade die Seite neu und versuch es nochmal.',
      errRun: function (code) { return 'Das Würfeln hat nicht geklappt (Code ' + code + '). Ist es wirklich die Original-ROM?'; },
      errRunCustom: ' Vielleicht passt auch eine Kombination deiner Einstellungen nicht – probier es mit weniger Optionen.',
      errMemory: 'Dafür reicht der Speicher nicht. Schließ andere Tabs oder würfel am PC.',
      errOther: 'Das Würfeln hat nicht geklappt: ',
      details: 'Details',
      s3Title: 'Herunterladen und neu starten',
      playWait: 'Hier erscheint dein neues Spiel.',
      playTitle: 'Dein neues Spiel ist fertig!',
      starters: 'Starter anzeigen – Spoiler!',
      download: 'Spiel herunterladen',
      playSteps: function (f) {
        return [
          'Öffne die heruntergeladene Datei <code>' + f + '</code> mit deinem Emulator (zum Beispiel reinziehen).',
          'Starte ein <b>neues Spiel</b>. Weil die Datei neu heißt, legt der Emulator automatisch einen frischen Spielstand an – der alte bleibt beim alten Spiel.',
          'Die alte ROM und ihren Spielstand kannst du löschen, wenn ihr den alten Run nicht mehr braucht.'
        ];
      },
      playPhone: function (f, android) {
        return android
          ? 'Die Datei <code>' + f + '</code> landet im Ordner „Download“. <b>melonDS:</b> Verschieb sie in deinen Spiele-Ordner – oder füg in den Einstellungen von melonDS einmalig den Ordner „Download“ als ROM-Ordner hinzu, dann taucht jedes neue Spiel von selbst auf.'
          : 'Die Datei <code>' + f + '</code> landet in der App „Dateien“ → Downloads. Von dort in deine Emulator-App holen – bei <b>Delta</b>: + → Dateien → die Datei wählen.';
      },
      bossReady: '✓ Boss-Planer, Karte und Run-Dashboard kennen dieses Spiel schon (Trainer und wilde Pokémon).',
      bossOpen: 'Boss-Planer öffnen',
      log: 'Spoiler-Log',
      // Seed und frühere Würfe
      seed: 'Seed', seedNote: 'Gemerkt unter „Frühere Würfe“ – damit lässt sich genau dieses Spiel jederzeit nochmal würfeln.',
      againTitle: 'Dein Spiel ist wieder da – genau wie damals!',
      playStepsAgain: function (f) {
        return [
          'Leg <code>' + f + '</code> dorthin, wo die alte Datei lag – mit genau diesem Namen.',
          'Starte sie wie gewohnt im Emulator. Name und Inhalt sind gleich wie früher – dein alter Spielstand passt also wieder, und es geht weiter, wo du warst.'
        ];
      },
      playStepsCxiAgain: function (f) {
        return [
          'Speichere <code>' + f + '</code> – das ist genau das Spiel von damals.',
          'In Citra bzw. Azahar starten (Doppelklick in der Spieleliste oder <i>Datei → Datei laden…</i>). Der Spielstand hängt am Spiel, nicht an der Datei – du spielst einfach weiter.'
        ];
      },
      histTitle: 'Frühere Würfe',
      histNote: 'Von jedem Wurf merkt sich die Seite Seed und Einstellungen (nicht die ROM). Mit derselben Original-ROM entsteht daraus genau dasselbe Spiel noch einmal – oder nur sein Spoiler-Log. Gemerkt werden die letzten 25 Würfe.',
      histAgain: 'Genau so nochmal würfeln', histLog: 'Spoiler-Log erzeugen', histLogSave: 'Spoiler-Log speichern',
      histForget: 'Vergessen', histForgetAsk: 'Diesen Wurf vergessen? Danach lässt er sich nicht mehr genau so würfeln.',
      histNeedRom: function (g) { return 'Dafür die Original-ROM von damals oben auswählen: ' + g + '.'; },
      histCurrent: 'gerade gewürfelt', histOpen: 'Anzeigen',
      histCode: 'Code kopieren', codeCopied: 'Kopiert ✓', codeManual: 'Kopier diesen Code und schick ihn deinem Freund:',
      histFrom: { code: 'aus Code', log: 'aus Spoiler-Log' },
      // Spiel teilen (share.js: Code, bps.js: Patch)
      shareTitle: 'Spiel teilen', shareSub: 'Gib einem Freund genau dein Spiel – oder hol dir seins', shareOpen: 'Anzeigen',
      shareNeedRom: 'Wähle zuerst oben in Schritt 1 deine Original-ROM – ohne sie geht es nicht.',
      shareCodeTitle: 'Mit Code',
      shareCodeText: 'Für Würfe von hier: Unter „Frühere Würfe“ steht bei jedem Wurf <b>Code kopieren</b>. Den Code schickst du deinem Freund, er fügt ihn hier ein und würfelt damit genau dein Spiel. Ein Spoiler-Log geht genauso – darin stehen Seed und Einstellungen auch.',
      shareCodePh: 'Code einfügen, z. B. PH1:pt-D:…', shareCodeGo: 'Mit diesem Code würfeln', shareLog: 'Spoiler-Log wählen',
      sharePatchTitle: 'Mit Patch',
      sharePatchText: 'Für jede gewürfelte .nds – auch ältere oder am PC gewürfelte: Wirf sie ein, daraus wird ein kleiner Patch (meist unter 1 MB) mit nur den Unterschieden zum Original. Dein Freund wirft den Patch hier ein und bekommt Byte für Byte dasselbe Spiel. Der Patch ist eine normale .bps-Datei.',
      sharePatchMake: 'Patch aus gewürfelter .nds erstellen', sharePatchApply: 'Patch (.bps) einwerfen',
      sharePatchOras: 'Patches gehen mit den DS-Spielen (Platin, HeartGold / SoulSilver). Bei Omega Rubin / Alpha Saphir nimm den Code.',
      shareNote: 'Dein Freund braucht dieselbe Original-ROM wie du – gleiches Spiel, gleiche Sprache.',
      patchReading: 'Dateien werden gelesen …', patchMaking: function (p) { return 'Patch wird erstellt … ' + p + ' %'; },
      patchMade: function (n, s) { return '„' + n + '“ ist fertig (' + s + ') – schick ihn deinem Freund.'; }, patchSave: 'Patch speichern',
      patchWrongGame: 'Diese .nds gehört nicht zu deiner Original-ROM oben (anderes Spiel oder andere Sprache).',
      patchSame: 'Diese .nds ist gar nicht gewürfelt – sie ist genau deine Original-ROM.',
      patchApplying: 'Spiel wird aus dem Patch erstellt …', patchApplied: 'Fertig – oben bei Schritt 3 kannst du das Spiel herunterladen.',
      patchBad: 'Das ist keine gültige Patch-Datei (.bps).',
      patchBadSource: 'Der Patch passt nicht zu deiner Original-ROM. Ihr braucht genau dieselbe Fassung (gleiches Spiel, gleiche Sprache).',
      patchError: 'Das hat nicht geklappt: ',
      codeOk: 'Code übernommen – das Spiel wird gewürfelt. Danach steht es auch unter „Frühere Würfe“.',
      logOk: 'Spoiler-Log übernommen – das Spiel wird gewürfelt. Danach steht es auch unter „Frühere Würfe“.',
      codeBad: 'Das ist kein gültiger Code. Er beginnt mit „PH1:“ – am besten ganz kopieren.',
      codeVersion: 'Das stammt von einer anderen Randomizer-Version – damit entsteht nicht dasselbe Spiel.',
      otherGame: function (g) { return 'Das gehört zu ' + g + '. Wähle oben diese Original-ROM.'; },
      otherRegion: function (g) { return 'Hinweis: Der Code stammt von ' + g + '. Mit einer anderen Sprachfassung wird das Spiel wahrscheinlich nicht genau gleich.'; },
      logBad: 'In dieser Datei stehen kein Seed und keine Einstellungen. Nimm das Spoiler-Log des Randomizers.',
      logVersion: function (v) { return 'Das Log stammt vom Randomizer ' + v + ' – hier läuft 4.6.1. Damit entsteht nicht dasselbe Spiel.'; },
      importTitle: { code: 'Fertig – genau das Spiel aus dem Code!', log: 'Fertig – genau das Spiel aus dem Spoiler-Log!', patch: 'Fertig – genau das Spiel aus dem Patch!' },
      importHint: 'Ist es dein eigenes, früheres Spiel? Gib der Datei ihren alten Namen – dann findet der Emulator auch deinen alten Spielstand.',
      histCount: function (n) { return n === 1 ? '1 Wurf gemerkt' : n + ' Würfe gemerkt'; },
      setTitle: 'Einstellungen',
      setOpen: 'Anpassen',
      footNote: 'Gewürfelt wird mit dem <a href="https://github.com/Ajarmar/universal-pokemon-randomizer-zx" target="_blank" rel="noopener">Universal Pokémon Randomizer ZX</a> 4.6.1 (GPL-3.0, <a href="https://github.com/Ajarmar/universal-pokemon-randomizer-zx/tree/v4.6.1" target="_blank" rel="noopener">Quellcode</a>), im Browser ausgeführt mit <a href="https://cheerpj.com/" target="_blank" rel="noopener">CheerpJ</a>. Deine ROM verlässt dein Gerät nicht.'
    },
    en: {
      title1: 'Rando', title2: 'mizer', gameBadge: 'Platinum', gameOrasBoth: 'Omega Ruby / Alpha Sapphire', gameHgssBoth: 'HeartGold / SoulSilver',
      subtitle: 'Lost? Roll yourself a new random Platinum, HeartGold / SoulSilver or Omega Ruby / Alpha Sapphire – right here in the browser. You pick what gets randomized first.',
      gameOras: { or: 'Omega Ruby', as: 'Alpha Sapphire' }, gameHgss: { hg: 'HeartGold', ss: 'SoulSilver' },
      s1Title: 'Choose the original game <small>(only once)</small>',
      dropTitle: 'Drop the original ROM here or tap',
      dropSub: 'The unmodified game file: Platinum or HeartGold / SoulSilver (.nds, about 128 MB) or Omega Ruby / Alpha Sapphire (.3ds/.cxi, decrypted, about 2 GB). It is only stored on this device – nothing is uploaded.',
      dropOther: 'Choose another ROM',
      romSaved: 'saved – no need to choose it again',
      romSession: 'only remembered until you close the page',
      romRemove: 'Remove',
      regions: { D: 'German', E: 'English (US)', P: 'English (Europe)', F: 'French', I: 'Italian', S: 'Spanish', J: 'Japanese', K: 'Korean' },
      romName: function (r) { return 'Pokémon Platinum' + (r ? ' (' + r + ')' : ''); },
      romNameOras: function (g) { return g === 'as' ? 'Pokémon Alpha Sapphire' : 'Pokémon Omega Ruby'; },
      romNameHgss: function (g, r) { return 'Pokémon ' + (g === 'hg' ? 'HeartGold' : 'SoulSilver') + (r ? ' (' + r + ')' : ''); },
      warnRandomized: 'This ROM is already randomized (starters other than Turtwig, Chimchar and Piplup). Better use the unmodified original ROM – otherwise it gets randomized twice.',
      warnRandomizedOras: 'This ROM is already randomized (starters other than Treecko, Torchic and Mudkip). Better use the unmodified original ROM – otherwise it gets randomized twice.',
      warnNotStored: 'The ROM could not be stored on this device (not enough space?). Randomizing still works – but next time you have to choose it again.',
      errNotPlatinum: 'This is neither Pokémon Platinum, HeartGold / SoulSilver nor Omega Ruby / Alpha Sapphire. Only these games work here.',
      errNotRom: 'This doesn\'t look like a matching ROM. Use the .nds file (Platinum, HeartGold / SoulSilver) or the .3ds/.cxi file (Omega Ruby / Alpha Sapphire).',
      errEncrypted: 'This 3DS ROM is encrypted. Like Citra, the randomizer needs a decrypted .3ds/.cxi.',
      errNoSw: 'The ROM does not fit into memory this way. Reload the page once – then its offline storage hands the ROM to the randomizer piece by piece – and roll again.',
      runHintOras: 'The first time, the randomizer has to load (needs internet, about 30 seconds). Rolling itself takes about 20 seconds – only a few MB of the ROM are read.',
      outName: 'File name', saveCxi: 'Save game (.cxi)', cxiInfo: function (gb) { return 'whole game, about ' + gb + ' GB'; },
      cxiBuilding: 'Putting the game together …', cxiSaving: function (pct) { return 'Saving the game … ' + pct + ' %'; },
      cxiSaved: function (n) { return '“' + n + '” is saved.'; }, cxiStarted: function (n) { return 'Download of “' + n + '” started (about 1.8 GB – this takes a moment).'; },
      errCxi: 'The game could not be saved: ', errCxiNew: 'The randomized game contains files the original does not have – it cannot be saved this way. Please roll again.',
      playStepsCxi: function (f) {
        return [
          'Save <code>' + f + '</code> – best in the folder of your ROM, then Citra shows it right in the game list. It is a whole, randomized game.',
          'Start <code>' + f + '</code> in Citra: double-click it in the game list (or <i>File → Load File…</i>).',
          '<b>Important:</b> the game uses the same save as the original. Back up your save (right-click → <i>Open Save Data Location</i>, copy the file <code>main</code>) and then delete it – otherwise you continue the old save.',
          'Begin a new adventure!'
        ];
      },
      playPhoneCxi: function (f) { return 'The file <code>' + f + '</code> ends up in “Download” (about 1.8 GB). In Citra or Azahar, add the “Download” folder as a games folder with <i>+</i> – then the game is in the list.'; },
      s2Title: 'Roll a new game',
      run: 'Roll a new game',
      runAgain: 'Roll again',
      runBusy: 'Rolling…',
      runHint: 'The first time, the randomizer has to load (needs internet, about 30 seconds). After that it only takes a few seconds.',
      runNeed: 'Nothing is chosen yet. Open "Settings" above and pick what should be randomized – or load a settings file (.rnqs) there.',
      runMobile: 'On a phone this needs a lot of memory. Close other apps and tabs first. If the page reloads or crashes halfway, there isn\'t enough memory – roll on a PC instead.',
      phase: { load: 'Loading the randomizer…', prepare: 'Preparing the game…', run: 'Randomizing Pokémon, trainers and items…', again: 'Randomizing your game exactly the same way again…', log: 'Creating the spoiler log (the game is randomized once more for it)…', finish: 'Almost done…' },
      errLoader: 'The randomizer could not be loaded. Are you connected to the internet? Reload the page and try again.',
      errRun: function (code) { return 'Randomizing failed (code ' + code + '). Is it really the original ROM?'; },
      errRunCustom: ' Maybe a combination of your settings doesn\'t work either – try fewer options.',
      errMemory: 'There is not enough memory for this. Close other tabs or roll on a PC.',
      errOther: 'Randomizing failed: ',
      details: 'Details',
      s3Title: 'Download and start over',
      playWait: 'Your new game will show up here.',
      playTitle: 'Your new game is ready!',
      starters: 'Show starters – spoiler!',
      download: 'Download game',
      playSteps: function (f) {
        return [
          'Open the downloaded file <code>' + f + '</code> with your emulator (for example drag it in).',
          'Start a <b>new game</b>. Because the file has a new name, the emulator automatically creates a fresh save – the old one stays with the old game.',
          'You can delete the old ROM and its save once you no longer need the old run.'
        ];
      },
      playPhone: function (f, android) {
        return android
          ? 'The file <code>' + f + '</code> ends up in the "Download" folder. <b>melonDS:</b> move it into your games folder – or add the "Download" folder once as a ROM folder in the melonDS settings, then every new game shows up by itself.'
          : 'The file <code>' + f + '</code> ends up in the Files app → Downloads. Add it to your emulator app from there – in <b>Delta</b>: + → Files → choose the file.';
      },
      bossReady: '✓ The boss planner, map and run dashboard already know this game (trainers and wild Pokémon).',
      bossOpen: 'Open Boss Planner',
      log: 'Spoiler log',
      seed: 'Seed', seedNote: 'Saved under “Earlier rolls” – so you can randomize exactly this game again at any time.',
      againTitle: 'Your game is back – exactly as before!',
      playStepsAgain: function (f) {
        return [
          'Put <code>' + f + '</code> where the old file was – with exactly this name.',
          'Start it in your emulator as usual. Name and content are the same as before, so your old save fits again and you carry on where you left off.'
        ];
      },
      playStepsCxiAgain: function (f) {
        return [
          'Save <code>' + f + '</code> – it is exactly the game from back then.',
          'Start it in Citra or Azahar (double-click in the game list or <i>File → Load File…</i>). The save belongs to the game, not the file – just keep playing.'
        ];
      },
      histTitle: 'Earlier rolls',
      histNote: 'For every roll the page remembers seed and settings (not the ROM). With the same original ROM this gives exactly the same game again – or just its spoiler log. The last 25 rolls are kept.',
      histAgain: 'Randomize exactly like this again', histLog: 'Create spoiler log', histLogSave: 'Save spoiler log',
      histForget: 'Forget', histForgetAsk: 'Forget this roll? It can no longer be recreated exactly afterwards.',
      histNeedRom: function (g) { return 'For this, select the original ROM from back then above: ' + g + '.'; },
      histCurrent: 'just rolled', histOpen: 'Show',
      histCode: 'Copy code', codeCopied: 'Copied ✓', codeManual: 'Copy this code and send it to your friend:',
      histFrom: { code: 'from code', log: 'from spoiler log' },
      shareTitle: 'Share a game', shareSub: 'Give a friend exactly your game – or get theirs', shareOpen: 'Show',
      shareNeedRom: 'First select your original ROM above in step 1 – it doesn\'t work without it.',
      shareCodeTitle: 'With a code',
      shareCodeText: 'For rolls made here: under “Earlier rolls” every roll has <b>Copy code</b>. Send the code to your friend; they paste it here and roll exactly your game. A spoiler log works the same way – it contains seed and settings too.',
      shareCodePh: 'Paste a code, e.g. PH1:pt-D:…', shareCodeGo: 'Roll with this code', shareLog: 'Choose spoiler log',
      sharePatchTitle: 'With a patch',
      sharePatchText: 'For any randomized .nds – also older ones or ones randomized on the PC: drop it in and it becomes a small patch (usually under 1 MB) with only the differences to the original. Your friend drops the patch in here and gets exactly the same game, byte for byte. The patch is a normal .bps file.',
      sharePatchMake: 'Create patch from randomized .nds', sharePatchApply: 'Drop in patch (.bps)',
      sharePatchOras: 'Patches work with the DS games (Platinum, HeartGold / SoulSilver). For Omega Ruby / Alpha Sapphire use the code.',
      shareNote: 'Your friend needs the same original ROM as you – same game, same language.',
      patchReading: 'Reading files …', patchMaking: function (p) { return 'Creating patch … ' + p + ' %'; },
      patchMade: function (n, s) { return '“' + n + '” is ready (' + s + ') – send it to your friend.'; }, patchSave: 'Save patch',
      patchWrongGame: 'This .nds does not belong to your original ROM above (other game or other language).',
      patchSame: 'This .nds is not randomized at all – it is exactly your original ROM.',
      patchApplying: 'Creating the game from the patch …', patchApplied: 'Done – download the game above in step 3.',
      patchBad: 'This is not a valid patch file (.bps).',
      patchBadSource: 'The patch does not fit your original ROM. You both need exactly the same version (same game, same language).',
      patchError: 'That didn\'t work: ',
      codeOk: 'Code accepted – the game is being randomized. Afterwards it is listed under “Earlier rolls” too.',
      logOk: 'Spoiler log accepted – the game is being randomized. Afterwards it is listed under “Earlier rolls” too.',
      codeBad: 'This is not a valid code. It starts with “PH1:” – best copy it completely.',
      codeVersion: 'This comes from another Randomizer version – it would not give the same game.',
      otherGame: function (g) { return 'This belongs to ' + g + '. Select that original ROM above.'; },
      otherRegion: function (g) { return 'Note: the code comes from ' + g + '. With another language version the game is probably not exactly the same.'; },
      logBad: 'This file contains no seed and settings. Use the Randomizer\'s spoiler log.',
      logVersion: function (v) { return 'The log comes from Randomizer ' + v + ' – this page runs 4.6.1. That would not give the same game.'; },
      importTitle: { code: 'Done – exactly the game from the code!', log: 'Done – exactly the game from the spoiler log!', patch: 'Done – exactly the game from the patch!' },
      importHint: 'Is it your own earlier game? Give the file its old name – then the emulator finds your old save too.',
      histCount: function (n) { return n === 1 ? '1 roll saved' : n + ' rolls saved'; },
      setTitle: 'Settings',
      setOpen: 'Customize',
      footNote: 'Randomized with the <a href="https://github.com/Ajarmar/universal-pokemon-randomizer-zx" target="_blank" rel="noopener">Universal Pokémon Randomizer ZX</a> 4.6.1 (GPL-3.0, <a href="https://github.com/Ajarmar/universal-pokemon-randomizer-zx/tree/v4.6.1" target="_blank" rel="noopener">source code</a>), running in the browser with <a href="https://cheerpj.com/" target="_blank" rel="noopener">CheerpJ</a>. Your ROM never leaves your device.'
    }
  };

  let lang = 'de';
  try { lang = localStorage.getItem('hub-lang') === 'en' ? 'en' : 'de'; } catch (e) {}
  const state = {
    rom: null,          // { name, size, code, starters, file, stored }
    romVersion: 0,
    romError: '',
    phase: null,        // load | prepare | run | again | log | finish
    started: 0,
    runError: null,     // { text, details }
    result: null,       // { url, logUrl, fileName, size, starters, boss, seed, again, entry }
    logs: {},           // Spoiler-Logs aus „Frühere Würfe“: Eintrags-ID → Blob-URL
    logBusy: null,      // ID des Eintrags, für den gerade das Log entsteht
    share: { code: null, patch: null, url: null },   // Meldungen bei „Spiel teilen“, zuletzt erstellter Patch
    shareBusy: false
  };

  const $ = id => document.getElementById(id);
  const L = () => I18N[lang];
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const mb = n => Math.round(n / 1048576) + ' MB';

  /* ── Speicher auf dem Gerät ────────────────────────────────────── */
  const Store = (() => {
    let dbp = null;
    function db() {
      if (!dbp) {
        dbp = new Promise((res, rej) => {
          if (!window.indexedDB) { rej(new Error('idb')); return; }
          const r = indexedDB.open('pokehub-randomizer', 1);
          r.onupgradeneeded = () => r.result.createObjectStore('kv');
          r.onsuccess = () => res(r.result);
          r.onerror = () => rej(r.error);
        });
      }
      return dbp;
    }
    function run(mode, fn) {
      return db().then(d => new Promise((res, rej) => {
        const t = d.transaction('kv', mode);
        const req = fn(t.objectStore('kv'));
        t.oncomplete = () => res(req && req.result);
        t.onerror = t.onabort = () => rej(t.error);
      }));
    }
    return {
      get: k => run('readonly', s => s.get(k)),
      put: (k, v) => run('readwrite', s => s.put(v, k)),
      del: k => run('readwrite', s => s.delete(k)).catch(() => {})
    };
  })();

  // Für welches Spiel gelten die Einstellungen? Das der geladenen ROM – ohne ROM das im Hub gewählte Spiel.
  // romName = Name der ROM im Randomizer (steht in der .rnqs-Datei), label = Name zum Anzeigen
  const PT_ROM_NAMES = { D: 'G', E: 'U', F: 'F', S: 'S', I: 'I', J: 'J', K: 'K' };
  const HGSS_ROM_NAMES = { D: 'G', E: 'U', P: 'E', F: 'F', S: 'S', I: 'I', J: 'J', K: 'K' };
  function gameCtx() {
    const rom = state.rom, l = L();
    if (rom && rom.kind === 'oras') {
      return { game: 'oras', english: false, code: '', romName: rom.game === 'as' ? 'Pokemon Alpha Sapphire' : 'Pokemon Omega Ruby', label: l.gameOras[rom.game] || l.gameOras.or };
    }
    if (rom && rom.kind === 'hgss') {
      const code = rom.code || '', region = HGSS_ROM_NAMES[code.charAt(3)];
      const name = rom.game === 'hg' ? 'HeartGold' : 'SoulSilver';
      return { game: 'hgss', english: /^IP[KG][EP]$/.test(code), code: code, romName: region ? 'Pokemon ' + name + ' (' + region + ')' : '', label: l.gameHgss[rom.game] || l.gameHgssBoth };
    }
    if (rom) {
      const code = rom.code || '', region = PT_ROM_NAMES[code.charAt(3)];
      return { game: 'pt', english: /^CPU[EP]$/.test(code), code: code, romName: region ? 'Pokemon Platinum (' + region + ')' : '', label: l.gameBadge };
    }
    const hub = window.PokeHubGame && window.PokeHubGame.get();
    if (hub === 'heartgold-soulsilver') return { game: 'hgss', english: false, code: '', label: l.gameHgssBoth };
    return hub === 'omega-rot-alpha-saphir' ? { game: 'oras', english: false, code: '', label: l.gameOrasBoth } : { game: 'pt', english: false, code: '', label: l.gameBadge };
  }

  // Einstellungen zum Anklicken (editor.js): je Spiel andere Optionen und eine eigene Auswahl
  const editor = RandoEditor.create({
    lang: () => lang,
    ctx: gameCtx,
    onChange: () => render()
  });
  // Einstellungen aufklappen und zeigen (wenn noch nichts gewählt ist)
  function showSettings(scroll) {
    $('rs').open = true;
    if (scroll) $('rs').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  // Randomisieren läuft: pwa.js lädt eine neue Version dann noch nicht
  window.PokeHubBusy = () => !!state.phase || !!state.shareBusy;

  /* ── Original-ROM ──────────────────────────────────────────────── */
  // 3DS-ROM? (NCSD = .3ds/.cci, NCCH = .cxi)
  async function is3ds(file) {
    const h = new Uint8Array(await file.slice(0x100, 0x104).arrayBuffer());
    const m = String.fromCharCode.apply(null, h);
    return m === 'NCSD' || m === 'NCCH';
  }
  async function handleRom(file) {
    state.romError = '';
    let info;
    if (await is3ds(file).catch(() => false)) { handleRomOras(file); return; }
    try {
      if (file.size < 1048576 || file.size > 512 * 1048576) throw new Error('size');   // DS-ROMs: 1–512 MB
      // HeartGold (IPK…) / SoulSilver (IPG…): Spielcode im Kopf der ROM; die Starter stehen erst im Spoiler-Log
      const code = String.fromCharCode.apply(null, new Uint8Array(await file.slice(0x0C, 0x10).arrayBuffer()));
      if (/^IP[KG][A-Z]$/.test(code)) {
        await keepRom({ name: file.name, size: file.size, kind: 'hgss', game: code.charAt(2) === 'K' ? 'hg' : 'ss', code: code, starters: null, file: file });
        return;
      }
      info = await Rando.readRomFile(file, [], [], []);
    } catch (e) {
      state.romError = e && e.message === 'notPlatinum' ? L().errNotPlatinum : L().errNotRom;
      render();
      return;
    }
    const rom = { name: file.name, size: file.size, code: info.code, starters: info.starters, file: file };
    await keepRom(rom);
  }
  // Omega Rubin / Alpha Saphir: Spiel und Starter aus der ROM (liest nur ein paar KB)
  async function handleRomOras(file) {
    let rom;
    try {
      const r = await OrasRom.openFiles([file]);
      if (!r.game) throw new Error('notPlatinum');
      const starters = await r.file(OrasRom.FILES.field).then(OrasRom._internal.startersFrom).catch(() => null);
      rom = { name: file.name, size: file.size, kind: 'oras', game: r.game, titleId: r.titleId, starters: starters, file: file };
    } catch (e) {
      const m = e && e.message;
      state.romError = m === 'encrypted' ? L().errEncrypted : m === 'notPlatinum' ? L().errNotPlatinum : L().errNotRom;
      render();
      return;
    }
    await keepRom(rom);
  }
  async function keepRom(rom) {
    rom.id = await romId(rom).catch(() => '');
    try {
      await Store.put('rom', rom);
      rom.stored = true;
    } catch (e) {
      rom.stored = false;
    }
    state.rom = rom;
    state.romVersion++;
    render();
    editor.render();
    if (editor.isEmpty()) showSettings(false);
  }

  // Welche Original-ROM? Gleiches Spiel, gleiche Sprache und gleiche Fassung – nur damit wird ein Wurf wieder gleich
  async function romId(rom) {
    if (rom.kind === 'oras') return 'oras-' + rom.game + '-' + (rom.titleId || '');
    const h = new Uint8Array(await rom.file.slice(0, 0x160).arrayBuffer());
    return (rom.kind || 'pt') + '-' + (rom.code || '') + '-' + h[0x1E] + '-' + (h[0x15E] | (h[0x15F] << 8)).toString(16);
  }

  /* ── Frühere Würfe ─────────────────────────────────────────────── */
  // [{ id, at, rom: romId, game: 'pt' | 'hg' | 'ss' | 'or' | 'as', region, file, seed, rnqs: Base64 }], neueste zuerst
  function history() {
    try {
      const h = JSON.parse(localStorage.getItem(HIST_KEY) || '[]');
      return Array.isArray(h) ? h.filter(e => e && e.id && /^-?\d+$/.test(e.seed) && e.rnqs && e.rom) : [];
    } catch (e) { return []; }
  }
  function saveHistory(h) {
    try { localStorage.setItem(HIST_KEY, JSON.stringify(h.slice(0, HIST_MAX))); }
    catch (e) { window.PokeHubStorageWarning?.(true); }
  }
  const toB64 = u8 => { let t = ''; for (let i = 0; i < u8.length; i++) t += String.fromCharCode(u8[i]); return btoa(t); };
  const fromB64 = b => Uint8Array.from(atob(b), c => c.charCodeAt(0));
  function remember(rom, seed, settings, fileName) {
    const e = { id: newId(), at: Date.now(), rom: rom.id,
      game: rom.kind === 'oras' || rom.kind === 'hgss' ? rom.game : 'pt', region: rom.code ? rom.code.charAt(3) : '', file: fileName, seed: seed, rnqs: toB64(settings) };
    saveHistory([e].concat(history()));
    return e;
  }
  // Heißt schon ein früherer Wurf so (zweimal in derselben Minute gewürfelt)? Dann mit -2, -3 … – sonst würde der
  // Emulator beide Spiele für dasselbe halten
  function freeName(name) {
    const used = new Set(history().map(e => e.file));
    if (!used.has(name)) return name;
    const m = /^(.*?)(\.[a-z0-9]+)$/i.exec(name), base = m ? m[1] : name, ext = m ? m[2] : '';
    for (let i = 2; ; i++) if (!used.has(base + '-' + i + ext)) return base + '-' + i + ext;
  }
  const histGame = e => gameLabel(e.game, e.region);
  function gameLabel(game, region) {
    const l = L(), r = l.regions[region] || '';
    if (game === 'hg' || game === 'ss') return l.romNameHgss(game, r);
    return game === 'pt' ? l.romName(r) : l.romNameOras(game);
  }
  // Seed aus dem Spoiler-Log („Random Seed: 1234…“) – als Text, eine Java-long-Zahl passt nicht in eine JS-Zahl
  async function seedOf(log) {
    if (!log) return null;
    const m = /Random Seed:\s*(-?\d+)/.exec(await log.slice(0, 4096).text());
    return m ? m[1] : null;
  }

  // Starter aus dem Spoiler-Log („Set starter 1 to KRAMURX“, Namen aus der ROM, also in ihrer Sprache)
  async function startersOfLog(log) {
    if (!log) return null;
    const txt = await log.slice(0, 2 * 1048576).text(), out = [];
    const norm = s => String(s || '').toUpperCase().replace(/[^A-Z0-9ÄÖÜ♀♂]/g, '');
    const ids = {};
    ['de', 'en'].forEach(k => D.text[k].species.forEach((n, i) => { if (i && i <= 493 && !ids[norm(n)]) ids[norm(n)] = i; }));
    const re = /Set starter (\d) to ([^\r\n]+)/g;
    let m;
    while ((m = re.exec(txt)) && out.length < 3) out[+m[1] - 1] = ids[norm(m[2])] || 0;
    return out.length === 3 && out.every(Boolean) ? out : null;
  }

  function isRandomized(rom) {
    if (rom.kind === 'hgss') return false;                     // Starter stehen erst im Log
    const orig = rom.kind === 'oras' ? ORAS_STARTERS : ORIGINAL_STARTERS;
    return !!rom.starters && rom.starters.some((s, i) => s !== orig[i]);
  }

  /* ── CheerpJ ───────────────────────────────────────────────────── */
  let javaReady = null, strRom = null, strRomVersion = -1, strCount = 0, jlib = null;

  function loadScript(src) {
    return new Promise((res, rej) => {
      const s = document.createElement('script');
      s.src = src;
      s.onload = res;
      s.onerror = () => rej(new Error('loader'));
      document.head.appendChild(s);
    });
  }
  function java() {
    if (!javaReady) {
      javaReady = (window.cheerpjInit ? Promise.resolve() : loadScript(CJ_LOADER))
        .then(() => window.cheerpjInit({ version: 8, status: 'none' }))
        .catch(e => { javaReady = null; throw e && e.message === 'loader' ? e : new Error('loader'); });
    }
    return javaReady;
  }
  // Dateien im Browser-Speicher von CheerpJ löschen (über java.io.File)
  async function deleteFiles(paths) {
    try {
      if (!jlib) jlib = await window.cheerpjRunLibrary('');
      const JFile = await jlib.java.io.File;
      for (const p of paths) await (await new JFile(p)).delete();
    } catch (e) { /* nicht schlimm */ }
  }
  // Alle Dateien unter einem Ordner (Pfade), Ordner zuerst ausgeklappt
  async function listTree(dir) {
    if (!jlib) jlib = await window.cheerpjRunLibrary('');
    const JFile = await jlib.java.io.File, out = [], dirs = [];
    async function walk(p) {
      const kids = await (await new JFile(p)).listFiles();
      if (!kids) return;
      for (let i = 0; i < kids.length; i++) {
        const path = await kids[i].getPath();
        if (await kids[i].isDirectory()) { dirs.push(path); await walk(path); } else out.push(path);
      }
    }
    await walk(dir);
    return { files: out, dirs: dirs };
  }
  async function deleteTree(dir) {
    try {
      const t = await listTree(dir);
      await deleteFiles(t.files.concat(t.dirs.reverse(), [dir]));
    } catch (e) { /* nicht schlimm */ }
  }
  // Die ROM an den Service Worker geben (der liefert sie CheerpJ stückweise); false = kein Service Worker aktiv
  function handRomToWorker(file) {
    const sw = navigator.serviceWorker && navigator.serviceWorker.controller;
    if (!sw) return Promise.resolve(false);
    return new Promise(resolve => {
      const ch = new MessageChannel();
      const t = setTimeout(() => resolve(false), 5000);
      ch.port1.onmessage = e => { clearTimeout(t); resolve(!!(e.data && e.data.ok)); };
      sw.postMessage({ type: 'rando-rom', file: file }, [ch.port2]);
    });
  }
  // Was Java in die Konsole schreibt, für die Fehler-Details mitschneiden
  function captureConsole(lines) {
    const orig = {};
    ['log', 'warn', 'error'].forEach(k => {
      orig[k] = console[k];
      console[k] = function () {
        lines.push(Array.prototype.map.call(arguments, String).join(' '));
        if (lines.length > 60) lines.shift();
        return orig[k].apply(console, arguments);
      };
    });
    return () => Object.keys(orig).forEach(k => { console[k] = orig[k]; });
  }

  function outName(rom) {
    const d = new Date(), p = n => String(n).padStart(2, '0');
    const stamp = d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) + '-' + p(d.getHours()) + p(d.getMinutes());
    if (rom && rom.kind === 'oras') return (rom.game === 'as' ? 'AlphaSaphir' : 'OmegaRubin') + '-Random-' + stamp + '.cxi';
    if (rom && rom.kind === 'hgss') return (rom.game === 'hg' ? 'HeartGold' : 'SoulSilver') + '-Random-' + stamp + '.nds';
    return 'Platin-Random-' + stamp + '.nds';
  }

  let timer = null;
  function setPhase(p) {
    state.phase = p;
    if (p && !timer) {
      state.started = Date.now();
      timer = setInterval(renderTime, 500);
    } else if (!p && timer) {
      clearInterval(timer);
      timer = null;
    }
    render();
  }
  function renderTime() {
    $('run-time').textContent = state.phase ? Math.floor((Date.now() - state.started) / 1000) + ' s' : '';
    updateScene();
  }

  // Spielhalle hinter der Karte (slots.js): Automat zeigt ROM, Würfeln und Ergebnis, der Hebel würfelt
  function updateScene() {
    if (!window.SlotScene) return;
    const l = L(), r = state.result;
    window.SlotScene.update({
      rom: !!state.rom,
      busy: !!state.phase,
      phase: state.phase ? l.phase[state.phase] : '',
      secs: state.phase ? $('run-time').textContent : '',
      error: !!state.runError,
      result: r ? { url: r.url, fileName: r.fileName, size: mb(r.size), boss: r.boss, starters: r.starters } : null,
      roll: () => (state.rom && !state.phase && editor.isEmpty() ? showSettings(true) : $('run').click()),
      pick: () => $('rom-input').click(),
    });
  }

  function clearResult() {
    const r = state.result;
    if (r) { if (r.url) URL.revokeObjectURL(r.url); if (r.logUrl) URL.revokeObjectURL(r.logUrl); if (r.cxiUrl) URL.revokeObjectURL(r.cxiUrl); }
    state.result = null;
    state.cxi = null;
  }

  /* ── Ganzes Spiel (.cxi): ROM + Mod, zusammengesetzt aus Stücken der ROM-Datei (cxi-build.js) ── */
  // Dateiname ohne Endung, ohne Zeichen, die Windows/Android nicht mögen
  function cleanName(s) {
    const n = String(s || '').replace(/\.(cxi|3ds)$/i, '').replace(/[\\/:*?"<>|\u0000-\u001f]+/g, '').trim().slice(0, 120);
    return n || outName(state.rom).replace(/\.cxi$/, '');
  }
  function setCxiStatus(text, isError) {
    state.cxi = { text: text, error: !!isError };
    const el = $('cxi-status');
    if (el) { el.hidden = !text; el.textContent = text; el.classList.toggle('msg-error', !!isError); }
  }
  async function saveCxi() {
    const r = state.result, l = L();
    if (!r || !r.mod || (state.cxi && state.cxi.busy)) return;
    const file = state.rom.file, name = cleanName(state.outName) + '.cxi';
    // Dialog zuerst (braucht den Klick als Auslöser), dann zusammensetzen
    let handle = null;
    if (window.showSaveFilePicker && !PHONE) {
      try {
        handle = await window.showSaveFilePicker({ suggestedName: name, id: 'pokehub-cxi',
          types: [{ description: '3DS-Spiel (.cxi)', accept: { 'application/octet-stream': ['.cxi'] } }] });
      } catch (e) {
        if (e && e.name === 'AbortError') return;
        handle = null;                                           // z. B. Ordner gesperrt: als Download
      }
    }
    state.cxi = { busy: true };
    setCxiStatus(l.cxiBuilding);
    state.cxi.busy = true;
    try {
      const mods = { code: null, files: {} };
      for (const e of r.mod) {
        const d = new Uint8Array(await e.blob.arrayBuffer());
        if (e.name === 'code.bin') mods.code = d;
        else if (e.name.startsWith('romfs/')) mods.files[e.name.slice(6)] = d;
      }
      const plan = await CxiBuild.build((s, e) => file.slice(s, e).arrayBuffer().then(b => new Uint8Array(b)), mods);
      const blob = new Blob(plan.parts.map(x => (x instanceof Uint8Array ? x : file.slice(x.start, x.end))), { type: 'application/octet-stream' });
      if (handle) {
        const w = await handle.createWritable(), rd = blob.stream().getReader();
        let done = 0, shown = -1;
        for (;;) {
          const c = await rd.read();
          if (c.done) break;
          await w.write(c.value);
          done += c.value.length;
          const pct = Math.floor(done * 100 / blob.size);
          if (pct !== shown) { shown = pct; setCxiStatus(l.cxiSaving(pct)); state.cxi.busy = true; }
        }
        await w.close();
        setCxiStatus(l.cxiSaved(handle.name || name));
      } else {
        if (r.cxiUrl) URL.revokeObjectURL(r.cxiUrl);
        r.cxiUrl = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = r.cxiUrl; a.download = name;
        document.body.appendChild(a); a.click(); a.remove();
        setCxiStatus(l.cxiStarted(name));
      }
    } catch (e) {
      const m = e && e.message || '';
      setCxiStatus(/^newFile:/.test(m) ? l.errCxiNew : l.errCxi + (m || e), true);
    }
  }

  // Ein Wurf. job: { settings: .rnqs-Bytes, seed: Zahl als Text (null = zufällig), again: Eintrag aus „Frühere Würfe“
  // (genau so nochmal), logOnly: nur das Spoiler-Log dieses Eintrags (die ROM wird dafür gewürfelt und verworfen) }.
  // Ohne job (Knopf „Würfeln“): die gewählten Einstellungen, zufälliger Seed.
  async function run(job) {
    if (!state.rom || state.phase) return;
    if (!job || !job.settings) {
      if (editor.isEmpty()) return;
      job = { settings: await editor.file(), seed: null };
    }
    if (state.rom.kind === 'oras') { runOras(job); return; }
    state.runError = null;
    if (!job.logOnly) clearResult();
    else state.logBusy = job.again.id;
    const lines = [];
    const restore = captureConsole(lines);
    setPhase(javaReady ? 'prepare' : 'load');
    try {
      await java();
      setPhase('prepare');
      if (strRomVersion !== state.romVersion) {
        strRom = '/str/rom' + state.romVersion + '.nds';
        window.cheerpOSAddStringFile(strRom, new Uint8Array(await state.rom.file.arrayBuffer()));
        strRomVersion = state.romVersion;
      }
      const setPath = '/str/settings' + (++strCount) + '.rnqs';
      window.cheerpOSAddStringFile(setPath, job.settings);
      await deleteFiles([OUT, OUT + '.log']);

      setPhase(job.logOnly ? 'log' : job.again ? 'again' : 'run');
      const code = await window.cheerpjRunMain(MAIN_CLASS, CLASSPATH, '-s', setPath, '-i', strRom, '-o', OUT, '-l', ...(job.seed ? ['-seed', job.seed] : []));

      setPhase('finish');
      let rom = null, log = null;
      try { rom = await window.cjFileBlob(OUT); } catch (e) { /* keine Ausgabe */ }
      if (code !== 0 || !rom || rom.size < 1048576) throw Object.assign(new Error('run'), { code: code });
      try { log = await window.cjFileBlob(OUT + '.log'); } catch (e) { /* ohne Log */ }
      // cjFileBlob liefert die Daten schon als eigene Kopie – die Dateien im Browser-Speicher können weg
      await deleteFiles([OUT, OUT + '.log']);
      if (job.logOnly) { keepLog(job.again, log); return; }

      const seed = job.seed || await seedOf(log);
      const fileName = job.again ? job.again.file : freeName(outName(state.rom));
      const info = state.rom.kind === 'hgss' ? { starters: await startersOfLog(log), boss: false } : await readTeams(rom, fileName, seed);
      state.result = {
        // Eigener Dateityp, sonst hängt z. B. Samsung Internet „.txt“ an den Namen (slice kopiert nichts)
        url: URL.createObjectURL(rom.slice(0, rom.size, 'application/x-nintendo-ds-rom')),
        logUrl: log ? URL.createObjectURL(log) : null,
        fileName: fileName,
        size: rom.size,
        starters: info.starters,
        boss: info.boss,
        seed: seed,
        again: !!job.again && !job.imported,
        imported: job.imported || null,
        hgss: state.rom.kind === 'hgss',
        entry: job.again ? job.again.id : seed ? remember(state.rom, seed, job.settings, fileName).id : null
      };
    } catch (e) {
      const l = L(), msg = e && e.message;
      let text;
      if (msg === 'loader') text = l.errLoader;
      else if (msg === 'run') text = l.errRun(e.code) + l.errRunCustom;
      else if (e instanceof RangeError || /memory|allocation/i.test(msg || '')) text = l.errMemory;
      else text = l.errOther + msg;
      state.runError = { text: text, details: lines.slice(-12).join('\n') };
    } finally {
      restore();
      state.logBusy = null;
      setPhase(null);
    }
  }

  // Omega Rubin / Alpha Saphir: ROM über den Service Worker, Ausgabe: nur die geänderten Dateien (→ ganzes Spiel über cxi-build.js)
  async function runOras(job) {
    state.runError = null;
    if (!job.logOnly) clearResult();
    else state.logBusy = job.again.id;
    const lines = [];
    const restore = captureConsole(lines);
    let inMemory = false;
    setPhase(javaReady ? 'prepare' : 'load');
    try {
      const viaWorker = await handRomToWorker(state.rom.file);
      await java();
      setPhase('prepare');
      let input;
      if (viaWorker) input = '/app' + decodeURIComponent(new URL('__rom/rom-' + state.romVersion + '-' + Date.now() + '.cxi', location.href).pathname);
      else {
        // Ohne Service Worker (z. B. beim Entwickeln auf localhost): die Spiel-Partition ganz in den Speicher (~1,8 GB)
        inMemory = true;
        if (strRomVersion !== state.romVersion) {
          const part = await romPart(state.rom.file);
          strRom = '/str/rom' + state.romVersion + '.cxi';
          window.cheerpOSAddStringFile(strRom, new Uint8Array(await state.rom.file.slice(part.start, part.start + part.size).arrayBuffer()));
          strRomVersion = state.romVersion;
        }
        input = strRom;
      }
      const setPath = '/str/settings' + (++strCount) + '.rnqs';
      window.cheerpOSAddStringFile(setPath, job.settings);
      await deleteTree(ORAS_OUT);
      await deleteFiles([ORAS_OUT + '.log']);

      setPhase(job.logOnly ? 'log' : job.again ? 'again' : 'run');
      const code = await window.cheerpjRunMain(MAIN_CLASS, CLASSPATH, '-s', setPath, '-i', input, '-o', ORAS_OUT, '-d', '-l', ...(job.seed ? ['-seed', job.seed] : []));

      setPhase('finish');
      const tree = await listTree(ORAS_OUT).catch(() => ({ files: [], dirs: [] }));
      if (code !== 0 || !tree.files.length) throw Object.assign(new Error('run'), { code: code });
      // Pfade unter dem Ordner mit der Title-ID: romfs/…, code.bin
      const entries = [];
      for (const f of tree.files) entries.push({ name: f.slice(ORAS_OUT.length + 1).replace(/^[0-9A-Fa-f]{16}\//, ''), blob: await window.cjFileBlob(f) });
      let log = null;
      try { log = await window.cjFileBlob(ORAS_OUT + '.log'); } catch (e) { /* ohne Log */ }
      await deleteTree(ORAS_OUT);
      await deleteFiles([ORAS_OUT + '.log']);
      if (job.logOnly) { keepLog(job.again, log); return; }

      const seed = job.seed || await seedOf(log);
      const fileName = job.again ? job.again.file : freeName(outName(state.rom));
      const info = await readTeamsOras(entries, fileName, seed);
      const part = await romPart(state.rom.file);
      state.outName = fileName.replace(/\.cxi$/, '');
      state.result = {
        url: null, logUrl: log ? URL.createObjectURL(log) : null,
        fileName: fileName, size: part.size, starters: info.starters, boss: info.boss, oras: true, titleId: state.rom.titleId,
        mod: entries, gameSize: part.size, seed: seed, again: !!job.again && !job.imported, imported: job.imported || null,
        entry: job.again ? job.again.id : seed ? remember(state.rom, seed, job.settings, fileName).id : null
      };
    } catch (e) {
      const l = L(), msg = e && e.message;
      let text;
      if (msg === 'loader') text = l.errLoader;
      else if (msg === 'run') text = l.errRun(e.code) + l.errRunCustom;
      else if (e instanceof RangeError || /memory|allocation/i.test(msg || '')) text = inMemory ? l.errNoSw : l.errMemory;
      else text = l.errOther + msg;
      state.runError = { text: text, details: lines.slice(-12).join('\n') };
    } finally {
      restore();
      state.logBusy = null;
      setPhase(null);
    }
  }
  // Spoiler-Log eines früheren Wurfs: merken (Link im Eintrag) und gleich herunterladen
  function keepLog(entry, log) {
    if (!log) throw Object.assign(new Error('run'), { code: 'log' });
    if (state.logs[entry.id]) URL.revokeObjectURL(state.logs[entry.id]);
    state.logs[entry.id] = URL.createObjectURL(log);
    const a = document.createElement('a');
    a.href = state.logs[entry.id];
    a.download = logName(entry.file);
    document.body.appendChild(a); a.click(); a.remove();
  }
  const logName = f => String(f).replace(/\.(nds|cxi)$/i, '') + '-Log.txt';
  // Früheren Wurf genau so nochmal (logOnly = nur sein Spoiler-Log)
  function runEntry(id, logOnly) {
    const e = history().find(x => x.id === id);
    if (!e || !state.rom || state.rom.id !== e.rom || state.phase) return;
    run({ settings: fromB64(e.rnqs), seed: e.seed, again: e, logOnly: !!logOnly });
  }

  /* ── Spiel teilen: Code (share.js) und Patch (bps.js, im Hintergrund über bps-worker.js) ── */
  const Share = window.RandoShare;
  const romGame = rom => (!rom ? '' : rom.kind === 'oras' || rom.kind === 'hgss' ? rom.game : 'pt');
  const kb = n => (n < 1048576 ? Math.max(1, Math.round(n / 1024)) + ' KB' : (Math.round(n / 104857.6) / 10).toLocaleString(lang === 'en' ? 'en' : 'de') + ' MB');
  const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  function shareMsg(kind, text, isError, link) {
    state.share[kind] = text ? { text: text, error: !!isError, link: link || null } : null;
    renderShare();
  }
  // Code eines früheren Wurfs in die Zwischenablage (sonst zum Abschreiben anzeigen)
  function copyCode(id, btn) {
    const e = history().find(x => x.id === id), l = L();
    if (!e) return;
    const text = Share.code(e, fromB64(e.rnqs));
    const done = () => { if (btn) { btn.textContent = l.codeCopied; setTimeout(() => { btn.textContent = l.histCode; }, 1800); } };
    const ask = () => window.prompt(l.codeManual, text);
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done, ask);
    else ask();
  }
  // Seed + Einstellungen aus einem Code oder Spoiler-Log: als Eintrag merken und gleich würfeln
  function importRoll(x, from) {
    const l = L(), rom = state.rom;
    if (!rom) { shareMsg('code', l.shareNeedRom, true); return; }
    const g = romGame(rom), region = rom.code ? rom.code.charAt(3) : '';
    if (x.game && x.game !== g) { shareMsg('code', l.otherGame(gameLabel(x.game, x.region)), true); return; }
    const b64 = toB64(x.rnqs);
    let e = history().find(h => h.rom === rom.id && h.seed === x.seed && h.rnqs === b64);
    if (!e) {
      const base = outName(rom).replace(/-Random-.*$/, ''), ext = rom.kind === 'oras' ? '.cxi' : '.nds';
      e = { id: newId(), at: Date.now(), rom: rom.id, game: g, region: region, file: freeName(base + '-Seed-' + x.seed + ext), seed: x.seed, rnqs: b64, from: from };
      saveHistory([e].concat(history()));
    }
    const warn = x.region && region && x.region !== region ? l.otherRegion(gameLabel(x.game, x.region)) + ' ' : '';
    shareMsg('code', warn + (from === 'log' ? l.logOk : l.codeOk), false);
    run({ settings: x.rnqs, seed: x.seed, again: e, imported: from });
  }
  function codeError(e) {
    const l = L(), m = e && e.message;
    return m === 'version' ? l.codeVersion : m === 'logVersion' ? l.logVersion(e.version) : null;
  }

  // Patch im Hintergrund (ohne Worker zur Not hier)
  function bpsJob(msg, onProgress) {
    return new Promise((resolve, reject) => {
      let w = null;
      try { w = new Worker('bps-worker.js'); } catch (e) { w = null; }
      if (!w) {
        try {
          if (msg.op === 'create') resolve({ patch: Bps.create(new Uint8Array(msg.source), new Uint8Array(msg.target), msg.meta, onProgress).buffer });
          else { const r = Bps.apply(new Uint8Array(msg.source), new Uint8Array(msg.patch)); resolve({ target: r.target.buffer, meta: r.meta }); }
        } catch (e) { reject(e); }
        return;
      }
      w.onmessage = e => {
        const d = e.data;
        if (d.progress != null) { if (onProgress) onProgress(d.progress); return; }
        w.terminate();
        if (d.error) reject(new Error(d.error)); else resolve(d);
      };
      w.onerror = e => { w.terminate(); reject(new Error((e && e.message) || 'worker')); };
      w.postMessage(msg, [msg.source, msg.target, msg.patch].filter(Boolean));
    });
  }
  function download(url, name) {
    const a = document.createElement('a');
    a.href = url; a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
  }
  // Gewürfelte .nds → Patch gegen die Original-ROM
  async function makePatch(file) {
    const l = L(), rom = state.rom;
    if (!rom || rom.kind === 'oras' || state.shareBusy || state.phase) return;
    state.shareBusy = true;
    shareMsg('patch', l.patchReading);
    try {
      const head = async f => Array.from(new Uint8Array(await f.slice(0, 0x10).arrayBuffer())).join();
      if (await head(rom.file) !== await head(file)) throw new Error('game');
      const meta = JSON.stringify({ app: 'Pokémon Hub', file: file.name, game: romGame(rom), region: rom.code ? rom.code.charAt(3) : '' });
      const res = await bpsJob({ op: 'create', source: await rom.file.arrayBuffer(), target: await file.arrayBuffer(), meta: meta },
        p => shareMsg('patch', l.patchMaking(Math.round(p * 100))));
      const patch = new Uint8Array(res.patch), inf = Bps.info(patch);
      if (inf.sourceCrc === inf.targetCrc && inf.sourceSize === inf.targetSize) throw new Error('same');
      const name = file.name.replace(/\.nds$/i, '') + '.bps';
      if (state.share.url) URL.revokeObjectURL(state.share.url);
      state.share.url = URL.createObjectURL(new Blob([patch], { type: 'application/octet-stream' }));
      shareMsg('patch', l.patchMade(name, kb(patch.length)), false, { url: state.share.url, name: name, label: l.patchSave });
      download(state.share.url, name);
    } catch (e) {
      const m = e && e.message;
      shareMsg('patch', m === 'game' ? l.patchWrongGame : m === 'same' ? l.patchSame
        : e instanceof RangeError || /memory|allocation/i.test(m || '') ? l.errMemory : l.patchError + m, true);
    } finally {
      state.shareBusy = false;
      renderShare();
    }
  }
  // Patch + Original-ROM → Spiel (wie ein Wurf in Schritt 3)
  async function applyPatch(file) {
    const l = L(), rom = state.rom;
    if (!rom || rom.kind === 'oras' || state.shareBusy || state.phase) return;
    state.shareBusy = true;
    shareMsg('patch', l.patchApplying);
    try {
      const patch = new Uint8Array(await file.arrayBuffer());
      let meta = {};
      try { meta = JSON.parse(Bps.info(patch).meta) || {}; } catch (e) { if (e && e.message === 'format') throw e; }
      if (meta.game && Share.GAMES.indexOf(meta.game) >= 0 && meta.game !== romGame(rom)) throw Object.assign(new Error('otherGame'), { game: meta.game, region: meta.region });
      const res = await bpsJob({ op: 'apply', source: await rom.file.arrayBuffer(), patch: patch.buffer });
      const out = new Blob([res.target], { type: 'application/x-nintendo-ds-rom' });
      const named = String(meta.file || '').replace(/[\\/:*?"<>|\u0000-\u001f]+/g, '').trim();
      const fileName = /\.nds$/i.test(named) ? named : file.name.replace(/\.bps$/i, '') + '.nds';
      clearResult();
      const info = rom.kind === 'hgss' ? { starters: null, boss: false } : await readTeams(out, fileName, null);
      state.result = { url: URL.createObjectURL(out), logUrl: null, fileName: fileName, size: out.size, starters: info.starters, boss: info.boss,
        hgss: rom.kind === 'hgss', seed: null, imported: 'patch' };
      shareMsg('patch', l.patchApplied, false);
      render();
      $('step-play').scrollIntoView({ behavior: 'smooth', block: 'start' });
    } catch (e) {
      const m = e && e.message;
      shareMsg('patch', m === 'format' ? l.patchBad : m === 'source' ? l.patchBadSource : m === 'otherGame' ? l.otherGame(gameLabel(e.game, e.region))
        : e instanceof RangeError || /memory|allocation/i.test(m || '') ? l.errMemory : l.patchError + m, true);
    } finally {
      state.shareBusy = false;
      renderShare();
    }
  }
  function renderShare() {
    const l = L(), rom = state.rom, busy = !!state.phase || !!state.shareBusy, oras = !!rom && rom.kind === 'oras';
    $('share-need').hidden = !!rom;
    $('share-code').placeholder = l.shareCodePh;
    $('share-code-go').disabled = $('share-log').disabled = !rom || busy;
    $('share-make').disabled = $('share-apply').disabled = !rom || oras || busy;
    $('share-oras').hidden = !oras;
    ['code', 'patch'].forEach(k => {
      const m = state.share[k], el = $('share-' + k + '-msg');
      el.hidden = !m;
      if (!m) return;
      el.classList.toggle('is-error', m.error);
      el.innerHTML = esc(m.text) + (m.link ? ' <a class="small-btn" href="' + m.link.url + '" download="' + esc(m.link.name) + '">' + esc(m.link.label) + '</a>' : '');
    });
  }


  // Spiel-Partition einer .3ds (NCSD → Partition 0); eine .cxi ist sie schon
  async function romPart(file) {
    const h = new Uint8Array(await file.slice(0, 0x200).arrayBuffer());
    const u32 = o => (h[o] | (h[o + 1] << 8) | (h[o + 2] << 16) | (h[o + 3] << 24)) >>> 0;
    if (String.fromCharCode(h[0x100], h[0x101], h[0x102], h[0x103]) === 'NCSD') return { start: u32(0x120) * 0x200, size: u32(0x124) * 0x200 };
    return { start: 0, size: file.size };
  }
  // Wie readTeams, aus den gewürfelten Dateien (fehlende Dateien = unverändert, dann gelten die Originaldaten)
  async function readTeamsOras(entries, fileName, seed) {
    try {
      const B = await (await fetch('../Bosse/bosses-oras.json')).json();
      const tid = state.rom.titleId || '000400000011C400';
      const rom = OrasRom.openLayered(entries.map(e => ({ path: tid + '/' + e.name, read: () => e.blob.arrayBuffer().then(b => new Uint8Array(b)) })));
      if (!rom.game) rom.game = state.rom.game;
      const res = OrasRom.hubState(await OrasRom.readGameData(rom), Object.keys(B.trainers).map(Number), B, OD.personal);
      res.version = state.rom.game;
      let boss = false;
      try {
        localStorage.setItem('bosse-rando', JSON.stringify(Object.assign({ name: fileName, loadedAt: Date.now(), seed: seed || undefined }, res)));
        boss = true;
      } catch (e) { window.PokeHubStorageWarning?.(true); }
      return { starters: res.starters || state.rom.starters, boss: boss };
    } catch (e) {
      return { starters: null, boss: false };
    }
  }

  // Starter und Trainerteams aus der neuen ROM lesen; die Teams bekommt der Boss-Planer
  async function readTeams(rom, fileName, seed) {
    let B = null, C = null;
    try { B = await (await fetch('../Bosse/bosses.json')).json(); } catch (e) { /* ohne Boss-Planer */ }
    try { C = await (await fetch('../Bosse/counter-pt.json')).json(); } catch (e) { /* Konter-Finder dann mit dem Original */ }
    try {
      const res = await Rando.readRomFile(rom, B ? Object.keys(B.trainers).map(Number) : [], B ? B.fem : [], D.personal, C && { learn: C.learn, evo: C.evo });
      let boss = false;
      if (B) {
        try {
          localStorage.setItem('bosse-rando', JSON.stringify(Object.assign({ name: fileName, loadedAt: Date.now(), seed: seed || undefined }, res)));
          boss = true;
        } catch (e) { window.PokeHubStorageWarning?.(true); }
      }
      return { starters: res.starters, boss: boss };
    } catch (e) {
      return { starters: null, boss: false };
    }
  }

  /* ── Anzeige ───────────────────────────────────────────────────── */
  function applyStatic() {
    const l = L();
    document.documentElement.lang = lang;
    $('lang-toggle').textContent = lang.toUpperCase();
    document.querySelectorAll('[data-i18n]').forEach(el => {
      const v = l[el.dataset.i18n];
      if (typeof v === 'string') el.innerHTML = v;
    });
  }

  function romCardHtml(rom) {
    const l = L();
    const region = rom.code ? l.regions[rom.code.charAt(3)] : '';
    return '<span class="rom-card-icon">✓</span>' +
      '<div class="rom-card-main">' +
        '<span class="rom-card-name">' + esc(rom.kind === 'oras' ? l.romNameOras(rom.game) : rom.kind === 'hgss' ? l.romNameHgss(rom.game, region) : l.romName(region)) + '</span>' +
        '<span class="rom-card-meta">' + esc(rom.name) + ' · ' + mb(rom.size) + ' · ' + esc(rom.stored ? l.romSaved : l.romSession) + '</span>' +
      '</div>' +
      '<button type="button" class="small-btn" id="rom-remove">' + esc(l.romRemove) + '</button>';
  }

  function playHtml(r) {
    const l = L(), T = (r.oras ? OD : D).text[lang];
    if (r.oras && r.mod) return playHtmlOras(r, l, T);
    // OR/AS: 3D-Renderbilder aus Pokémon HOME (weich skaliert)
    const spr = r.oras ? SPR + '/pokemon/other/home/' : r.hgss ? HGSS_SPR : PT_SPR;
    // Starter erst auf Wunsch zeigen – sonst ist die Überraschung im neuen Spiel weg
    const starters = r.starters ? '<details class="starters-spoiler"><summary>' + esc(l.starters) + '</summary><div class="starters">' +
      r.starters.map(s => '<div class="starter"><img' + (r.oras ? ' class="is-3d"' : '') + ' src="' + spr + s + '.png" alt="" loading="lazy"><b>' + esc(T.species[s] || '#' + s) + '</b></div>').join('') +
      '</div></details>' : '';
    const steps = r.again ? l.playStepsAgain(esc(r.fileName))
      : l.playSteps(esc(r.fileName)).map((s, i) => i === 0 && PHONE ? l.playPhone(esc(r.fileName), ANDROID) : s)
        .concat(r.imported === 'code' || r.imported === 'log' ? [l.importHint] : []);
    return '<div class="play-title">' + esc(r.again ? l.againTitle : r.imported ? l.importTitle[r.imported] : l.playTitle) + '</div>' +
      '<a class="big-btn" href="' + r.url + '" download="' + esc(r.fileName) + '">' +
        '<svg class="dice" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12M7 10l5 5 5-5"/><path d="M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2"/></svg>' +
        '<span>' + esc(l.download) + '</span></a>' +
      '<p class="play-file">' + esc(r.fileName) + ' · ' + mb(r.size) + '</p>' +
      '<ol>' + steps.map(s => '<li>' + s + '</li>').join('') + '</ol>' +
      '<div class="play-boss">' +
        (r.boss ? '<span>' + esc(l.bossReady) + '</span><a class="small-btn" href="../Bosse/index.html">' + esc(l.bossOpen) + '</a>' : '') +
        (r.logUrl ? '<a class="small-btn" href="' + r.logUrl + '" download="' + esc(r.fileName.replace(/\.(nds|cxi)$/, '')) + '-Log.txt">' + esc(l.log) + '</a>' : '') +
      '</div>' + seedHtml(r, l) + starters;
  }
  // Seed des Wurfs – damit lässt er sich genau so nochmal würfeln („Frühere Würfe“)
  function seedHtml(r, l) {
    return r.seed ? '<p class="play-seed">' + esc(l.seed) + ' <code>' + esc(r.seed) + '</code>' +
      (r.entry ? ' <button type="button" class="small-btn" data-copy-code="' + esc(r.entry) + '">' + esc(l.histCode) + '</button>' : '') +
      (r.again ? '' : '<br>' + esc(l.seedNote)) + '</p>' : '';
  }

  function startersHtml(r, l, T) {
    const spr = r.oras ? SPR + '/pokemon/other/home/' : PT_SPR;
    return r.starters ? '<details class="starters-spoiler"><summary>' + esc(l.starters) + '</summary><div class="starters">' +
      r.starters.map(s => '<div class="starter"><img' + (r.oras ? ' class="is-3d"' : '') + ' src="' + spr + s + '.png" alt="" loading="lazy"><b>' + esc(T.species[s] || '#' + s) + '</b></div>').join('') +
      '</div></details>' : '';
  }
  function playHtmlOras(r, l, T) {
    const base = cleanName(state.outName), cxi = base + '.cxi', st = state.cxi;
    const gb = (Math.round(r.gameSize / 1073741824 * 10) / 10).toLocaleString(lang === 'en' ? 'en' : 'de');
    const li = s => '<li>' + s + '</li>';
    const steps = r.again ? l.playStepsCxiAgain('<span data-fname="cxi">' + esc(cxi) + '</span>')
      : l.playStepsCxi('<span data-fname="cxi">' + esc(cxi) + '</span>').map((s, i) => (i === 0 && PHONE ? l.playPhoneCxi('<span data-fname="cxi">' + esc(cxi) + '</span>') : s));
    return '<div class="play-title">' + esc(r.again ? l.againTitle : r.imported ? l.importTitle[r.imported] : l.playTitle) + '</div>' +
      '<label class="out-name"><span>' + esc(l.outName) + '</span><input id="out-name" type="text" spellcheck="false" autocomplete="off" value="' + esc(base) + '"></label>' +
      '<button type="button" class="big-btn" id="save-cxi">' +
        '<svg class="dice" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12M7 10l5 5 5-5"/><path d="M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2"/></svg>' +
        '<span>' + esc(l.saveCxi) + '</span></button>' +
      '<p class="play-file"><span data-fname="cxi">' + esc(cxi) + '</span> · ' + esc(l.cxiInfo(gb)) + '</p>' +
      '<p class="cxi-status' + (st && st.error ? ' msg-error' : '') + '" id="cxi-status"' + (st && st.text ? '' : ' hidden') + '>' + esc(st && st.text || '') + '</p>' +
      '<ol>' + steps.map(li).join('') + '</ol>' +
      '<div class="play-boss">' +
        (r.boss ? '<span>' + esc(l.bossReady) + '</span><a class="small-btn" href="../Bosse/index.html">' + esc(l.bossOpen) + '</a>' : '') +
        (r.logUrl ? '<a class="small-btn" href="' + r.logUrl + '" data-log download="' + esc(base) + '-Log.txt">' + esc(l.log) + '</a>' : '') +
      '</div>' + seedHtml(r, l) + startersHtml(r, l, T);
  }

  // Frühere Würfe: je Eintrag Spiel, Zeit, Datei, Seed – mit der passenden ROM „genau so nochmal“ und „Spoiler-Log“
  function renderHistory(busy) {
    const l = L(), h = history(), cur = state.rom && state.rom.id, r = state.result;
    $('rh').hidden = !h.length;
    if (!h.length) return;
    $('rh-status').textContent = l.histCount(h.length);
    const when = t => new Date(t).toLocaleString(lang === 'en' ? 'en-GB' : 'de-DE', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
    const off = busy ? ' disabled' : '';
    $('rh-list').innerHTML = h.map(e => {
      const id = esc(e.id), now = !!r && r.entry === e.id;
      const log = state.logs[e.id] || (now && r.logUrl);
      const code = '<button type="button" class="small-btn" data-copy-code="' + id + '">' + esc(l.histCode) + '</button>';
      const acts = cur && e.rom === cur
        ? '<div class="rh-actions">' +
            '<button type="button" class="small-btn" data-rh-again="' + id + '"' + off + '>' + esc(l.histAgain) + '</button>' +
            (log ? '<a class="small-btn" href="' + log + '" download="' + esc(logName(e.file)) + '">' + esc(l.histLogSave) + '</a>'
              : '<button type="button" class="small-btn" data-rh-log="' + id + '"' + off + '>' + esc(l.histLog) + '</button>') +
            code +
          '</div>'
        : '<p class="rh-need">' + esc(l.histNeedRom(histGame(e))) + '</p><div class="rh-actions">' + code + '</div>';
      return '<li class="rh-item' + (state.logBusy === e.id ? ' is-busy' : '') + '">' +
        '<div class="rh-head"><b>' + esc(histGame(e)) + '</b><span class="rh-when">' + esc(when(e.at)) + '</span>' +
          (now ? '<span class="rh-tag">' + esc(l.histCurrent) + '</span>' : '') +
          (e.from && l.histFrom[e.from] ? '<span class="rh-tag is-from">' + esc(l.histFrom[e.from]) + '</span>' : '') +
          '<button type="button" class="rh-x" data-rh-forget="' + id + '" title="' + esc(l.histForget) + '" aria-label="' + esc(l.histForget) + '"' + off + '>×</button></div>' +
        '<div class="rh-meta"><span>' + esc(e.file) + '</span> · ' + esc(l.seed) + ' <code>' + esc(e.seed) + '</code></div>' + acts +
      '</li>';
    }).join('');
  }

  function render() {
    const l = L(), rom = state.rom, r = state.result, busy = !!state.phase;
    applyStatic();

    // Schritt 1
    $('drop').classList.toggle('is-small', !!rom);
    $('drop').querySelector('.drop-title').textContent = rom ? l.dropOther : l.dropTitle;
    $('drop').disabled = busy;
    $('rom-card').hidden = !rom;
    if (rom) $('rom-card').innerHTML = romCardHtml(rom);
    const warn = rom ? [isRandomized(rom) ? (rom.kind === 'oras' ? l.warnRandomizedOras : l.warnRandomized) : '', rom.stored ? '' : l.warnNotStored].filter(Boolean).join(' ') : '';
    // Spiel im Titel: das der gewählten ROM (ohne ROM das im Hub gewählte)
    const badge = document.querySelector('.game-badge');
    if (badge) badge.textContent = gameCtx().label;
    $('run-hint').textContent = rom && rom.kind === 'oras' ? l.runHintOras : l.runHint;
    $('rom-warn').hidden = !warn;
    $('rom-warn').textContent = warn;
    $('rom-error').hidden = !state.romError;
    $('rom-error').textContent = state.romError;

    // Schritt 2
    $('step-rom').classList.toggle('is-current', !rom);
    $('step-rom').classList.toggle('is-done', !!rom);
    $('step-run').classList.toggle('is-locked', !rom);
    $('step-run').classList.toggle('is-current', !!rom && !r);
    $('step-run').classList.toggle('is-done', !!r && !busy);
    const empty = editor.isEmpty();                 // noch nichts gewählt: erst Einstellungen wählen
    $('run').disabled = !rom || busy || empty;
    $('run-need').hidden = !rom || busy || !empty;
    $('run').classList.toggle('is-busy', busy);
    $('run-label').textContent = busy ? l.runBusy : r ? l.runAgain : l.run;
    $('run-status').hidden = !busy;
    $('run-text').textContent = busy ? l.phase[state.phase] : '';
    renderTime();
    $('run-hint').hidden = busy || !!r;
    $('run-mobile').hidden = !PHONE || busy || !!r;
    const err = state.runError;
    $('run-error').hidden = !err;
    if (err) {
      $('run-error').innerHTML = esc(err.text) + (err.details ? '<details class="run-details"><summary>' + esc(l.details) + '</summary><pre>' + esc(err.details) + '</pre></details>' : '');
    }

    renderHistory(busy);
    renderShare();

    // Schritt 3
    $('step-play').classList.toggle('is-locked', !r);
    $('step-play').classList.toggle('is-current', !!r);
    $('play-hint').hidden = !!r;
    $('play').hidden = !r;
    if (r) $('play').innerHTML = playHtml(r);
  }

  /* ── Ereignisse ────────────────────────────────────────────────── */
  // iPhone kennt .nds/.rnqs nicht und graut die Dateien sonst in der Auswahl aus
  if (PHONE) ['rom-input', 'rs-input', 'share-nds-input', 'share-bps-input', 'share-log-input'].forEach(id => $(id).removeAttribute('accept'));
  $('drop').addEventListener('click', () => $('rom-input').click());
  $('rom-input').addEventListener('change', e => {
    const f = e.target.files[0];
    if (f) handleRom(f);
    e.target.value = '';
  });
  const drop = $('drop');
  ['dragenter', 'dragover'].forEach(t => drop.addEventListener(t, e => { e.preventDefault(); drop.classList.add('is-over'); }));
  ['dragleave', 'dragend'].forEach(t => drop.addEventListener(t, () => drop.classList.remove('is-over')));
  drop.addEventListener('drop', e => {
    e.preventDefault();
    drop.classList.remove('is-over');
    const f = e.dataTransfer.files[0];
    if (f && !state.phase) handleRom(f);
  });
  $('rom-card').addEventListener('click', e => {
    if (!e.target.closest('#rom-remove') || state.phase) return;
    Store.del('rom');
    state.rom = null;
    state.romVersion++;
    render();
    editor.render();
  });
  $('run').addEventListener('click', () => run());
  $('rh').addEventListener('click', e => {
    const b = e.target.closest('[data-rh-again],[data-rh-log],[data-rh-forget]');
    if (!b || state.phase) return;
    if (b.dataset.rhAgain) runEntry(b.dataset.rhAgain, false);
    else if (b.dataset.rhLog) runEntry(b.dataset.rhLog, true);
    else if (confirm(L().histForgetAsk)) {
      saveHistory(history().filter(x => x.id !== b.dataset.rhForget));
      render();
    }
  });
  // Code kopieren (Frühere Würfe und Ergebnis)
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-copy-code]');
    if (b) copyCode(b.dataset.copyCode, b);
  });
  // Spiel teilen
  $('share-code-go').addEventListener('click', () => {
    let x;
    try { x = Share.parse($('share-code').value); } catch (e) { shareMsg('code', codeError(e) || L().codeBad, true); return; }
    importRoll(x, 'code');
  });
  $('share-code').addEventListener('keydown', e => { if (e.key === 'Enter') $('share-code-go').click(); });
  $('share-log').addEventListener('click', () => $('share-log-input').click());
  $('share-log-input').addEventListener('change', async e => {
    const f = e.target.files[0];
    e.target.value = '';
    if (!f) return;
    let x;
    try { x = Share.fromLog(await f.slice(0, 4 * 1048576).text()); } catch (err) { shareMsg('code', codeError(err) || L().logBad, true); return; }
    importRoll(x, 'log');
  });
  $('share-make').addEventListener('click', () => $('share-nds-input').click());
  $('share-apply').addEventListener('click', () => $('share-bps-input').click());
  $('share-nds-input').addEventListener('change', e => { const f = e.target.files[0]; e.target.value = ''; if (f) makePatch(f); });
  $('share-bps-input').addEventListener('change', e => { const f = e.target.files[0]; e.target.value = ''; if (f) applyPatch(f); });

  // Ein anderer Tab hat gewürfelt bzw. etwas vergessen
  window.addEventListener('storage', e => { if (e.key === HIST_KEY && !state.phase) render(); });
  $('play').addEventListener('click', e => { if (e.target.closest('#save-cxi')) saveCxi(); });
  $('play').addEventListener('input', e => {
    if (e.target.id !== 'out-name') return;
    state.outName = e.target.value;
    const base = cleanName(state.outName);
    $('play').querySelectorAll('[data-fname]').forEach(el => { el.textContent = base + '.' + el.dataset.fname; });
    const lg = $('play').querySelector('[data-log]'); if (lg) lg.setAttribute('download', base + '-Log.txt');
  });
  $('lang-toggle').addEventListener('click', () => {
    lang = lang === 'de' ? 'en' : 'de';
    try { localStorage.setItem('hub-lang', lang); } catch (e) { /* egal */ }
    render();
    editor.render();
  });
  window.addEventListener('beforeunload', e => {
    if (state.phase) { e.preventDefault(); e.returnValue = ''; }
  });

  // Ohne ROM zeigen die Einstellungen das im Hub gewählte Spiel
  document.addEventListener('hubgamechange', () => { if (!state.rom) { render(); editor.render(); } });

  render();
  editor.render();
  // Gespeicherte ROM vom letzten Mal
  Store.get('rom').then(async rec => {
    if (rec && rec.file && !rec.id) rec.id = await romId(rec).catch(() => '');
    if (rec && rec.file && !state.rom) {
      state.rom = Object.assign(rec, { stored: true });
      state.romVersion++;
      render();
      editor.render();
      if (editor.isEmpty()) showSettings(false);
    }
  }).catch(() => {});
})();
