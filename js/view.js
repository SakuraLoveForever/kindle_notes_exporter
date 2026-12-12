/* Inline Lucide/Feather icon paths: see THIRD_PARTY_NOTICES.md. */
(function (root) {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const paths = {
    'book-open': '<path d="M12 7v14m0-14C8 3 3 3 2 3v17c4-1 7 0 10 1m0-14c4-4 9-4 10-4v17c-4-1-7 0-10 1"/>',
    'grid-2x2': '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
    list: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
    filter: '<path d="M4 7h16M7 12h10M10 17h4"/>',
    library: '<path d="M4 6v14M8 6v14M12 6v14m4-15 4 14M3 3h10"/>',
    star: '<path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2L12 17.3l-5.6 2.9 1.1-6.2L3 9.6l6.2-.9L12 3Z"/>',
    upload: '<path d="M12 16V3m-5 5 5-5 5 5M3 16v4a1 1 0 0 0 1 1h16a1 1 0 0 0 1-1v-4"/>',
    download: '<path d="M12 3v13m-5-5 5 5 5-5M3 16v4a1 1 0 0 0 1 1h16a1 1 0 0 0 1-1v-4"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    search: '<circle cx="10.8" cy="10.8" r="7.8"/><path d="m16.5 16.5 4.5 4.5"/>',
    tag: '<path d="m20.6 13.4-7.2 7.2a2 2 0 0 1-2.8 0L2 12V2h10l8.6 8.6a2 2 0 0 1 0 2.8Z"/><circle cx="7" cy="7" r="1"/>',
    copy: '<rect x="8" y="8" width="13" height="13" rx="2"/><path d="M16 8V4a1 1 0 0 0-1-1H4a1 1 0 0 0-1 1v11a1 1 0 0 0 1 1h4"/>',
    'trash-2': '<path d="M3 6h18M9 6V3h6v3m-10 0 1 15h12l1-15M10 10v7m4-7v7"/>',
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

  function highlight(node, text, query = '') {
    const needle = query.trim();
    if (!needle) { node.textContent = text; return; }
    const escaped = needle.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const matches = text.matchAll(new RegExp(escaped, 'gi'));
    let offset = 0, count = 0;
    const fragment = document.createDocumentFragment();
    for (const match of matches) {
      if (count++ === 48) break;
      fragment.append(document.createTextNode(text.slice(offset, match.index)));
      fragment.append(element('mark', 'search-hit', match[0]));
      offset = match.index + match[0].length;
    }
    fragment.append(document.createTextNode(text.slice(offset)));
    node.replaceChildren(fragment);
  }
  function refreshOptions(select, items, firstLabel, current) {
    const first = element('option', '', firstLabel);
    first.value = '';
    select.replaceChildren(first, ...items.map(([key, label]) => {
      const item = element('option', '', label); item.value = key; return item;
    }));
    select.value = current;
  }
  function renderSummary(summary, filters, handlers) {
    const { books, tags, favorites, total } = summary;
    [['totalBooks', books.length], ['totalNotes', total], ['totalFavorites', favorites], ['navAllCount', total], ['navFavoriteCount', favorites]].forEach(([id, value]) => { $(id).textContent = value.toLocaleString('en-US'); });
    $('sidebarBookCount').textContent = `${books.length} 本`;
    refreshOptions($('bookFilter'), books.map((book) => [book.key, `${book.title} · ${book.author || '未知作者'}`]), '全部书籍', filters.book);
    refreshOptions($('tagFilter'), tags.map((tag) => [tag, tag]), '全部标签', filters.tag);
    const shelf = $('sidebarBooks');
    shelf.replaceChildren();
    if (!books.length) shelf.append(element('p', 'sidebar-empty', '导入后，书籍会出现在这里'));
    books.slice(0, 6).forEach((book) => {
      const button = element('button', 'sidebar-book');
      button.type = 'button';
      button.title = `${book.title} · ${book.author || '未知作者'}`;
      const copy = element('span', 'sidebar-book-copy');
      copy.append(element('span', 'sidebar-book-title', book.title), element('span', 'sidebar-book-author', book.author || '未知作者'));
      button.append(element('span', 'book-dot'), copy, element('span', 'sidebar-book-count', book.count));
      button.dataset.book = book.key;
      button.addEventListener('click', () => handlers.book(book.key));
      shelf.append(button);
    });
    if (books.length > 6) shelf.append(element('p', 'sidebar-empty', `另有 ${books.length - 6} 本，可在书籍筛选中查看`));
    const tagList = $('sidebarTags');
    tagList.replaceChildren();
    if (!tags.length) tagList.append(element('p', 'sidebar-empty', '为摘录添加你的思考线索'));
    tags.slice(0, 8).forEach((tag) => {
      const button = element('button', 'sidebar-tag', `# ${tag}`);
      button.type = 'button';
      button.dataset.tag = tag;
      button.addEventListener('click', () => handlers.tag(tag));
      tagList.append(button);
    });
    if (tags.length > 8) tagList.append(element('p', 'sidebar-empty', `全部 ${tags.length} 个标签见筛选栏`));
  }
  function noteCard(note, snapshot, handlers, animate, index) {
    const { selection, filters } = snapshot;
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
    select.addEventListener('change', () => handlers.select(note.id, select.checked));
    const date = element('span', 'note-date', note.date || '日期未提供');
    date.title = note.date;
    const left = element('div');
    left.append(select, type);
    top.append(left, date);
    const text = element('p', 'note-body');
    highlight(text, note.text, filters.query);
    const tags = element('div', 'note-tags');
    note.tags.forEach((tag) => tags.append(element('span', 'note-tag', `# ${tag}`)));
    const bottom = element('div', 'note-card-bottom');
    const location = [note.page && `第 ${note.page} 页`, note.location && `位置 ${note.location}`].filter(Boolean).join(' · ') || '位置未提供';
    const actions = element('div', 'note-actions');
    const favorite = actionButton(note.favorite ? '取消收藏' : '收藏摘录', 'star', `icon-button${note.favorite ? ' is-favorite' : ''}`);
    favorite.setAttribute('aria-pressed', String(note.favorite));
    favorite.addEventListener('click', () => handlers.favorite(note.id));
    const tag = actionButton('编辑标签', 'tag');
    tag.dataset.tagEditor = note.id;
    tag.addEventListener('click', () => handlers.tags(note.id));
    const copy = actionButton('复制摘录', 'copy');
    copy.addEventListener('click', () => handlers.copy(note));
    const read = actionButton('完整阅读', '', 'text-button');
    read.textContent = '完整阅读';
    read.dataset.reader = note.id;
    read.addEventListener('click', () => handlers.read(note.id));
    actions.append(favorite, tag, copy, read);
    bottom.append(element('span', 'note-location', location), actions);
    card.append(top, text, tags, bottom);
    return card;
  }
  function renderNotes(snapshot, handlers, animate = false) {
    // Keep adjacent book runs: A1, B2, A3 must match reader and sort order.
    const groups = [];
    snapshot.entries.forEach((note) => {
      const key = KindleCore.bookKey(note);
      if (!groups.length || groups[groups.length - 1][0] !== key) groups.push([key, []]);
      groups[groups.length - 1][1].push(note);
    });
    const fragment = document.createDocumentFragment();
    let index = 0;
    for (const [key, group] of groups) {
      const section = element('section', 'book-group');
      const header = element('div', 'book-group-header');
      const heading = element('div', 'book-group-heading');
      const title = element('h2');
      highlight(title, group[0].title, snapshot.filters.query);
      heading.append(title, element('p', '', group[0].author || '未知作者'));
      const exportButton = actionButton(`导出《${group[0].title}》`, 'download', 'text-button');
      exportButton.append(document.createTextNode('导出本书'));
      exportButton.addEventListener('click', () => handlers.exportBook(key));
      header.append(element('span', 'book-spine'), heading, exportButton);
      const grid = element('div', 'note-grid');
      group.forEach((note) => grid.append(noteCard(note, snapshot, handlers, animate, index++)));
      section.append(header, grid);
      fragment.append(section);
    }
    $('notesList').replaceChildren(fragment);
  }
  function renderFilters(snapshot, remove) {
    const { filters, summary } = snapshot;
    const book = summary.books.find((entry) => entry.key === filters.book);
    const chips = [
      ['query', filters.query.trim() && `搜索：${filters.query.trim()}`],
      ['book', book && `${book.title} · ${book.author || '未知作者'}`],
      ['type', filters.type && (filters.type === 'note' ? '笔记' : '标注')],
      ['tag', filters.tag && `# ${filters.tag}`],
      ['favorite', filters.favorite && '仅收藏']
    ].filter(([, label]) => label);
    $('activeFilters').replaceChildren(...chips.map(([key, label]) => {
      const button = actionButton(`移除筛选：${label}`, '', 'filter-chip');
      button.dataset.filter = key;
      button.append(element('span', '', label), icon('x'));
      button.addEventListener('click', () => remove(key));
      return button;
    }));
    $('activeFilters').hidden = !chips.length;
  }
  function updateSelection(snapshot) {
    const { visible, selection, selectedVisible, hiddenSelected } = snapshot;
    $('selectAll').checked = visible.length > 0 && selectedVisible === visible.length;
    $('selectAll').indeterminate = selectedVisible > 0 && selectedVisible < visible.length;
    $('selectAll').disabled = !visible.length;
    $('selectionBar').hidden = selection.size === 0;
    $('selectionCount').textContent = `已选 ${selection.size} 条${hiddenSelected ? `（${hiddenSelected} 条不在当前筛选）` : ''}`;
    document.querySelectorAll('.note-card').forEach((card) => {
      const selected = selection.has(card.dataset.noteId);
      card.classList.toggle('selected', selected);
      card.querySelector('input[type=checkbox]').checked = selected;
    });
  }
  root.KindleView = { $, icon, hydrateIcons, element, actionButton, highlight, renderSummary, renderNotes, renderFilters, updateSelection };
})(globalThis);
