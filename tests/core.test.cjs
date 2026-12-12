const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const Core = require('../core.js');
const fixture = fs.readFileSync(path.join(__dirname, 'fixtures/clippings.txt'), 'utf8');

for (const newline of ['\n', '\r\n']) test(`parses localized metadata without losing multiline or hyphen-led body (${JSON.stringify(newline)})`, () => {
  const { notes, skipped } = Core.parseClippings(fixture.replace(/\r?\n/g, newline));
  assert.equal(notes.length, 4);
  assert.equal(skipped, 2);
  assert.equal(notes[0].title, '深度工作');
  assert.equal(notes[0].author, '卡尔·纽波特');
  assert.equal(notes[0].location, '123-125');
  assert.equal(notes[0].date, '2024年1月15日星期一 下午8:30:00');
  assert.equal(notes[0].text, '专注是一种值得练习的能力。\n\n- 保留正文中的列表。');
  assert.equal(notes[1].title, 'The Art (Volume I)');
  assert.equal(notes[1].type, 'note');
  assert.equal(notes[1].page, '42');
  assert.equal(notes[1].location, '520-525');
  assert.equal(notes[1].text, 'One line.\nAnother line with <script>window.hacked=true</script> and "quotes".');
});

test('strips per-entry BOM, fullwidth separators and counts empty highlights', () => {
  const raw = '\uFEFF标题 (作者)\n— 您在第 8 页的位置 #10–12 的笔记 ｜ 添加于 昨天\n\n正文\n==========\n\uFEFF标题 (作者)\n- Your Highlight at location 1 | Added on today\n\n==========';
  const result = Core.parseClippings(raw);
  assert.equal(result.notes.length, 1);
  assert.equal(result.notes[0].type, 'note');
  assert.equal(result.notes[0].page, '8');
  assert.equal(result.notes[0].location, '10-12');
  assert.equal(result.notes[0].date, '昨天');
  assert.equal(result.skipped, 1);
  assert.equal(Core.parseClippings('random file\nnot metadata\nbody').notes.length, 0);
});

test('exact merge removes repeats, preserves user annotations and distinguishes authors/locations', () => {
  const incoming = Core.parseClippings(fixture).notes;
  const existing = [{ ...incoming[0], favorite: true, tags: ['思考'] }];
  const result = Core.mergeNotes(existing, [...incoming, { ...incoming[0], location: '200' }]);
  assert.equal(result.added, 4);
  assert.equal(result.duplicates, 1);
  assert.equal(result.notes.length, 5);
  assert.deepEqual(result.notes[0].tags, ['思考']);
  assert.equal(result.notes[0].favorite, true);
  assert.notEqual(Core.bookKey(result.notes[2]), Core.bookKey(result.notes[3]));
  assert.equal(Core.mergeNotes(result.notes, incoming).added, 0);
});

test('search and combined filters only return matching notes in chosen order', () => {
  const notes = Core.parseClippings(fixture).notes;
  notes[0].favorite = true;
  notes[0].tags = ['专注'];
  assert.equal(Core.filterNotes(notes, { query: '专注' }).length, 1);
  assert.equal(Core.filterNotes(notes, { query: 'WRITER', type: 'note' })[0].page, '42');
  assert.equal(Core.filterNotes(notes, { favorite: true, type: 'note' }).length, 0);
  assert.equal(Core.filterNotes(notes, { tag: '专注', favorite: true }).length, 1);
  assert.equal(Core.filterNotes(notes, { book: Core.bookKey(notes[3]) }).length, 1);
  assert.equal(Core.filterNotes(notes, { sort: 'location' })[0].location, '1');
});

test('exports exact subsets and preserves text, metadata, annotations in JSON roundtrip', () => {
  const notes = Core.parseClippings(fixture).notes;
  notes[0].favorite = true;
  notes[0].tags = ['方法'];
  const text = Core.exportNotes([notes[0]], 'txt');
  assert.ok(text.includes('专注是一种值得练习的能力。\n\n- 保留正文中的列表。'));
  assert.ok(text.includes('123-125'));
  assert.ok(!text.includes('第二位作者'));
  const md = Core.exportNotes(notes, 'md');
  assert.ok(md.includes('> 专注是一种值得练习的能力。\n> \n> - 保留正文中的列表。'));
  assert.ok(md.includes('作者甲'));
  assert.ok(md.includes('作者乙'));
  const restored = Core.parseBackup(Core.exportNotes(notes, 'json'));
  assert.deepEqual(restored, notes);
  assert.equal(Core.mergeNotes(notes, restored).added, 0);
});

test('rejects malformed backups as a whole instead of silently dropping user data', () => {
  for (const raw of ['invalid', '{}', '{"app":"other","version":1,"notes":[]}', '{"app":"kindle-notes","version":1,"notes":[{}]}']) {
    assert.throws(() => Core.parseBackup(raw));
  }
  const note = Core.parseClippings(fixture).notes[0];
  for (const patch of [{tags: [42]}, {favorite: 'yes'}, {type: 'script'}, {text: ''}]) {
    assert.throws(() => Core.parseBackup(JSON.stringify({app:'kindle-notes',version:1,notes:[{...note,...patch}]})));
  }
});

test('only ten-equals Kindle boundary lines split records, preserving heading rules in body', () => {
  for (const rule of ['=', '==', '===', '====', '=========', '===========', '============']) {
    const raw = `Book (Author)\n- Your Highlight on page 42 | Location 10 | Added on today\n\nHeading\n${rule}\nParagraph after heading.\n \t========== \t\nSecond book (Author)\n- Your Note on page 8 | Location 20 | Added on today\n\nSecond body.\n==========`;
    const result = Core.parseClippings(raw);
    assert.equal(result.notes.length, 2, `body rule ${rule}`);
    assert.equal(result.skipped, 0, `body rule ${rule}`);
    assert.equal(result.notes[0].text, `Heading\n${rule}\nParagraph after heading.`);
    assert.equal(result.notes[1].text, 'Second body.');
    const backup = Core.parseBackup(Core.exportNotes(result.notes, 'json'));
    assert.equal(backup[0].text, `Heading\n${rule}\nParagraph after heading.`);
  }
});

test('preserves English and Chinese page ranges and normalizes Unicode dashes in every export', () => {
  for (const dash of ['-', '‐', '–', '—']) {
    const english = `Book (Author)\n- Your Highlight on page 42${dash}43 | Location 10${dash}11 | Added on today\n\nEnglish body.\n==========`;
    const chinese = `书名（作者）\n- 您在第 72${dash}75 页的位置 #20${dash}21 的标注 | 添加于 今天\n\n中文正文。\n==========`;
    const result = Core.parseClippings(english + '\n' + chinese);
    assert.deepEqual(result.notes.map((n) => n.page), ['42-43', '72-75']);
    assert.deepEqual(result.notes.map((n) => n.location), ['10-11', '20-21']);
    for (const format of ['txt', 'md']) {
      const exported = Core.exportNotes(result.notes, format);
      assert.ok(exported.includes('第 42-43 页'));
      assert.ok(exported.includes('第 72-75 页'));
    }
    assert.deepEqual(Core.parseBackup(Core.exportNotes(result.notes, 'json')).map((n) => n.page), ['42-43', '72-75']);
  }
});
