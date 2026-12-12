/* DOM-free workspace state. Classic script for file://, CommonJS for tests. */
(function (root) {
  'use strict';
  const Core = typeof module !== 'undefined' && module.exports ? require('../core.js') : root.KindleCore;
  const PAGE_SIZE = 24;
  const defaults = () => ({ query: '', book: '', type: '', tag: '', favorite: false, sort: 'original' });

  function create(initial = [], view = 'grid') {
    let notes = initial;
    let isDemo = false;
    let filters = defaults();
    let page = 1;
    let layout = view;
    const selection = new Set();
    let filtered;
    let summary;
    const invalidate = () => { filtered = undefined; summary = undefined; };
    const visible = () => filtered || (filtered = Core.filterNotes(notes, filters));

    function summarize() {
      if (summary) return summary;
      const books = new Map(), tags = new Set();
      let favorites = 0;
      notes.forEach((note) => {
        const key = Core.bookKey(note);
        if (!books.has(key)) books.set(key, { key, title: note.title, author: note.author, count: 0 });
        books.get(key).count++;
        note.tags.forEach((tag) => tags.add(tag));
        if (note.favorite) favorites++;
      });
      summary = { books: [...books.values()], tags: [...tags].sort(), favorites, total: notes.length };
      return summary;
    }

    function snapshot() {
      const matches = visible();
      const pages = Math.max(1, Math.ceil(matches.length / PAGE_SIZE));
      page = Math.max(1, Math.min(page, pages));
      const selectedVisible = matches.reduce((count, note) => count + Number(selection.has(note.id)), 0);
      return {
        notes, isDemo, filters: { ...filters }, page, pages, view: layout,
        visible: matches, entries: matches.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE),
        selection: new Set(selection), selectedVisible, hiddenSelected: selection.size - selectedVisible,
        summary: summarize()
      };
    }

    function setFilters(patch) {
      filters = { ...filters, ...patch };
      page = 1;
      filtered = undefined;
    }

    function replace(entries, demo = false, reset = false) {
      notes = entries;
      isDemo = demo;
      if (reset) { filters = defaults(); page = 1; selection.clear(); }
      else {
        const ids = new Set(notes.map((note) => note.id));
        selection.forEach((id) => { if (!ids.has(id)) selection.delete(id); });
      }
      invalidate();
      const { books, tags } = summarize();
      if (filters.book && !books.some((book) => book.key === filters.book)) filters.book = '';
      if (filters.tag && !tags.includes(filters.tag)) filters.tag = '';
    }

    function update(id, patch) {
      notes = notes.map((note) => note.id === id ? { ...note, ...patch } : note);
      invalidate();
      if (filters.tag && !summarize().tags.includes(filters.tag)) filters.tag = '';
    }

    function exportEntries(scope, book = '') {
      if (scope === 'all') return notes;
      if (scope === 'selected') return notes.filter((note) => selection.has(note.id));
      if (scope === 'book') return notes.filter((note) => Core.bookKey(note) === book);
      return visible();
    }

    return {
      snapshot, replace, update, setFilters, exportEntries,
      note: (id) => notes.find((note) => note.id === id),
      resetFilters: () => { filters = defaults(); page = 1; filtered = undefined; },
      removeFilter: (key) => setFilters({ [key]: defaults()[key] }),
      setPage: (number) => { page = number; },
      setView: (value) => { layout = value; },
      select: (id, selected) => { if (selected) selection.add(id); else selection.delete(id); },
      selectVisible: (selected) => visible().forEach((note) => { if (selected) selection.add(note.id); else selection.delete(note.id); }),
      clearSelection: () => selection.clear()
    };
  }

  const api = { create, PAGE_SIZE };
  root.KindleWorkspace = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(globalThis);
