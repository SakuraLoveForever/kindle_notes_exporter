/* Browser I/O boundaries; importing never mutates the current workspace. */
(function (root) {
  'use strict';
  const Core = typeof module !== 'undefined' && module.exports ? require('../core.js') : root.KindleCore;
  const STORAGE = 'kindle-notes-library-v1';
  const VIEW_STORAGE = 'kindle-notes-view-v1';

  function repository(storage) {
    let readFailed = false;
    return {
      get canSave() { return !readFailed; },
      load() {
        try {
          const saved = storage.getItem(STORAGE);
          const notes = saved ? Core.mergeNotes([], Core.parseBackup(saved)).notes : [];
          readFailed = false;
          return notes;
        } catch (error) { readFailed = true; throw error; }
      },
      save(notes) {
        if (readFailed) throw new Error('读取失败，原存储未被覆盖；当前笔记请导出 JSON 备份。');
        storage.setItem(STORAGE, Core.exportNotes(notes, 'json'));
      },
      clear() { storage.removeItem(STORAGE); readFailed = false; },
      loadView() {
        try { return storage.getItem(VIEW_STORAGE) === 'list' ? 'list' : 'grid'; }
        catch { return 'grid'; }
      },
      saveView(value) {
        try { storage.setItem(VIEW_STORAGE, value); } catch { /* View choice stays usable for this session. */ }
      }
    };
  }

  async function readFiles(files, existing = []) {
    let notes = existing;
    let added = 0, duplicates = 0, skipped = 0, failed = 0;
    let validInput = false;
    const messages = [];
    for (const file of files) {
      try {
        const extension = file.name.split('.').pop().toLowerCase();
        if (!['txt', 'json'].includes(extension)) throw new Error('请选择 TXT 笔记或拾页 JSON 备份');
        const raw = await file.text();
        const parsed = extension === 'json' ? { notes: Core.parseBackup(raw), skipped: 0 } : Core.parseClippings(raw);
        skipped += parsed.skipped;
        if (!parsed.notes.length) { messages.push(`${file.name}：没有可导入的摘录`); continue; }
        const merged = Core.mergeNotes(notes, parsed.notes);
        notes = merged.notes;
        added += merged.added;
        duplicates += merged.duplicates;
        validInput = true;
      } catch (error) { failed++; messages.push(`${file.name}：${error.message}`); }
    }
    return { notes, validInput, added, duplicates, skipped, failed, messages };
  }

  function download(notes, format, title) {
    const content = Core.exportNotes(notes, format);
    const type = { txt: 'text/plain', md: 'text/markdown', json: 'application/json' }[format];
    const url = URL.createObjectURL(new Blob([content], { type: `${type};charset=utf-8` }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `${title.replace(/[<>:"/\\|?*\u0000-\u001f]/g, '_').slice(0, 80)}.${format}`;
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  const api = { repository, readFiles, download, STORAGE, VIEW_STORAGE };
  root.KindleIO = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(globalThis);
