/* Inline Lucide/Feather icon paths: see THIRD_PARTY_NOTICES.md. */
(() => {
  'use strict';
  const Core = KindleCore;
  const $ = (id) => document.getElementById(id);
  const STORAGE = 'kindle-notes-library-v1';
  const THEME = 'kindle-notes-theme';
  const PAGE_SIZE = 24;
  const paths = {
    'book-open': '<path d="M12 7v14m0-14C8 3 3 3 2 3v17c4-1 7 0 10 1m0-14c4-4 9-4 10-4v17c-4-1-7 0-10 1"/>',
    library: '<path d="M4 6v14M8 6v14M12 6v14m4-15 4 14M3 3h10"/>',
    star: '<path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2L12 17.3l-5.6 2.9 1.1-6.2L3 9.6l6.2-.9L12 3Z"/>',
    upload: '<path d="M12 16V3m-5 5 5-5 5 5M3 16v4a1 1 0 0 0 1 1h16a1 1 0 0 0 1-1v-4"/>',
    download: '<path d="M12 3v13m-5-5 5 5 5-5M3 16v4a1 1 0 0 0 1 1h16a1 1 0 0 0 1-1v-4"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    search: '<circle cx="10.8" cy="10.8" r="7.8"/><path d="m16.5 16.5 4.5 4.5"/>',
    tag: '<path d="m20.6 13.4-7.2 7.2a2 2 0 0 1-2.8 0L2 12V2h10l8.6 8.6a2 2 0 0 1 0 2.8Z"/><circle cx="7" cy="7" r="1"/>',
    copy: '<rect x="8" y="8" width="13" height="13" rx="2"/><path d="M16 8V4a1 1 0 0 0-1-1H4a1 1 0 0 0-1 1v11a1 1 0 0 0 1 1h4"/>',
    'trash-2': '<path d="M3 6h18M9 6V3h6v3m-10 0 1 15h12l1-15M10 10v7m4-7v7"/>',
    moon: '<path d="M21 12.8A9 9 0 1 1 11.2 3 7 7 0 0 0 21 12.8Z"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M4.9 4.9l1.4 1.4m11.4 11.4 1.4 1.4m0-14.2-1.4 1.4M6.3 17.7l-1.4 1.4"/>',
    command: '<path d="M9 7V4.5A2.5 2.5 0 1 0 6.5 7H17.5A2.5 2.5 0 1 0 15 4.5V19.5A2.5 2.5 0 1 0 17.5 17H6.5A2.5 2.5 0 1 0 9 19.5V7Z"/>',
    'arrow-up-right': '<path d="M7 17 17 7M7 7h10v10"/>',
    'arrow-right': '<path d="M4 12h16m-6-6 6 6-6 6"/>',
    'shield-check': '<path d="M12 2 3 6v6c0 5 9 10 9 10s9-5 9-10V6l-9-4Z"/><path d="m8 12 3 3 5-6"/>',
    'lock-keyhole': '<rect x="4" y="10" width="16" height="12" rx="2"/><path d="M8 10V6a4 4 0 0 1 8 0v4m-4 5v3"/>',
    sparkles: '<path d="m12 3 2.5 6.5L21 12l-6.5 2.5L12 21l-2.5-6.5L3 12l6.5-2.5L12 3Zm7-2v4m-2-2h4"/>',
    check: '<path d="m5 12 4 4L19 6"/>',
    x: '<path d="m6 6 12 12M6 18 18 6"/>',
    'chevron-left': '<path d="m15 18-6-6 6-6"/>',
    'chevron-right': '<path d="m9 18 6-6-6-6"/>',
    quote: '<path d="M3 12h6v7H2v-7c0-5 2-7 6-8m8 8h6v7h-7v-7c0-5 2-7 6-8"/>',
    pencil: '<path d="m15 5 4 4M4 20l4-1L20 7a2.8 2.8 0 0 0-4-4L4 15l-1 6Z"/>'
  };
  function icon(name) {
    const span = document.createElement('span');
    span.className = 'icon';
    span.setAttribute('aria-hidden', 'true');
    // Only local, fixed SVG paths are inserted as HTML. User data always uses textContent.
    span.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round">${paths[name] || paths['book-open']}</svg>`;
    return span;
  }
  function hydrateIcons(scope = document) {
    scope.querySelectorAll('[data-icon]').forEach((el) => { el.replaceChildren(icon(el.dataset.icon)); el.removeAttribute('data-icon'); el.setAttribute('aria-hidden', 'true'); });
  }
  function element(tag, className, text) {
    const el = document.createElement(tag);
    if (className) el.className = className;
    if (text !== undefined) el.textContent = text;
    return el;
  }
  function actionButton(label, iconName, className = 'icon-button') {
    const button = element('button', className);
    button.type = 'button';
    button.setAttribute('aria-label', label);
    button.title = label;
    if (iconName) button.append(icon(iconName));
    return button;
  }
  let notes = [];
  let isDemo = false;
  let favoriteOnly = false;
  let pageNumber = 1;
  let visible = [];
  let selection = new Set();
  let readerId = '';
  let readerOriginId = '';
  let tagId = '';
  let tagFromReader = false;
  let exportBook = '';
  let busy = false;
  let toastTimer;
  let dragDepth = 0;
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

  function toast(message) {
    clearTimeout(toastTimer);
    $('toast').textContent = message;
    $('toast').classList.add('show');
    toastTimer = setTimeout(() => $('toast').classList.remove('show'), 3500);
  }
  function saveLibrary() {
    if (isDemo) { $('storageStatus').textContent = '示例模式 · 未保存演示内容'; return true; }
    try {
      localStorage.setItem(STORAGE, Core.exportNotes(notes, 'json'));
      $('storageStatus').textContent = notes.length ? '已保存在此浏览器 · 可导出备份' : '纯本地处理 · 无需登录';
      $('storageWarning').hidden = true;
      return true;
    } catch {
      $('storageStatus').textContent = '尚未保存 · 请导出 JSON 备份';
      $('storageWarning').hidden = false;
      $('storageWarning').textContent = '尚未保存：浏览器存储空间不足或被禁用。笔记仍在当前页面，刷新或关闭前请导出 JSON 备份。';
      toast('本地存储空间不足或被禁用。内容仍在当前页面，请导出 JSON 备份。');
      return false;
    }
  }
  function filters() {
    return { query: $('searchInput').value, book: $('bookFilter').value, type: $('typeFilter').value, tag: $('tagFilter').value, sort: $('sortSelect').value, favorite: favoriteOnly };
  }
  function refreshOptions(select, items, firstLabel) {
    const value = select.value;
    const first = element('option', '', firstLabel);
    first.value = '';
    const options = items.map(([key, label]) => { const item = element('option', '', label); item.value = key; return item; });
    select.replaceChildren(first, ...options);
    if (items.some(([key]) => key === value)) select.value = value;
  }
  function refreshLibrary() {
    const groups = new Map();
    const allTags = new Set();
    let favorites = 0;
    for (const note of notes) {
      const key = Core.bookKey(note);
      if (!groups.has(key)) groups.set(key, { title: note.title, author: note.author, count: 0 });
      groups.get(key).count++;
      note.tags.forEach((t) => allTags.add(t));
      if (note.favorite) favorites++;
    }
    $('totalBooks').textContent = groups.size.toLocaleString('en-US');
    $('totalNotes').textContent = notes.length.toLocaleString('en-US');
    $('totalFavorites').textContent = favorites.toLocaleString('en-US');
    $('navAllCount').textContent = notes.length.toLocaleString('en-US');
    $('navFavoriteCount').textContent = favorites.toLocaleString('en-US');
    $('sidebarBookCount').textContent = `${groups.size} 本`;
    refreshOptions($('bookFilter'), [...groups].map(([key, book]) => [key, `${book.title} · ${book.author || '未知作者'}`]), '全部书籍');
    refreshOptions($('tagFilter'), [...allTags].sort().map((tag) => [tag, tag]), '全部标签');
    const shelf = $('sidebarBooks');
    shelf.replaceChildren();
    if (!groups.size) shelf.append(element('p', 'sidebar-empty', '导入后，书籍会出现在这里'));
    [...groups].slice(0, 6).forEach(([key, book]) => {
      const button = element('button', 'sidebar-book');
      button.title = `${book.title} · ${book.author || '未知作者'}`;
      button.append(element('span', 'book-dot'), element('span', '', book.title));
      button.dataset.book = key;
      button.addEventListener('click', () => { $('bookFilter').value = key; pageNumber = 1; renderResults(true); });
      shelf.append(button);
    });
    if (groups.size > 6) shelf.append(element('p', 'sidebar-empty', `另有 ${groups.size - 6} 本，可在书籍筛选中查看`));
    const tags = $('sidebarTags');
    tags.replaceChildren();
    if (!allTags.size) tags.append(element('p', 'sidebar-empty', '为摘录添加你的思考线索'));
    [...allTags].sort().slice(0, 8).forEach((tag) => {
      const button = element('button', 'sidebar-tag', `# ${tag}`);
      button.dataset.tag = tag;
      button.addEventListener('click', () => { $('tagFilter').value = tag; pageNumber = 1; renderResults(true); });
      tags.append(button);
    });
    if (allTags.size > 8) tags.append(element('p', 'sidebar-empty', `全部 ${allTags.size} 个标签见筛选栏`));
    $('emptyState').hidden = notes.length > 0;
    $('workspace').hidden = notes.length === 0;
    $('demoBanner').hidden = !isDemo;
    $('exportBtn').disabled = !notes.length || busy;
    $('clearBtn').disabled = !notes.length || busy;
    renderResults();
  }
  function renderResults(animate = false) {
    visible = Core.filterNotes(notes, filters());
    const totalPages = Math.max(1, Math.ceil(visible.length / PAGE_SIZE));
    pageNumber = Math.min(pageNumber, totalPages);
    const subset = visible.slice((pageNumber - 1) * PAGE_SIZE, pageNumber * PAGE_SIZE);
    const groups = new Map();
    subset.forEach((note) => {
      const key = Core.bookKey(note);
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(note);
    });
    const list = $('notesList');
    const fragment = document.createDocumentFragment();
    let index = 0;
    for (const [key, group] of groups) {
      const section = element('section', 'book-group');
      const header = element('div', 'book-group-header');
      const heading = element('div', 'book-group-heading');
      heading.append(element('h2', '', group[0].title), element('p', '', group[0].author || '未知作者'));
      const exportButton = actionButton(`导出《${group[0].title}》`, 'download', 'text-button');
      exportButton.append(document.createTextNode('导出本书'));
      exportButton.addEventListener('click', () => openExport('book', key));
      header.append(element('span', 'book-spine'), heading, exportButton);
      const grid = element('div', 'note-grid');
      group.forEach((note) => grid.append(noteCard(note, animate, index++)));
      section.append(header, grid);
      fragment.append(section);
    }
    list.replaceChildren(fragment);
    $('noResults').hidden = visible.length > 0;
    $('resultsCount').textContent = `找到 ${visible.length.toLocaleString('en-US')} 条 · 共 ${notes.length.toLocaleString('en-US')} 条`;
    $('viewTitle').textContent = favoriteOnly ? '我的收藏' : '全部摘录';
    $('allNav').classList.toggle('active', !favoriteOnly);
    $('favoriteNav').classList.toggle('active', favoriteOnly);
    $('allNav').setAttribute('aria-pressed', String(!favoriteOnly));
    $('favoriteNav').setAttribute('aria-pressed', String(favoriteOnly));
    document.querySelectorAll('[data-book]').forEach((el) => { const active = el.dataset.book === $('bookFilter').value; el.classList.toggle('active', active); el.setAttribute('aria-pressed', String(active)); });
    document.querySelectorAll('[data-tag]').forEach((el) => { const active = el.dataset.tag === $('tagFilter').value; el.classList.toggle('active', active); el.setAttribute('aria-pressed', String(active)); });
    $('pagination').hidden = totalPages <= 1;
    $('pageInfo').textContent = `${pageNumber} / ${totalPages} 页`;
    $('prevPage').disabled = pageNumber <= 1;
    $('nextPage').disabled = pageNumber >= totalPages;
    updateSelection();
  }
  function noteCard(note, animate, index) {
    const card = element('article', `note-card${selection.has(note.id) ? ' selected' : ''}${animate ? ' card-enter' : ''}`);
    card.dataset.noteId = note.id;
    if (animate) card.style.setProperty('--delay', `${Math.min(index * 25, 150)}ms`);
    const top = element('div', 'note-topline');
    const type = element('span', 'note-type', note.type === 'note' ? '笔记' : '标注');
    type.prepend(icon(note.type === 'note' ? 'pencil' : 'quote'));
    const select = element('input');
    select.type = 'checkbox';
    select.checked = selection.has(note.id);
    select.setAttribute('aria-label', `选择摘录：${note.text.slice(0, 40)}`);
    select.addEventListener('change', () => { select.checked ? selection.add(note.id) : selection.delete(note.id); card.classList.toggle('selected', select.checked); updateSelection(); });
    const date = element('span', 'note-date', note.date || '日期未提供');
    date.title = note.date;
    const left = element('div');
    left.append(select, type);
    top.append(left, date);
    const text = element('p', 'note-body', note.text);
    const tags = element('div', 'note-tags');
    note.tags.forEach((tag) => tags.append(element('span', 'note-tag', `# ${tag}`)));
    const bottom = element('div', 'note-card-bottom');
    const location = [note.page && `第 ${note.page} 页`, note.location && `位置 ${note.location}`].filter(Boolean).join(' · ') || '位置未提供';
    const actions = element('div', 'note-actions');
    const favorite = actionButton(note.favorite ? '取消收藏' : '收藏摘录', 'star', `icon-button${note.favorite ? ' is-favorite' : ''}`);
    favorite.setAttribute('aria-pressed', String(note.favorite));
    favorite.addEventListener('click', () => toggleFavorite(note.id));
    const tag = actionButton('编辑标签', 'tag');
    tag.dataset.tagEditor = note.id;
    tag.addEventListener('click', () => openTags(note.id));
    const copy = actionButton('复制摘录', 'copy');
    copy.addEventListener('click', () => copyNote(note));
    const read = actionButton('完整阅读', '', 'text-button');
    read.textContent = '完整阅读';
    read.dataset.reader = note.id;
    read.addEventListener('click', () => openReader(note.id));
    actions.append(favorite, tag, copy, read);
    bottom.append(element('span', 'note-location', location), actions);
    card.append(top, text, tags, bottom);
    return card;
  }
  function updateSelection() {
    const selectedVisible = visible.reduce((count, n) => count + Number(selection.has(n.id)), 0);
    $('selectAll').checked = visible.length > 0 && selectedVisible === visible.length;
    $('selectAll').indeterminate = selectedVisible > 0 && selectedVisible < visible.length;
    $('selectAll').disabled = !visible.length;
    $('selectionBar').hidden = selection.size === 0;
    const hidden = selection.size - selectedVisible;
    $('selectionCount').textContent = `已选 ${selection.size} 条${hidden ? `（${hidden} 条不在当前筛选）` : ''}`;
  }
  function resetFilters() {
    $('searchInput').value = '';
    ['bookFilter', 'typeFilter', 'tagFilter'].forEach((id) => { $(id).value = ''; });
    $('sortSelect').value = 'original';
    favoriteOnly = false;
    pageNumber = 1;
    renderResults(true);
  }
  function showDialog(id) {
    const dialog = $(id);
    clearTimeout(dialog.closeTimer);
    dialog.classList.remove('closing');
    if (!dialog.open) dialog.showModal();
  }
  function closeDialog(dialog) {
    if (!dialog.open) return;
    clearTimeout(dialog.closeTimer);
    if (reducedMotion.matches) { dialog.close(); return; }
    dialog.classList.add('closing');
    dialog.closeTimer = setTimeout(() => { dialog.close(); dialog.classList.remove('closing'); }, 160);
  }
  function openReader(id) {
    readerId = id;
    readerOriginId = id;
    updateReader();
    showDialog('readerDialog');
  }
  function updateReader() {
    const note = notes.find((n) => n.id === readerId);
    if (!note) return;
    $('readerTitle').textContent = note.title;
    $('readerType').textContent = note.type === 'note' ? 'READING NOTE / 笔记' : 'HIGHLIGHT / 标注';
    $('readerMeta').textContent = [note.author || '未知作者', note.page && `第 ${note.page} 页`, note.location && `位置 ${note.location}`, note.date].filter(Boolean).join(' · ');
    $('readerText').textContent = note.text;
    $('readerTags').replaceChildren(...note.tags.map((tag) => element('span', 'note-tag', `# ${tag}`)));
    $('readerFavorite').replaceChildren(icon('star'), document.createTextNode(note.favorite ? '取消收藏' : '收藏'));
    $('readerFavorite').setAttribute('aria-pressed', String(note.favorite));
    const index = visible.findIndex((n) => n.id === readerId);
    $('readerPosition').textContent = index >= 0 ? `${index + 1} / ${visible.length}` : '当前摘录';
    $('readerPrev').disabled = index <= 0;
    $('readerNext').disabled = index < 0 || index >= visible.length - 1;
  }
  function openTags(id) {
    tagId = id;
    tagFromReader = $('readerDialog').open;
    $('tagInput').value = notes.find((n) => n.id === id).tags.join('，');
    showDialog('tagDialog');
    $('tagInput').focus();
  }
  function toggleFavorite(id) {
    const note = notes.find((n) => n.id === id);
    note.favorite = !note.favorite;
    saveLibrary();
    refreshLibrary();
    if ($('readerDialog').open) updateReader();
    if (!document.querySelector('dialog[open]')) {
      const card = [...document.querySelectorAll('.note-card')].find((c) => c.dataset.noteId === id);
      if (card) card.querySelector('.note-actions button').focus({ preventScroll: true });
      else $('favoriteNav').focus({ preventScroll: true });
    }
  }
  async function copyNote(note) {
    try { await navigator.clipboard.writeText(note.text); toast('摘录已复制'); }
    catch { toast('当前浏览器未允许复制，请在完整阅读中选择文字复制。'); }
  }
  function exportEntries() {
    const scope = $('exportScope').value;
    if (scope === 'all') return notes;
    if (scope === 'selected') return notes.filter((n) => selection.has(n.id));
    if (scope === 'book') return notes.filter((n) => Core.bookKey(n) === exportBook);
    return Core.filterNotes(notes, filters());
  }
  function openExport(scope = 'filtered', book = '') {
    exportBook = book;
    const options = [['all', `整个笔记库（${notes.length} 条）`], ['filtered', `当前筛选结果（${visible.length} 条）`], ['selected', `已勾选（${selection.size} 条，包含隐藏选择）`]];
    if (book) {
      const bookNotes = notes.filter((n) => Core.bookKey(n) === book);
      options.push(['book', `当前书籍全部摘录（${bookNotes.length} 条）`]);
    }
    $('exportScope').replaceChildren(...options.map(([value, label]) => { const option = element('option', '', label); option.value = value; return option; }));
    $('exportScope').value = scope;
    updateExportSummary();
    showDialog('exportDialog');
  }
  function updateExportSummary() {
    const chosen = exportEntries();
    const books = new Set(chosen.map(Core.bookKey)).size;
    $('exportSummary').textContent = `将导出 ${books} 本书的 ${chosen.length} 条摘录。JSON 可完整保存收藏与标签并重新导入。`;
    $('downloadBtn').disabled = !chosen.length;
  }
  function download() {
    const chosen = exportEntries();
    if (!chosen.length) return;
    const format = document.querySelector('input[name=exportFormat]:checked').value;
    const content = Core.exportNotes(chosen, format);
    const type = { txt: 'text/plain', md: 'text/markdown', json: 'application/json' }[format];
    const blob = new Blob([content], { type: `${type};charset=utf-8` });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    const title = $('exportScope').value === 'book' ? chosen[0].title : '拾页_笔记合集';
    link.href = url;
    link.download = `${title.replace(/[<>:"/\\|?*\u0000-\u001f]/g, '_').slice(0, 80)}.${format}`;
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    closeDialog($('exportDialog'));
    toast(`已生成 ${chosen.length} 条摘录的 ${format.toUpperCase()} 文件`);
  }
  async function importFiles(files) {
    if (busy || !files.length) return;
    busy = true;
    $('busyOverlay').hidden = false;
    $('importBtn').disabled = true;
    $('exportBtn').disabled = true;
    $('clearBtn').disabled = true;
    $('uploadArea').disabled = true;
    $('sampleBtn').disabled = true;
    document.body.setAttribute('aria-busy', 'true');
    // Let the busy state paint before parsing large local files.
    await new Promise((resolve) => setTimeout(resolve, 20));
    let combined = isDemo ? [] : notes;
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
        const merged = Core.mergeNotes(combined, parsed.notes);
        combined = merged.notes;
        added += merged.added;
        duplicates += merged.duplicates;
        validInput = true;
      } catch (error) { failed++; messages.push(`${file.name}：${error.message}`); }
    }
    let saved = true;
    if (validInput) {
      notes = combined;
      if (isDemo) { isDemo = false; selection.clear(); resetFilters(); }
      saved = saveLibrary();
    }
    busy = false;
    $('busyOverlay').hidden = true;
    $('importBtn').disabled = false;
    $('uploadArea').disabled = false;
    $('sampleBtn').disabled = false;
    document.body.removeAttribute('aria-busy');
    $('fileInput').value = '';
    $('importReport').hidden = false;
    $('importReport').classList.toggle('has-error', failed > 0);
    $('importReport').textContent = `导入完成 · 新增 ${added} 条 · 重复 ${duplicates} 条 · 跳过 ${skipped} 条 · 失败 ${failed} 个文件${messages.length ? '\n' + messages.join('\n') : ''}`;
    refreshLibrary();
    renderResults(true);
    if (saved) toast(validInput ? `导入完成：新增 ${added} 条，重复 ${duplicates} 条` : '未新增摘录，现有内容已保留。请查看导入明细。');
  }
  function demo() {
    if (notes.length) return;
    const samples = [
      ['专注的练习', '示例作者 · 陈序', '我们不必在每一分钟填满信息。留下一点空白，注意力才有重新生长的地方。', false, ['专注', '值得重读']],
      ['专注的练习', '示例作者 · 陈序', '真正重要的，不是一天做了多少件事，而是哪些事情值得拥有我们完整的注意力。', true, ['方法']],
      ['专注的练习', '示例作者 · 陈序', '把今天最重要的一件事写下来。在打开下一个窗口前，先给它二十分钟。', false, ['行动']],
      ['把日子写成诗', '示例作者 · 林间', '一页纸能装下的世界，往往比我们想象的更大。那些随手记下的片刻，会在未来的某一天发光。', true, ['写作', '日常']],
      ['把日子写成诗', '示例作者 · 林间', '散步时没有找到答案，但找回了提出问题的耐心。', false, ['日常']],
      ['设计中的秩序', '示例作者 · 许知', '好的界面像一条安静的路：它告诉你往哪里去，却不打断你看沿途的风景。', false, ['设计']],
      ['设计中的秩序', '示例作者 · 许知', '克制不是把东西拿走，而是清楚地知道，每一个留下的东西为什么存在。', true, ['设计', '值得重读']],
      ['设计中的秩序', '示例作者 · 许知', '思考：把反馈做得更及时，把解释留在真正需要的时候。', false, ['思考']]
    ];
    notes = Core.mergeNotes([], samples.map(([title, author, text, favorite, tags], index) => ({ id: '', title, author, text, favorite, tags, type: index === 7 ? 'note' : 'highlight', location: `${(index + 1) * 123}-${(index + 1) * 123 + 3}`, page: `${index * 16 + 12}`, date: '2026年12月3日 下午2:30:00' }))).notes;
    isDemo = true;
    saveLibrary();
    resetFilters();
    refreshLibrary();
    renderResults(true);
  }
  function clearLibrary() {
    if (!isDemo) {
      try { localStorage.removeItem(STORAGE); }
      catch {
        $('storageStatus').textContent = '清空未完成 · 笔记已保留';
        $('storageWarning').hidden = false;
        $('storageWarning').textContent = '清空未完成：浏览器拒绝更新存储，当前笔记与原存储均已保留。可先导出 JSON 备份。';
        closeDialog($('clearDialog'));
        toast('清空未完成，笔记已保留。');
        return;
      }
    }
    notes = [];
    isDemo = false;
    selection.clear();
    $('storageStatus').textContent = '纯本地处理 · 无需登录';
    $('storageWarning').hidden = true;
    resetFilters();
    refreshLibrary();
    $('importReport').hidden = true;
    closeDialog($('clearDialog'));
    toast('笔记库已清空，原始文件未受影响');
  }
  function applyTheme(theme, persist) {
    document.documentElement.dataset.theme = theme;
    const dark = theme === 'dark';
    $('themeBtn').setAttribute('aria-label', dark ? '切换为浅色主题' : '切换为深色主题');
    $('themeBtn').replaceChildren(icon(dark ? 'sun' : 'moon'));
    if (persist) {
      try { localStorage.setItem(THEME, theme); } catch { toast('主题已切换；浏览器未允许保存此偏好。'); }
    }
  }
  hydrateIcons();
  try { applyTheme(localStorage.getItem(THEME) === 'dark' ? 'dark' : 'light', false); } catch { applyTheme('light', false); }
  try {
    const saved = localStorage.getItem(STORAGE);
    if (saved) notes = Core.mergeNotes([], Core.parseBackup(saved)).notes;
    if (notes.length) $('storageStatus').textContent = '已恢复此浏览器的笔记库';
  } catch {
    $('storageStatus').textContent = '读取存储失败 · 原存储未被覆盖';
    $('storageWarning').hidden = false;
    $('storageWarning').textContent = '读取存储失败：浏览器存储不可用或备份已损坏，原存储未被覆盖。可重新导入原文件或 JSON 备份。';
    toast('浏览器存储未能读取。可重新导入原文件或 JSON 备份。');
  }
  refreshLibrary();
  $('importBtn').addEventListener('click', () => $('fileInput').click());
  $('uploadArea').addEventListener('click', () => $('fileInput').click());
  $('fileInput').addEventListener('change', (event) => importFiles([...event.target.files]));
  $('sampleBtn').addEventListener('click', demo);
  $('exitDemoBtn').addEventListener('click', () => { notes = []; isDemo = false; selection.clear(); resetFilters(); refreshLibrary(); $('storageStatus').textContent = '纯本地处理 · 无需登录'; });
  $('exportBtn').addEventListener('click', () => openExport());
  $('exportSelected').addEventListener('click', () => openExport('selected'));
  $('exportScope').addEventListener('change', updateExportSummary);
  $('downloadBtn').addEventListener('click', download);
  $('themeBtn').addEventListener('click', () => applyTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark', true));
  $('shortcutsBtn').addEventListener('click', () => showDialog('shortcutsDialog'));
  $('clearBtn').addEventListener('click', () => showDialog('clearDialog'));
  $('confirmClear').addEventListener('click', clearLibrary);
  $('allNav').addEventListener('click', () => { favoriteOnly = false; pageNumber = 1; renderResults(true); });
  $('favoriteNav').addEventListener('click', () => { favoriteOnly = true; pageNumber = 1; renderResults(true); });
  $('searchInput').addEventListener('input', () => { pageNumber = 1; renderResults(); });
  ['bookFilter', 'typeFilter', 'tagFilter', 'sortSelect'].forEach((id) => $(id).addEventListener('change', () => { pageNumber = 1; renderResults(true); }));
  $('resetFilters').addEventListener('click', resetFilters);
  $('noResultsReset').addEventListener('click', resetFilters);
  $('selectAll').addEventListener('change', () => { visible.forEach((n) => $('selectAll').checked ? selection.add(n.id) : selection.delete(n.id)); renderResults(); });
  $('clearSelection').addEventListener('click', () => { selection.clear(); renderResults(); });
  function movePage(delta) { pageNumber += delta; renderResults(true); $('resultsCount').scrollIntoView({ block: 'center', behavior: reducedMotion.matches ? 'instant' : 'smooth' }); }
  $('prevPage').addEventListener('click', () => movePage(-1));
  $('nextPage').addEventListener('click', () => movePage(1));
  $('readerFavorite').addEventListener('click', () => toggleFavorite(readerId));
  $('readerTagBtn').addEventListener('click', () => openTags(readerId));
  $('readerCopy').addEventListener('click', () => copyNote(notes.find((n) => n.id === readerId)));
  function moveReader(delta) { const index = visible.findIndex((n) => n.id === readerId); const next = visible[index + delta]; if (next) { readerId = next.id; updateReader(); $('readerDialog').scrollTop = 0; } }
  $('readerPrev').addEventListener('click', () => moveReader(-1));
  $('readerNext').addEventListener('click', () => moveReader(1));
  $('saveTags').addEventListener('click', () => {
    const note = notes.find((n) => n.id === tagId);
    note.tags = [...new Set($('tagInput').value.split(/[,，\n]/).map((s) => s.trim()).filter(Boolean))];
    saveLibrary();
    refreshLibrary();
    if ($('readerDialog').open) updateReader();
    closeDialog($('tagDialog'));
  });
  document.querySelectorAll('[data-close]').forEach((button) => button.addEventListener('click', () => closeDialog(button.closest('dialog'))));
  document.querySelectorAll('dialog').forEach((dialog) => {
    dialog.addEventListener('cancel', (event) => { event.preventDefault(); closeDialog(dialog); });
    dialog.addEventListener('click', (event) => { if (event.target === dialog) { const bounds = dialog.getBoundingClientRect(); if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) closeDialog(dialog); } });
    dialog.addEventListener('close', () => {
      dialog.classList.remove('closing');
      if (dialog.id === 'readerDialog') {
        const button = [...document.querySelectorAll('[data-reader]')].find((el) => el.dataset.reader === readerOriginId);
        (button || $('searchInput')).focus({ preventScroll: true });
      }
      if (dialog.id === 'tagDialog') {
        const button = tagFromReader && $('readerDialog').open ? $('readerTagBtn') : [...document.querySelectorAll('[data-tag-editor]')].find((el) => el.dataset.tagEditor === tagId);
        (button || $('searchInput')).focus({ preventScroll: true });
      }
    });
  });
  document.addEventListener('keydown', (event) => {
    if (event.isComposing || event.keyCode === 229 || document.querySelector('dialog[open]')) return;
    const editing = event.target.closest('input,textarea,select,[contenteditable=true]');
    if (editing) return;
    if ((event.key === '/' && !event.ctrlKey && !event.metaKey && !event.altKey) || ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k')) {
      if (!notes.length) return;
      event.preventDefault();
      $('searchInput').focus();
      $('searchInput').select();
    }
  });
  document.addEventListener('dragenter', (event) => { if ([...event.dataTransfer.types].includes('Files') && !busy) { event.preventDefault(); dragDepth++; document.body.classList.add('file-dragging'); } });
  document.addEventListener('dragover', (event) => { if ([...event.dataTransfer.types].includes('Files')) { event.preventDefault(); event.dataTransfer.dropEffect = 'copy'; } });
  document.addEventListener('dragleave', (event) => { event.preventDefault(); if (--dragDepth <= 0) { dragDepth = 0; document.body.classList.remove('file-dragging'); } });
  document.addEventListener('drop', (event) => { event.preventDefault(); dragDepth = 0; document.body.classList.remove('file-dragging'); if (document.querySelector('dialog[open]')) { toast('请先关闭弹窗，再导入文件'); return; } importFiles([...event.dataTransfer.files]); });
})();
