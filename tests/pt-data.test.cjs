// Namensdaten für Platin und HG/SS (SaveViewer/data-pt.js): Gen-4-Item-Namen und -Bilder, wie sie
// SaveViewer/tools/fix-data-pt-gen4.js nachbessert. Ausführen: node --test "tests/*.test.*"
const test = require('node:test');
const assert = require('node:assert/strict');
global.window = global;
require('../SaveViewer/data-pt.js');
global.PtSave = require('../SaveViewer/pt-save.js');
const PtBag = require('../SaveViewer/pt-bag.js');
const D = window.PT_DATA, de = D.text.de.items, en = D.text.en.items;

test('VM07 Kaskade und VM08 Kraxler haben Namen und Bild und gehören in die TM/VM-Tasche', () => {
  assert.deepEqual([de[426], de[427], en[426], en[427]], ['VM07', 'VM08', 'HM07', 'HM08']);
  assert.deepEqual([D.itemSprites[426], D.itemSprites[427]], ['hm07', 'hm08']);
  // Der Save-Editor bietet nur Items an, die einen Namen haben und in einer Tasche liegen
  for (const bag of [PtBag, PtBag.hgss]) {
    assert.equal(bag.pocketOf(426), 2);
    assert.equal(bag.pocketOf(427), 2);
    assert.ok(bag.itemsOf(2).includes(427));
  }
});

test('Briefe heißen wie in Gen 4', () => {
  assert.deepEqual(de.slice(137, 149), ['Wiesenbrief', 'Feuerbrief', 'Wasserbrief', 'Blütenbrief', 'Minenbrief', 'Stahlbrief',
    'Rosabrief', 'Schneebrief', 'Sternbrief', 'Luftbrief', 'Mosaikbrief', 'Ziegelbrief']);
  assert.equal(en[137], 'Grass Mail');
  assert.equal(en[148], 'Brick Mail');
  assert.equal(D.itemSprites[137], 'grass-mail');
});

test('HG/SS: Aprikokos in der richtigen Reihenfolge, Silver Wing / Rainbow Wing', () => {
  assert.deepEqual(de.slice(485, 492), ['Aprikoko Rot', 'Aprikoko Gelb', 'Aprikoko Blau', 'Aprikoko Grün', 'Aprikoko Pink', 'Aprikoko Weiß', 'Aprikoko Schwarz']);
  assert.deepEqual([en[486], en[487], D.itemSprites[486], D.itemSprites[487]], ['Yellow Apricorn', 'Blue Apricorn', 'yellow-apricorn', 'blue-apricorn']);
  assert.deepEqual([en[482], en[483], D.itemSprites[482], D.itemSprites[483]], ['Silver Wing', 'Rainbow Wing', 'silver-wing', 'rainbow-wing']);
});

test('Kein Gen-4-Item heißt mehr „???“', () => {
  const missing = [];
  for (let i = 1; i <= 536; i++) if ((PtBag.hgss.pocketOf(i) >= 0 || PtBag.pocketOf(i) >= 0) && (de[i] === '???' || en[i] === '???')) missing.push(i);
  assert.deepEqual(missing, []);
});
