const test = require('node:test');
const assert = require('node:assert/strict');
const Core = require('../core.js');
const Workspace = require('../js/workspace.js');
const IO = require('../js/io.js');

function entries(count = 60) {
  return Core.mergeNotes([], Array.from({ length: count }, (_, index) => ({
    id: '', title: `书 ${index % 2}`, author: `作者 ${index % 3}`, text: `正文 ${index}`,
    type: index % 2 ? 'note' : 'highlight', location: String(index + 1), page: '', date: '今天',
    tags: index % 2 ? ['思考'] : ['方法'], favorite: index % 3 === 0
  }))).notes;
}

test('workspace derives summaries and bounded pagination without a DOM', () => {
  const workspace = Workspace.create(entries());
  const first = workspace.snapshot();
  assert.equal(first.entries.length, 24);
  assert.equal(first.pages, 3);
  assert.equal(first.summary.total, 60);
  assert.equal(first.summary.books.length, 6);
  assert.equal(first.summary.favorites, 20);
  assert.deepEqual(first.summary.tags, ['思考', '方法'].sort());
  workspace.setPage(3);
  assert.equal(workspace.snapshot().entries.length, 12);
  workspace.setPage(100);
  assert.equal(workspace.snapshot().page, 3);
  workspace.setPage(-2);
  assert.equal(workspace.snapshot().page, 1);
  workspace.setFilters({ query: '不存在' });
  assert.deepEqual(workspace.snapshot().entries, []);
  assert.equal(workspace.snapshot().pages, 1);
});

test('view changes preserve page, filters, sorting and hidden selections', () => {
  const notes = entries(), workspace = Workspace.create(notes);
  workspace.select(notes[0].id, true);
  workspace.setFilters({ type: 'note', sort: 'reverse' });
  workspace.setPage(2);
  const before = workspace.snapshot();
  workspace.setView('list');
  const after = workspace.snapshot();
  assert.equal(after.view, 'list');
  assert.equal(after.page, 2);
  assert.deepEqual(after.filters, before.filters);
  assert.deepEqual(after.entries, before.entries);
  assert.equal(after.hiddenSelected, 1);
  assert.equal(after.selection.has(notes[0].id), true);
  workspace.setView('grid');
  assert.equal(workspace.snapshot().page, 2);
});

test('removing one active filter retains every other condition', () => {
  const notes = entries(), workspace = Workspace.create(notes);
  const filters = { query: '正文', book: Core.bookKey(notes[0]), type: 'highlight', tag: '方法', favorite: true, sort: 'reverse' };
  for (const key of ['query', 'book', 'type', 'tag', 'favorite']) {
    workspace.setFilters(filters);
    workspace.removeFilter(key);
    assert.deepEqual(workspace.snapshot().filters, { ...filters, [key]: key === 'favorite' ? false : '' });
    assert.equal(workspace.snapshot().page, 1);
  }
});

test('exports retain off-page matches, hidden selections and full-book scopes', () => {
  const notes = entries(), workspace = Workspace.create(notes);
  workspace.select(notes[0].id, true);
  workspace.setFilters({ type: 'note' });
  workspace.selectVisible(true);
  assert.equal(workspace.snapshot().selection.size, 31);
  assert.equal(workspace.snapshot().selectedVisible, 30);
  assert.equal(workspace.snapshot().hiddenSelected, 1);
  assert.equal(workspace.exportEntries('selected').length, 31);
  assert.equal(workspace.exportEntries('filtered').length, 30);
  assert.equal(workspace.exportEntries('all').length, 60);
  assert.equal(workspace.exportEntries('book', Core.bookKey(notes[0])).length, 10);
  workspace.selectVisible(false);
  assert.deepEqual(workspace.exportEntries('selected'), [notes[0]]);
  workspace.clearSelection();
  assert.equal(workspace.exportEntries('selected').length, 0);
});

