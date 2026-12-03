/* Kindle metadata parsing adapted from Marginalia's parseKindle.ts.
 * Copyright (c) 2026 Marginalia contributors. MIT; see THIRD_PARTY_NOTICES.md.
 * Pure data transformations; this file also runs in Node's built-in test runner.
 */
(function (root) {
  'use strict';
  const DASH = '-\u2010\u2013\u2014';
  const META_LINE = new RegExp(`^\\s*[${DASH}].*[|\\uFF5C]`);
  const identity = (n) => JSON.stringify([n.title, n.author, n.type, n.location, n.page, n.text]);
  const bookKey = (n) => JSON.stringify([n.title, n.author]);

  function noteId(note) {
    const key = identity(note);
    let a = 2166136261, b = 5381;
    for (let i = 0; i < key.length; i++) {
      a = Math.imul(a ^ key.charCodeAt(i), 16777619);
      b = Math.imul(b, 33) ^ key.charCodeAt(i);
    }
    return `n${(a >>> 0).toString(36)}${(b >>> 0).toString(36)}`;
  }

  function parseClippings(raw) {
    const blocks = raw.replace(/\uFEFF/g, '').replace(/\r\n?/g, '\n').split(/^[ \t]*={10}[ \t]*$/m);
    const notes = [];
    let skipped = 0;
    for (const block of blocks) {
      const lines = block.trim().split('\n');
      if (!block.trim()) continue;
      if (lines.length < 2 || !META_LINE.test(lines[1])) { skipped++; continue; }
      const titleMatch = lines[0].match(/^(.*)[(（]([^()（）]*)[)）]\s*$/);
      const title = (titleMatch ? titleMatch[1] : lines[0]).trim();
      const author = titleMatch ? titleMatch[2].trim() : '';
      const fields = lines[1].split(/[|｜]/).map((field) => field.trim());
      const metadata = fields.slice(0, -1).join(' | ');
      const text = lines.slice(2).join('\n').trim();
      if (!title || !text || /\bbookmark\b|书签|書籤/i.test(metadata)) { skipped++; continue; }
      const location = metadata.match(new RegExp(`(?:location|位置)\\s*#?\\s*([0-9]+(?:[${DASH}][0-9]+)?)`, 'i'));
      const page = metadata.match(new RegExp(`(?:page\\s*|第\\s*)#?\\s*([0-9ivxlcdm]+(?:[${DASH}][0-9ivxlcdm]+)?)(?:\\s*页|\\s*頁)?`, 'i'));
      const note = {
        title, author, text,
        type: /\bnote\b|笔记|筆記|注释|註記/i.test(metadata) ? 'note' : 'highlight',
        location: location ? location[1].replace(/[‐–—]/g, '-') : '',
        page: page ? page[1].replace(/[‐–—]/g, '-') : '',
        date: fields[fields.length - 1].replace(/^(?:Added\s+on|添加于|添加於)\s*/i, ''),
        favorite: false, tags: []
      };
      note.id = noteId(note);
      notes.push(note);
    }
    return { notes, skipped };
  }

  function mergeNotes(existing, incoming) {
    const notes = [...existing];
    const seen = new Set(existing.map(identity));
    let duplicates = 0;
    for (const entry of incoming) {
      const key = identity(entry);
      if (seen.has(key)) { duplicates++; continue; }
      seen.add(key);
      notes.push({ ...entry, id: noteId(entry), tags: [...entry.tags] });
    }
    return { notes, added: notes.length - existing.length, duplicates };
  }

  function filterNotes(notes, filters = {}) {
    const query = (filters.query || '').trim().toLocaleLowerCase();
    const filtered = notes.filter((n) =>
      (!query || [n.title, n.author, n.text, ...n.tags].some((s) => s.toLocaleLowerCase().includes(query))) &&
      (!filters.book || bookKey(n) === filters.book) &&
      (!filters.type || n.type === filters.type) &&
      (!filters.tag || n.tags.includes(filters.tag)) &&
      (!filters.favorite || n.favorite));
    if (filters.sort === 'title') filtered.sort((a, b) => a.title.localeCompare(b.title, 'zh-CN') || a.author.localeCompare(b.author, 'zh-CN'));
    if (filters.sort === 'location') filtered.sort((a, b) => (parseInt(a.location || a.page, 10) || Infinity) - (parseInt(b.location || b.page, 10) || Infinity));
    if (filters.sort === 'reverse') filtered.reverse();
    return filtered;
  }

  function exportNotes(notes, format) {
    if (format === 'json') return JSON.stringify({ app: 'kindle-notes', version: 1, notes }, null, 2);
    const groups = new Map();
    for (const note of notes) {
      const key = bookKey(note);
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(note);
    }
    const sections = [];
    for (const group of groups.values()) {
      const { title, author } = group[0];
      sections.push(format === 'md' ? `# ${title}\n\n${author || '未知作者'}\n` : `${title}\n${author || '未知作者'}\n`);
      group.forEach((note, i) => {
        const meta = [note.type === 'note' ? '笔记' : '标注', note.page && `第 ${note.page} 页`, note.location && `位置 ${note.location}`, note.date, note.favorite && '已收藏', note.tags.length && note.tags.map((t) => `#${t}`).join(' ')].filter(Boolean).join(' · ');
        sections.push(format === 'md' ? `> ${note.text.replace(/\n/g, '\n> ')}\n\n${meta}\n` : `${i + 1}. ${note.text}\n\n${meta}\n`);
      });
    }
    return sections.join('\n').trimEnd() + '\n';
  }

  function parseBackup(text) {
    let backup;
    try { backup = JSON.parse(text); } catch { throw new Error('文件不是有效的 JSON 备份。'); }
    if (!backup || backup.app !== 'kindle-notes' || backup.version !== 1 || !Array.isArray(backup.notes)) throw new Error('请选择拾页导出的 JSON 备份。');
    return backup.notes.map((n) => {
      if (!n || !['id', 'title', 'author', 'text', 'location', 'page', 'date'].every((k) => typeof n[k] === 'string') || !n.title.trim() || !n.text.trim() || !['note', 'highlight'].includes(n.type) || typeof n.favorite !== 'boolean' || !Array.isArray(n.tags) || !n.tags.every((t) => typeof t === 'string')) throw new Error('备份含有无效记录，原有笔记已保留。');
      return { id: noteId(n), title: n.title, author: n.author, text: n.text, type: n.type, location: n.location, page: n.page, date: n.date, favorite: n.favorite, tags: [...new Set(n.tags.map((t) => t.trim()).filter(Boolean))] };
    });
  }
  const api = { parseClippings, mergeNotes, filterNotes, exportNotes, parseBackup, bookKey };
  root.KindleCore = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(globalThis);
