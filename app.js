/* Application coordinator: workspace state, browser I/O and DOM views. */
(() => {
  'use strict';
  const Core = KindleCore;
  const View = KindleView;
  const { $, icon, element } = View;
  const repository = KindleIO.repository({
    getItem: (key) => localStorage.getItem(key),
    setItem: (key, value) => localStorage.setItem(key, value),
    removeItem: (key) => localStorage.removeItem(key)
  });
  const workspace = KindleWorkspace.create([], repository.loadView());
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  let readerId = '', readerOriginId = '', tagId = '', exportBook = '';
  let readerSequence = [];
  let tagFromReader = false, busy = false, dragDepth = 0, toastTimer;

  function placeToast() {
    const dialogs = [...document.querySelectorAll('dialog[open]')];
    (dialogs.at(-1) || document.body).append($('toast'));
  }
  function toast(message) {
    clearTimeout(toastTimer);
    placeToast();
    $('toast').textContent = message;
    $('toast').classList.add('show');
    toastTimer = setTimeout(() => $('toast').classList.remove('show'), 3500);
  }
  function saveLibrary() {
    const { notes, isDemo } = workspace.snapshot();
    if (!repository.canSave) {
      showStorageProtection();
      if (!isDemo) toast('原存储未被覆盖。当前笔记尚未保存，请导出 JSON 备份。');
      return false;
    }
    if (isDemo) { $('storageStatus').textContent = '示例模式 · 未保存演示内容'; return true; }
    try {
      repository.save(notes);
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
  function showStorageProtection() {
    $('storageStatus').textContent = '尚未保存 · 原存储未被覆盖';
    $('storageWarning').hidden = false;
    $('storageWarning').textContent = '读取存储失败：原存储未被覆盖。当前会话仅在内存中使用，新增笔记与修改尚未保存，请导出 JSON 备份。自动保存将在刷新后读取成功，或明确确认清空成功后恢复。';
  }
  const handlers = {
    book: (key) => changeFilters({ book: workspace.snapshot().filters.book === key ? '' : key }),
    tag: (tag) => changeFilters({ tag: workspace.snapshot().filters.tag === tag ? '' : tag }),
    select: (id, selected) => { workspace.select(id, selected); View.updateSelection(workspace.snapshot()); },
    favorite: toggleFavorite, tags: openTags, copy: copyNote, read: openReader,
    exportBook: (key) => openExport('book', key)
  };
  function syncControls(snapshot) {
    const { filters, view, isDemo, notes } = snapshot;
    [['searchInput', 'query'], ['bookFilter', 'book'], ['typeFilter', 'type'], ['tagFilter', 'tag'], ['sortSelect', 'sort']].forEach(([id, field]) => {
      if ($(id).value !== filters[field]) $(id).value = filters[field];
    });
    $('emptyState').hidden = notes.length > 0;
    $('workspace').hidden = notes.length === 0;
    $('demoBanner').hidden = !isDemo;
    $('exportBtn').disabled = !notes.length || busy;
    $('clearBtn').disabled = !notes.length || busy;
    $('notesList').dataset.view = view;
    $('gridView').setAttribute('aria-pressed', String(view === 'grid'));
    $('listView').setAttribute('aria-pressed', String(view === 'list'));
    $('allNav').classList.toggle('active', !filters.favorite);
    $('favoriteNav').classList.toggle('active', filters.favorite);
    $('allNav').setAttribute('aria-pressed', String(!filters.favorite));
    $('favoriteNav').setAttribute('aria-pressed', String(filters.favorite));
    document.querySelectorAll('[data-book]').forEach((node) => {
      const active = node.dataset.book === filters.book;
      node.classList.toggle('active', active); node.setAttribute('aria-pressed', String(active));
    });
    document.querySelectorAll('[data-tag]').forEach((node) => {
      const active = node.dataset.tag === filters.tag;
      node.classList.toggle('active', active); node.setAttribute('aria-pressed', String(active));
    });
  }
  function renderResults(animate = false) {
    const snapshot = workspace.snapshot();
    syncControls(snapshot);
    View.renderNotes(snapshot, handlers, animate);
    View.renderFilters(snapshot, removeFilter);
    View.updateSelection(snapshot);
    $('noResults').hidden = snapshot.visible.length > 0;
    $('resultsCount').textContent = `找到 ${snapshot.visible.length.toLocaleString('en-US')} 条 · 共 ${snapshot.notes.length.toLocaleString('en-US')} 条`;
    const book = snapshot.summary.books.find((item) => item.key === snapshot.filters.book);
    $('viewTitle').textContent = book ? book.title : snapshot.filters.favorite ? '我的收藏' : '全部摘录';
    $('pagination').hidden = snapshot.pages <= 1;
    $('pageInfo').textContent = `${snapshot.page} / ${snapshot.pages} 页`;
    $('prevPage').disabled = snapshot.page <= 1;
    $('nextPage').disabled = snapshot.page >= snapshot.pages;
  }
  function refreshLibrary(animate = false) {
    const snapshot = workspace.snapshot();
    View.renderSummary(snapshot.summary, snapshot.filters, handlers);
    renderResults(animate);
  }
  function changeFilters(patch) { if (!busy) { workspace.setFilters(patch); renderResults(true); } }
  function resetFilters() { workspace.resetFilters(); renderResults(true); }
  function removeFilter(key) {
    workspace.removeFilter(key);
    renderResults(true);
    ($('activeFilters').querySelector('.filter-chip') || $('searchInput')).focus({ preventScroll: true });
  }
  function showDialog(id) {
    const dialog = $(id);
    clearTimeout(dialog.closeTimer);
    dialog.classList.remove('closing');
    if (!dialog.open) dialog.showModal();
    placeToast();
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
    readerSequence = workspace.snapshot().visible.map((note) => note.id);
    updateReader();
    showDialog('readerDialog');
  }
  function updateReader() {
    const note = workspace.note(readerId);
    if (!note) return;
    $('readerTitle').textContent = note.title;
    $('readerType').textContent = note.type === 'note' ? 'READING NOTE / 笔记' : 'HIGHLIGHT / 标注';
    $('readerMeta').textContent = [note.author || '未知作者', note.page && `第 ${note.page} 页`, note.location && `位置 ${note.location}`, note.date].filter(Boolean).join(' · ');
    $('readerText').textContent = note.text;
    $('readerTags').replaceChildren(...note.tags.map((tag) => element('span', 'note-tag', `# ${tag}`)));
    $('readerFavorite').replaceChildren(icon('star'), document.createTextNode(note.favorite ? '取消收藏' : '收藏'));
    $('readerFavorite').setAttribute('aria-pressed', String(note.favorite));
    const index = readerSequence.indexOf(readerId);
    $('readerPosition').textContent = `${index + 1} / ${readerSequence.length}`;
    $('readerPrev').disabled = index <= 0;
    $('readerNext').disabled = index < 0 || index >= readerSequence.length - 1;
    $('readerProgress').max = Math.max(1, readerSequence.length);
    $('readerProgress').value = index + 1;
    $('readerProgress').setAttribute('aria-label', '阅读进度');
    $('readerProgress').setAttribute('aria-valuetext', $('readerPosition').textContent);
  }
  function moveReader(delta) {
    const index = readerSequence.indexOf(readerId);
    const next = index >= 0 && readerSequence[index + delta];
    if (next) { readerId = next; updateReader(); $('readerDialog').scrollTop = 0; }
  }
  function openTags(id) {
    tagId = id;
    tagFromReader = $('readerDialog').open;
    $('tagInput').value = workspace.note(id).tags.join('，');
    showDialog('tagDialog');
    $('tagInput').focus();
  }
  function toggleFavorite(id) {
    workspace.update(id, { favorite: !workspace.note(id).favorite });
    saveLibrary();
    refreshLibrary();
    if ($('readerDialog').open) updateReader();
    if (!document.querySelector('dialog[open]')) {
      const card = [...document.querySelectorAll('.note-card')].find((node) => node.dataset.noteId === id);
      (card ? card.querySelector('.note-actions button') : $('favoriteNav')).focus({ preventScroll: true });
    }
  }
  async function copyNote(note) {
    try { await navigator.clipboard.writeText(note.text); toast('摘录已复制'); }
    catch { toast('当前浏览器未允许复制，请在完整阅读中选择文字复制。'); }
  }
  function exportEntries() { return workspace.exportEntries($('exportScope').value, exportBook); }
  function openExport(scope = 'filtered', book = '') {
    exportBook = book;
    const snapshot = workspace.snapshot();
    const options = [['all', `整个笔记库（${snapshot.notes.length} 条）`], ['filtered', `当前筛选结果（${snapshot.visible.length} 条）`], ['selected', `已勾选（${snapshot.selection.size} 条，包含隐藏选择）`]];
    if (book) options.push(['book', `当前书籍全部摘录（${workspace.exportEntries('book', book).length} 条）`]);
    $('exportScope').replaceChildren(...options.map(([value, label]) => { const option = element('option', '', label); option.value = value; return option; }));
    $('exportScope').value = scope;
    updateExportSummary();
    showDialog('exportDialog');
  }
  function updateExportSummary() {
    const chosen = exportEntries();
    $('exportSummary').textContent = `将导出 ${new Set(chosen.map(Core.bookKey)).size} 本书的 ${chosen.length} 条摘录。JSON 可完整保存收藏与标签并重新导入。`;
    $('downloadBtn').disabled = !chosen.length;
  }
  function download() {
    const chosen = exportEntries();
    if (!chosen.length) return;
    const format = document.querySelector('input[name=exportFormat]:checked').value;
    KindleIO.download(chosen, format, $('exportScope').value === 'book' ? chosen[0].title : '拾页_笔记合集');
    closeDialog($('exportDialog'));
    toast(`已生成 ${chosen.length} 条摘录的 ${format.toUpperCase()} 文件`);
  }
  function setBusy(value) {
    busy = value;
    $('busyOverlay').hidden = !value;
    ['importBtn', 'uploadArea', 'sampleBtn'].forEach((id) => { $(id).disabled = value; });
    $('main').inert = value;
    document.querySelector('.sidebar').inert = value;
    if (value) document.body.setAttribute('aria-busy', 'true'); else document.body.removeAttribute('aria-busy');
    syncControls(workspace.snapshot());
  }
  async function importFiles(files) {
    if (busy || !files.length) return;
    const origin = document.activeElement;
    const before = workspace.snapshot();
    setBusy(true);
    // Let the busy state paint before parsing large local files.
    await new Promise((resolve) => setTimeout(resolve, 20));
    try {
      const report = await KindleIO.readFiles(files, before.isDemo ? [] : before.notes);
      let saved = true;
      if (report.validInput) {
        workspace.replace(report.notes, false, before.isDemo);
        saved = saveLibrary();
      }
      $('importReport').hidden = false;
      $('reportPanel').hidden = false;
      $('importReport').classList.toggle('has-error', report.failed > 0);
      $('importReport').textContent = `导入完成 · 新增 ${report.added} 条 · 重复 ${report.duplicates} 条 · 跳过 ${report.skipped} 条 · 失败 ${report.failed} 个文件${report.messages.length ? '\n' + report.messages.join('\n') : ''}`;
      refreshLibrary(true);
      if (saved) toast(report.validInput ? `导入完成：新增 ${report.added} 条，重复 ${report.duplicates} 条` : '未新增摘录，现有内容已保留。请查看导入明细。');
    } finally {
      $('fileInput').value = '';
      setBusy(false);
      const target = origin && origin !== document.body && origin.isConnected && origin.offsetParent ? origin : workspace.snapshot().notes.length ? $('searchInput') : $('uploadArea');
      target.focus({ preventScroll: true });
    }
  }
  function demo() {
    if (workspace.snapshot().notes.length) return;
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
    const notes = Core.mergeNotes([], samples.map(([title, author, text, favorite, tags], index) => ({ id: '', title, author, text, favorite, tags, type: index === 7 ? 'note' : 'highlight', location: `${(index + 1) * 123}-${(index + 1) * 123 + 3}`, page: `${index * 16 + 12}`, date: '2026年12月3日 下午2:30:00' }))).notes;
    workspace.replace(notes, true, true);
    saveLibrary();
    refreshLibrary(true);
    $('searchInput').focus({ preventScroll: true });
  }
  function exitDemo() {
    workspace.replace([], false, true);
    refreshLibrary();
    if (repository.canSave) $('storageStatus').textContent = '纯本地处理 · 无需登录'; else showStorageProtection();
    $('reportPanel').hidden = true; $('importReport').hidden = true;
    $('uploadArea').focus({ preventScroll: true });
  }
  function clearLibrary() {
    if (workspace.snapshot().isDemo) {
      exitDemo();
      closeDialog($('clearDialog'));
      toast('示例已清空，原存储未受影响');
      return;
    }
    try { repository.clear(); }
    catch {
      $('storageStatus').textContent = '清空未完成 · 笔记已保留';
      $('storageWarning').hidden = false;
      $('storageWarning').textContent = '清空未完成：浏览器拒绝更新存储，当前笔记与原存储均已保留。可先导出 JSON 备份。';
      closeDialog($('clearDialog')); toast('清空未完成，笔记已保留。'); return;
    }
    workspace.replace([], false, true);
    $('storageStatus').textContent = '纯本地处理 · 无需登录';
    $('storageWarning').hidden = true;
    $('importReport').hidden = true;
    $('reportPanel').hidden = true;
    refreshLibrary();
    closeDialog($('clearDialog'));
    toast('笔记库已清空，原始文件未受影响');
  }

  View.hydrateIcons();
  try {
    workspace.replace(repository.load());
    if (workspace.snapshot().notes.length) $('storageStatus').textContent = '已恢复此浏览器的笔记库';
  } catch {
    showStorageProtection();
    toast('浏览器存储未能读取。可重新导入原文件或 JSON 备份。');
  }
  refreshLibrary();
  $('importBtn').addEventListener('click', () => $('fileInput').click());
  $('uploadArea').addEventListener('click', () => $('fileInput').click());
  $('fileInput').addEventListener('change', (event) => importFiles([...event.target.files]));
  $('sampleBtn').addEventListener('click', demo);
  $('exitDemoBtn').addEventListener('click', exitDemo);
  $('exportBtn').addEventListener('click', () => openExport());
  $('exportSelected').addEventListener('click', () => openExport('selected'));
  $('exportScope').addEventListener('change', updateExportSummary);
  $('downloadBtn').addEventListener('click', download);
  $('shortcutsBtn').addEventListener('click', () => showDialog('shortcutsDialog'));
  $('clearBtn').addEventListener('click', () => showDialog('clearDialog'));
  $('confirmClear').addEventListener('click', clearLibrary);
  $('allNav').addEventListener('click', () => changeFilters({ favorite: false }));
  $('favoriteNav').addEventListener('click', () => changeFilters({ favorite: true }));
  $('searchInput').addEventListener('input', () => { workspace.setFilters({ query: $('searchInput').value }); renderResults(); });
  [['bookFilter', 'book'], ['typeFilter', 'type'], ['tagFilter', 'tag'], ['sortSelect', 'sort']].forEach(([id, key]) => $(id).addEventListener('change', () => changeFilters({ [key]: $(id).value })));
  $('resetFilters').addEventListener('click', resetFilters);
  $('noResultsReset').addEventListener('click', () => {
    resetFilters();
    $('searchInput').focus();
  });
  $('selectAll').addEventListener('change', () => { workspace.selectVisible($('selectAll').checked); View.updateSelection(workspace.snapshot()); });
  $('clearSelection').addEventListener('click', () => { workspace.clearSelection(); View.updateSelection(workspace.snapshot()); });
  ['grid', 'list'].forEach((view) => $(`${view}View`).addEventListener('click', () => {
    workspace.setView(view); repository.saveView(view); syncControls(workspace.snapshot());
  }));
  $('dismissReport').addEventListener('click', () => { $('reportPanel').hidden = true; $('importReport').hidden = true; $('importBtn').focus({ preventScroll: true }); });
  function movePage(delta) {
    workspace.setPage(workspace.snapshot().page + delta);
    renderResults(true);
    $('resultsCount').scrollIntoView({ block: 'center', behavior: reducedMotion.matches ? 'instant' : 'smooth' });
  }
  $('prevPage').addEventListener('click', () => movePage(-1));
  $('nextPage').addEventListener('click', () => movePage(1));
  $('readerFavorite').addEventListener('click', () => toggleFavorite(readerId));
  $('readerTagBtn').addEventListener('click', () => openTags(readerId));
  $('readerCopy').addEventListener('click', () => copyNote(workspace.note(readerId)));
  $('readerPrev').addEventListener('click', () => moveReader(-1));
  $('readerNext').addEventListener('click', () => moveReader(1));
  $('saveTags').addEventListener('click', () => {
    workspace.update(tagId, { tags: [...new Set($('tagInput').value.split(/[,，\n]/).map((value) => value.trim()).filter(Boolean))] });
    saveLibrary(); refreshLibrary();
    if ($('readerDialog').open) updateReader();
    closeDialog($('tagDialog'));
  });
  document.querySelectorAll('[data-close]').forEach((button) => button.addEventListener('click', () => closeDialog(button.closest('dialog'))));
  document.querySelectorAll('dialog').forEach((dialog) => {
    dialog.addEventListener('cancel', (event) => { event.preventDefault(); closeDialog(dialog); });
    dialog.addEventListener('click', (event) => {
      if (event.target === dialog) {
        const bounds = dialog.getBoundingClientRect();
        if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) closeDialog(dialog);
      }
    });
    dialog.addEventListener('close', () => {
      dialog.classList.remove('closing');
      placeToast();
      if (dialog.id === 'readerDialog') {
        readerSequence = [];
        const button = [...document.querySelectorAll('[data-reader]')].find((node) => node.dataset.reader === readerOriginId);
        (button || $('searchInput')).focus({ preventScroll: true });
      }
      if (dialog.id === 'tagDialog') {
        const button = tagFromReader && $('readerDialog').open ? $('readerTagBtn') : [...document.querySelectorAll('[data-tag-editor]')].find((node) => node.dataset.tagEditor === tagId);
        (button || $('searchInput')).focus({ preventScroll: true });
      }
      if (dialog.id === 'clearDialog' && !workspace.snapshot().notes.length) $('uploadArea').focus({ preventScroll: true });
    });
  });
  document.addEventListener('keydown', (event) => {
    if (busy || event.isComposing || event.keyCode === 229) return;
    const editing = event.target.closest('input,textarea,select,[contenteditable=true]');
    if (editing) return;
    const dialog = [...document.querySelectorAll('dialog[open]')].at(-1);
    if (dialog) {
      if (dialog.id === 'readerDialog' && !dialog.classList.contains('closing') && !event.ctrlKey && !event.metaKey && !event.altKey && ['ArrowLeft', 'ArrowRight'].includes(event.key)) {
        event.preventDefault(); moveReader(event.key === 'ArrowLeft' ? -1 : 1);
      }
      return;
    }
    if ((event.key === '/' && !event.ctrlKey && !event.metaKey && !event.altKey) || ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k')) {
      if (!workspace.snapshot().notes.length) return;
      event.preventDefault(); $('searchInput').focus(); $('searchInput').select();
    }
  });
  document.addEventListener('dragenter', (event) => { if ([...event.dataTransfer.types].includes('Files') && !busy) { event.preventDefault(); dragDepth++; document.body.classList.add('file-dragging'); } });
  document.addEventListener('dragover', (event) => { if ([...event.dataTransfer.types].includes('Files')) { event.preventDefault(); event.dataTransfer.dropEffect = 'copy'; } });
  document.addEventListener('dragleave', (event) => { event.preventDefault(); if (--dragDepth <= 0) { dragDepth = 0; document.body.classList.remove('file-dragging'); } });
  document.addEventListener('drop', (event) => {
    event.preventDefault(); dragDepth = 0; document.body.classList.remove('file-dragging');
    if (document.querySelector('dialog[open]')) { toast('请先关闭弹窗，再导入文件'); return; }
    importFiles([...event.dataTransfer.files]);
  });
})();