test('note mutations invalidate derived matches and summaries without modifying input', () => {
  const notes = entries(6), workspace = Workspace.create(notes);
  workspace.setFilters({ favorite: true });
  assert.equal(workspace.snapshot().visible.length, 2);
  workspace.update(notes[0].id, { favorite: false, tags: ['新标签'] });
  assert.equal(workspace.snapshot().visible.length, 1);
  assert.equal(workspace.snapshot().summary.favorites, 1);
  assert.ok(workspace.snapshot().summary.tags.includes('新标签'));
  assert.equal(notes[0].favorite, true);
  assert.deepEqual(notes[0].tags, ['方法']);
  workspace.setFilters({ tag: '新标签', favorite: false });
  workspace.update(notes[0].id, { tags: [] });
  assert.equal(workspace.snapshot().filters.tag, '');
});

test('library replacement preserves valid state and resets demonstration state on request', () => {
  const notes = entries(), workspace = Workspace.create(notes);
  workspace.setFilters({ query: '正文', book: Core.bookKey(notes[0]), tag: '方法' });
  workspace.select(notes[0].id, true); workspace.select(notes[1].id, true);
  workspace.replace([notes[1]]);
  assert.equal(workspace.snapshot().filters.query, '正文');
  assert.equal(workspace.snapshot().filters.book, '');
  assert.equal(workspace.snapshot().filters.tag, '');
  assert.deepEqual([...workspace.snapshot().selection], [notes[1].id]);
  workspace.replace(notes, true, true);
  assert.equal(workspace.snapshot().isDemo, true);
  assert.equal(workspace.snapshot().selection.size, 0);
  assert.equal(workspace.snapshot().filters.query, '');
  workspace.replace([notes[0]], false, true);
  assert.equal(workspace.snapshot().isDemo, false);
  assert.deepEqual(workspace.snapshot().notes, [notes[0]]);
});

test('interleaved source order agrees across filtered pages and export', () => {
  const notes = entries(), workspace = Workspace.create(notes);
  assert.deepEqual(workspace.snapshot().entries, notes.slice(0, 24));
  workspace.setFilters({ sort: 'reverse' });
  assert.deepEqual(workspace.snapshot().entries, notes.slice().reverse().slice(0, 24));
  assert.deepEqual(workspace.exportEntries('filtered'), notes.slice().reverse());
  workspace.setFilters({ sort: 'location' });
  assert.deepEqual(workspace.snapshot().entries, notes.slice(0, 24));
});

test('page, view and selection changes reuse filtered results and summary', () => {
  const workspace = Workspace.create(entries()), first = workspace.snapshot();
  workspace.setPage(2); workspace.setView('list'); workspace.select(first.notes[0].id, true);
  const second = workspace.snapshot();
  assert.equal(second.visible, first.visible);
  assert.equal(second.summary, first.summary);
  workspace.setFilters({ query: '正文 59' });
  assert.notEqual(workspace.snapshot().visible, first.visible);
  assert.equal(workspace.snapshot().summary, first.summary);
  assert.equal(workspace.snapshot().entries.length, 1);
});

test('repository roundtrips v1 backup, stores view separately and never touches theme', () => {
  const data = new Map(), calls = [];
  const repository = IO.repository({
    getItem: (key) => { calls.push(key); return data.get(key) || null; },
    setItem: (key, value) => { calls.push(key); data.set(key, value); },
    removeItem: (key) => { calls.push(key); data.delete(key); }
  });
  assert.deepEqual(repository.load(), []);
  const notes = entries(3);
  repository.save(notes);
  assert.deepEqual(repository.load(), notes);
  assert.equal(JSON.parse(data.get('kindle-notes-library-v1')).version, 1);
  repository.saveView('list');
  assert.equal(data.get('kindle-notes-view-v1'), 'list');
  assert.equal(repository.loadView(), 'list');
  repository.clear();
  assert.deepEqual(repository.load(), []);
  assert.equal(repository.loadView(), 'list');
  assert.ok(!calls.includes('kindle-notes-theme'));
});

test('library storage errors propagate while view failures remain independent', () => {
  const repository = IO.repository({
    getItem() { throw new Error('Read denied'); },
    setItem() { throw new Error('Quota exceeded'); },
    removeItem() { throw new Error('Remove denied'); }
  });
  assert.throws(() => repository.load(), /Read denied/);
  assert.equal(repository.canSave, false);
  assert.throws(() => repository.save(entries(1)), /原存储未被覆盖/);
  assert.throws(() => repository.clear(), /Remove denied/);
  assert.equal(repository.canSave, false);
  assert.equal(repository.loadView(), 'grid');
  assert.doesNotThrow(() => repository.saveView('list'));
  const quota = IO.repository({ getItem: () => null, setItem() { throw new Error('Quota exceeded'); } });
  quota.load();
  assert.throws(() => quota.save(entries(1)), /Quota exceeded/);
  let writes = 0;
  const corrupt = IO.repository({ getItem: () => 'broken', setItem: () => { writes++; } });
  assert.throws(() => corrupt.load());
  assert.equal(writes, 0);
});

test('failed reads protect unknown existing storage until a successful explicit clear or reload', () => {
  for (const failure of ['corrupt', 'denied']) {
    const original = failure === 'corrupt' ? 'broken' : Core.exportNotes(entries(2), 'json');
    let value = original, readDenied = failure === 'denied', removeDenied = true;
    const repository = IO.repository({
      getItem() { if (readDenied) throw new Error('Read denied'); return value; },
      setItem(key, next) { if (key === IO.STORAGE) value = next; },
      removeItem() { if (removeDenied) throw new Error('Remove denied'); value = null; }
    });
    assert.throws(() => repository.load());
    assert.throws(() => repository.save(entries(1)), /原存储未被覆盖/);
    assert.equal(value, original);
    repository.saveView('list');
    assert.equal(value, original);
    assert.throws(() => repository.clear(), /Remove denied/);
    assert.equal(repository.canSave, false);
    assert.equal(value, original);
    removeDenied = false;
    repository.clear();
    assert.equal(repository.canSave, true);
    repository.save(entries(1));
    assert.equal(Core.parseBackup(value).length, 1);
    readDenied = false;
    assert.equal(repository.load().length, 1);
  }
});

test('multi-file import handles asynchronous reads, exact dedupe and per-file failures', async () => {
  const [existing] = entries(1), marked = { ...existing, tags: ['保留'], favorite: true };
  const backup = Core.exportNotes(entries(2), 'json');
  const result = await IO.readFiles([
    { name: 'first.JSON', text: async () => { await new Promise((resolve) => setTimeout(resolve, 10)); return backup; } },
    { name: 'again.json', text: async () => backup },
    { name: 'bad.exe', text: async () => 'bad' },
    { name: 'broken.json', text: async () => 'bad' },
    { name: 'unreadable.txt', text: async () => { throw new Error('read failed'); } },
    { name: 'empty.txt', text: async () => 'not a clippings file' }
  ], [marked]);
  assert.equal(result.validInput, true);
  assert.equal(result.notes.length, 2);
  assert.equal(result.added, 1);
  assert.equal(result.duplicates, 3);
  assert.equal(result.failed, 3);
  assert.equal(result.skipped, 1);
  assert.equal(result.messages.length, 4);
  assert.deepEqual(result.notes[0].tags, ['保留']);
  assert.equal(result.notes[0].favorite, true);
});

test('empty and invalid files cannot replace an existing library', async () => {
  const existing = entries(1);
  const result = await IO.readFiles([
    { name: 'empty.json', text: async () => Core.exportNotes([], 'json') },
    { name: 'invalid.json', text: async () => '{}' }
  ], existing);
  assert.equal(result.validInput, false);
  assert.equal(result.notes, existing);
  assert.equal(result.added, 0);
  assert.equal(result.failed, 1);
});
