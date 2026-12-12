"""Real file:// acceptance checks. Uses an existing Chromium, no server or install.

KINDLE_TEST_OUTPUT_DIR redirects screenshots and performance data outside the
checkout, allowing a reviewer to run the same checks without editing artifacts.
"""
import json
import os
import time
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

ROOT = Path(__file__).resolve().parents[1]
OUTPUT = Path(os.environ.get('KINDLE_TEST_OUTPUT_DIR', str(ROOT / 'docs'))).resolve()
SCREENSHOTS = OUTPUT / 'images'
URL = (ROOT / 'index.html').as_uri()
STORAGE = 'kindle-notes-library-v1'


def import_notes(page, files, *, drop=False):
    """Wait for the import button to recover before issuing the next import."""
    expect(page.locator('#importBtn')).to_be_enabled()
    if drop:
        page.evaluate("""raw => { const dataTransfer = new DataTransfer(); dataTransfer.items.add(new File([raw], 'DROP.TXT', {type:'text/plain'})); document.dispatchEvent(new DragEvent('drop', {bubbles:true, cancelable:true, dataTransfer})); }""", files)
    else:
        page.locator('#fileInput').set_input_files(files)
    expect(page.locator('#importBtn')).to_be_enabled(timeout=20000)


def check_reader_clipboard_error(page, motion):
    """Reject the Clipboard API call and inspect the fully rendered error toast."""
    page.emulate_media(reduced_motion=motion)
    page.locator('.note-card').first.get_by_role('button', name='完整阅读', exact=True).click()
    attempts = page.evaluate('window.clipboardAttempts || 0')
    page.locator('#readerCopy').click()
    expect(page.locator('#toast')).to_be_visible()
    expect(page.locator('#toast')).to_have_text('当前浏览器未允许复制，请在完整阅读中选择文字复制。')
    assert page.evaluate('window.clipboardAttempts') == attempts + 1
    page.wait_for_function("document.getElementById('toast').getAnimations().every(animation => animation.playState === 'finished')")
    bounds = page.locator('#toast').evaluate("""el => {
        const toast = el.getBoundingClientRect(), dialog = document.getElementById('readerDialog').getBoundingClientRect();
        return {left:toast.left, right:toast.right, top:toast.top, bottom:toast.bottom,
            dialogLeft:dialog.left, dialogRight:dialog.right, dialogTop:dialog.top, dialogBottom:dialog.bottom,
            viewportWidth:innerWidth, viewportHeight:innerHeight, scrollWidth:el.scrollWidth, clientWidth:el.clientWidth};
    }""")
    assert bounds['left'] >= bounds['dialogLeft'] - 1 and bounds['right'] <= bounds['dialogRight'] + 1, bounds
    assert bounds['top'] >= bounds['dialogTop'] - 1 and bounds['bottom'] <= bounds['dialogBottom'] + 1, bounds
    assert 0 <= bounds['left'] < bounds['right'] <= bounds['viewportWidth'], bounds
    assert 0 <= bounds['top'] < bounds['bottom'] <= bounds['viewportHeight'], bounds
    assert bounds['scrollWidth'] <= bounds['clientWidth'] + 1, bounds
    page.keyboard.press('Escape')
    expect(page.locator('#readerDialog')).not_to_be_visible()


def check_dark_only(browser):
    legacy = json.dumps({'app': 'kindle-notes', 'version': 1, 'notes': [{
        'id': 'legacy-note', 'title': '既有笔记', 'author': '原作者', 'text': '保留我的阅读记录。',
        'type': 'highlight', 'location': '10-11', 'page': '2', 'date': '2026年12月3日',
        'favorite': True, 'tags': ['原有标签']
    }]}, ensure_ascii=False)
    context = browser.new_context(viewport={'width': 1440, 'height': 1000}, color_scheme='light')
    page = context.new_page()
    page.goto(URL)
    expect(page.locator('html')).to_have_css('color-scheme', 'dark')
    expect(page.locator('body')).to_have_css('background-color', 'rgb(23, 27, 25)')
    page.evaluate("""backup => {
        localStorage.setItem('kindle-notes-theme', 'light');
        localStorage.setItem('kindle-notes-library-v1', backup);
    }""", legacy)
    for _ in range(2):
        page.reload()
        expect(page.locator('html')).to_have_css('color-scheme', 'dark')
        expect(page.locator('body')).to_have_css('background-color', 'rgb(23, 27, 25)')
        expect(page.locator('#bookFilter')).to_have_css('color-scheme', 'dark')
        expect(page.get_by_role('button', name='切换为深色主题')).to_have_count(0)
        expect(page.get_by_role('button', name='切换为浅色主题')).to_have_count(0)
        expect(page.locator('#totalNotes')).to_have_text('1')
        expect(page.locator('#totalFavorites')).to_have_text('1')
        expect(page.locator('.note-card')).to_contain_text('原有标签')
        expect(page.locator('.note-card')).to_contain_text('保留我的阅读记录。')
        assert page.evaluate("localStorage.getItem('kindle-notes-library-v1')") == legacy
        assert page.evaluate("localStorage.getItem('kindle-notes-theme')") == 'light'
    context.close()
    no_js = browser.new_context(java_script_enabled=False, color_scheme='light')
    page = no_js.new_page()
    page.goto(URL)
    expect(page.locator('html')).to_have_css('color-scheme', 'dark')
    expect(page.locator('body')).to_have_css('background-color', 'rgb(23, 27, 25)')
    expect(page.locator('#bookFilter')).to_have_css('color-scheme', 'dark')
    expect(page.locator('meta[name=color-scheme]')).to_have_attribute('content', 'dark')
    expect(page.get_by_role('button', name='切换为深色主题')).to_have_count(0)
    expect(page.get_by_role('button', name='切换为浅色主题')).to_have_count(0)
    no_js.close()
    print('PASS: dark-only first load/reload, legacy light preference ignored, light OS, native controls, no JavaScript, existing data preserved')


def check_parser_regressions(browser):
    context = browser.new_context(viewport={'width': 1440, 'height': 1000}, accept_downloads=True)
    page = context.new_page()
    page.goto(URL)
    import_notes(page, str(ROOT / 'tests/fixtures/ranges.txt'))
    expect(page.locator('#totalNotes')).to_have_text('2')
    expected_body = 'Heading\n===\nParagraph after heading.\n=========\nKeep nine equals in the body.\n===========\nKeep eleven equals in the body too.'
    # Read actual dialog content, then inspect an actual downloaded JSON payload.
    page.locator('.note-card').first.get_by_role('button', name='完整阅读').click()
    english_reader = {'text': page.locator('#readerText').inner_text(), 'meta': page.locator('#readerMeta').inner_text()}
    page.get_by_role('button', name='下一篇', exact=True).click()
    chinese_reader = {'text': page.locator('#readerText').inner_text(), 'meta': page.locator('#readerMeta').inner_text()}
    page.keyboard.press('Escape')
    expect(page.locator('#readerDialog')).not_to_be_visible()
    page.get_by_role('button', name='导出笔记', exact=True).click()
    page.get_by_label('导出范围').select_option('all')
    page.locator('input[name=exportFormat][value=json]').check()
    with page.expect_download() as pending:
        page.get_by_role('button', name='下载文件').click()
    downloaded = json.loads(Path(pending.value.path()).read_text(encoding='utf8'))['notes']
    assert {'text': english_reader['text'], 'page': downloaded[0]['page']} == {'text': expected_body, 'page': '42-43'}
    assert '第 42-43 页' in english_reader['meta']
    assert chinese_reader['text'] == '中文正文。'
    assert '第 72-75 页' in chinese_reader['meta']
    assert [(n['text'], n['page']) for n in downloaded] == [(expected_body, '42-43'), ('中文正文。', '72-75')]
    expect(page.locator('#importReport')).to_contain_text('跳过 0')
    context.close()
    print('PASS: exact Kindle separator, preserved body rules, English/Chinese page ranges in actual reader and downloaded JSON')


def check_boundaries(browser):
    context = browser.new_context(viewport={'width': 1440, 'height': 1000}, accept_downloads=True)
    page = context.new_page()
    page.goto(URL)
    page.get_by_role('button', name='体验示例').click()
    page.wait_for_timeout(450)
    page.screenshot(path=str(SCREENSHOTS / 'workspace-demo.png'), full_page=True)
    # IME and input shortcuts do not steal focus or text.
    page.locator('#searchInput').fill('设计')
    page.locator('#searchInput').dispatch_event('keydown', {'key': '/', 'isComposing': True, 'bubbles': True})
    expect(page.locator('#searchInput')).to_have_value('设计')
    page.get_by_role('button', name='重置筛选').click()
    # A selection remains explicit when hidden by another filter.
    page.locator('.note-card input[type=checkbox]').first.check()
    page.locator('#typeFilter').select_option('note')
    expect(page.locator('#selectionCount')).to_contain_text('1 条不在当前筛选')
    page.get_by_role('button', name='导出笔记', exact=True).click()
    page.get_by_label('导出范围').select_option('filtered')
    page.locator('input[name=exportFormat][value=json]').check()
    with page.expect_download() as pending:
        page.get_by_role('button', name='下载文件').click()
    filtered = json.loads(Path(pending.value.path()).read_text(encoding='utf8'))['notes']
    assert len(filtered) == 1 and filtered[0]['type'] == 'note'
    expect(page.locator('#exportDialog')).not_to_be_visible()
    # Book export includes the whole book, not only search results.
    page.get_by_role('button', name='重置筛选').click()
    page.locator('#searchInput').fill('二十分钟')
    page.get_by_role('button', name='导出《专注的练习》').click()
    expect(page.locator('#exportSummary')).to_contain_text('3 条摘录')
    page.locator('input[name=exportFormat][value=json]').check()
    with page.expect_download() as pending:
        page.get_by_role('button', name='下载文件').click()
    book = json.loads(Path(pending.value.path()).read_text(encoding='utf8'))['notes']
    assert len(book) == 3 and all(n['title'] == '专注的练习' for n in book)
    expect(page.locator('#exportDialog')).not_to_be_visible()
    page.get_by_role('button', name='重置筛选').click()
    # Reader navigation is complete, and closing returns to its original opener.
    opener = page.locator('.note-card').first.get_by_role('button', name='完整阅读')
    opener.click()
    page.get_by_role('button', name='下一篇', exact=True).click()
    expect(page.locator('#readerText')).to_contain_text('真正重要的')
    page.keyboard.press('Escape')
    expect(page.locator('#readerDialog')).not_to_be_visible()
    expect(opener).to_be_focused()
    # Drag and drop follows the real data-transfer import path.
    raw = (ROOT / 'tests/fixtures/clippings.txt').read_text(encoding='utf-8-sig')
    import_notes(page, raw, drop=True)
    expect(page.locator('#totalNotes')).to_have_text('4')
    expect(page.locator('#demoBanner')).to_be_hidden()
    # Unexpected files and empty JSON backups do not erase a real library.
    import_notes(page, {'name': 'wrong.exe', 'mimeType': 'application/octet-stream', 'buffer': b'bad'})
    expect(page.locator('#importReport')).to_contain_text('失败 1')
    expect(page.locator('#totalNotes')).to_have_text('4')
    import_notes(page, {'name': 'empty.json', 'mimeType': 'application/json', 'buffer': b'{"app":"kindle-notes","version":1,"notes":[]}'})
    expect(page.locator('#importReport')).to_contain_text('empty.json')
    expect(page.locator('#importReport')).to_contain_text('新增 0')
    expect(page.locator('#totalNotes')).to_have_text('4')
    # Exercise an actual rejected API call, not a manually fabricated toast.
    page.evaluate("""() => {
        window.clipboardAttempts = 0;
        Object.defineProperty(navigator.clipboard, 'writeText', {configurable: true, value: async () => {
            window.clipboardAttempts++;
            throw new DOMException('Clipboard permission denied', 'NotAllowedError');
        }});
    }""")
    page.set_viewport_size({'width': 390, 'height': 900})
    page.locator('#searchInput').fill('专注')
    for motion in ['no-preference', 'reduce']:
        check_reader_clipboard_error(page, motion)
    page.emulate_media(reduced_motion='no-preference')
    page.locator('#searchInput').fill('')
    page.set_viewport_size({'width': 1440, 'height': 1000})
    # Overlong title, unbroken text and tags reflow on narrow screens and dialogs.
    long_note = json.loads(page.evaluate("KindleCore.exportNotes(KindleCore.parseClippings('标题 (作者)\\n- Your Highlight at location 1 | Added on today\\n\\n正文').notes, 'json')"))
    long_note['notes'][0].update(title='很长的书名' * 40, text='LONGTOKEN' * 100, tags=['长标签' * 35])
    import_notes(page, {'name': 'long.json', 'mimeType': 'application/json', 'buffer': json.dumps(long_note).encode()})
    expect(page.locator('#totalNotes')).to_have_text('5')
    page.locator('#searchInput').fill('LONGTOKEN')
    for width in [1440, 1024, 768, 390]:
        page.set_viewport_size({'width': width, 'height': 900})
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth'), f'long text overflow at {width}'
        page.locator('.note-card').get_by_role('button', name='完整阅读').click()
        expect(page.locator('#readerText')).to_have_text('LONGTOKEN' * 100)
        assert page.locator('#readerDialog').evaluate('(el) => el.scrollWidth <= el.clientWidth + 1')
        page.keyboard.press('Escape')
        expect(page.locator('#readerDialog')).not_to_be_visible()
    for motion in ['no-preference', 'reduce']:
        check_reader_clipboard_error(page, motion)
    page.emulate_media(reduced_motion='no-preference')
    # A valid, unbroken Kindle date must stay within its desktop list column.
    long_date = 'date' * 70
    dated = f'Book (Author)\n- Your Highlight at location 1 | Added on {long_date}\n\nBody\n==========\n'
    import_notes(page, {'name': 'long-date.txt', 'mimeType': 'text/plain', 'buffer': dated.encode()})
    expect(page.locator('#totalNotes')).to_have_text('6')
    page.set_viewport_size({'width': 1440, 'height': 1000})
    page.locator('#searchInput').fill('Body')
    page.locator('#listView').click()
    expect(page.locator('.note-card')).to_have_count(1)
    expect(page.locator('.note-date')).to_have_text(long_date)
    date_bounds = page.locator('.note-date').evaluate("""el => {
        const date = el.getBoundingClientRect(), column = el.closest('.note-topline').getBoundingClientRect();
        const body = el.closest('.note-card').querySelector('.note-body').getBoundingClientRect();
        return {left:date.left, right:date.right, columnLeft:column.left, columnRight:column.right,
            bodyLeft:body.left, scrollWidth:el.scrollWidth, clientWidth:el.clientWidth};
    }""")
    assert date_bounds['left'] >= date_bounds['columnLeft'] - 1 and date_bounds['right'] <= date_bounds['columnRight'] + 1, date_bounds
    assert date_bounds['right'] <= date_bounds['bodyLeft'], date_bounds
    assert date_bounds['scrollWidth'] <= date_bounds['clientWidth'] + 1, date_bounds
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth'), date_bounds
    page.locator('.note-card').get_by_role('button', name='完整阅读', exact=True).click()
    expect(page.locator('#readerMeta')).to_contain_text(long_date)
    page.keyboard.press('Escape')
    expect(page.locator('#readerDialog')).not_to_be_visible()
    # Denied reads and corrupt persisted backups are visible, never silently overwritten.
    protected_backup = page.evaluate("localStorage.getItem('kindle-notes-library-v1')")
    page.evaluate("localStorage.setItem('kindle-notes-library-v1','broken')")
    page.reload()
    expect(page.locator('#storageWarning')).to_be_visible()
    expect(page.locator('#storageWarning')).to_contain_text('原存储未被覆盖')
    assert page.evaluate("localStorage.getItem('kindle-notes-library-v1')") == 'broken'
    page.get_by_role('button', name='体验示例', exact=True).click()
    expect(page.locator('#totalNotes')).to_have_text('8')
    page.get_by_role('button', name='清空笔记库', exact=True).click()
    page.get_by_role('button', name='确认清空', exact=True).click()
    expect(page.locator('#emptyState')).to_be_visible()
    expect(page.locator('#storageWarning')).to_be_visible()
    assert page.evaluate("localStorage.getItem('kindle-notes-library-v1')") == 'broken'
    import_notes(page, str(ROOT / 'tests/fixtures/clippings.txt'))
    expect(page.locator('#totalNotes')).to_have_text('4')
    expect(page.locator('#storageWarning')).to_be_visible()
    expect(page.locator('#storageWarning')).to_contain_text('尚未保存')
    assert page.evaluate("localStorage.getItem('kindle-notes-library-v1')") == 'broken'
    context.close()
    denied = browser.new_context(viewport={'width': 390, 'height': 900})
    denied.add_init_script(f"""
        localStorage.setItem('{STORAGE}', {json.dumps(protected_backup)});
        const originalGet = Storage.prototype.getItem;
        window.readOriginalLibrary = () => originalGet.call(localStorage, '{STORAGE}');
        Storage.prototype.getItem = function() {{ throw new DOMException('Denied','SecurityError'); }};
    """)
    page = denied.new_page()
    page.goto(URL)
    expect(page.locator('#storageWarning')).to_be_visible()
    expect(page.get_by_role('button', name='体验示例')).to_be_enabled()
    page.get_by_role('button', name='体验示例', exact=True).click()
    page.get_by_role('button', name='清空笔记库', exact=True).click()
    page.get_by_role('button', name='确认清空', exact=True).click()
    expect(page.locator('#emptyState')).to_be_visible()
    expect(page.locator('#storageWarning')).to_be_visible()
    assert page.evaluate('window.readOriginalLibrary()') == protected_backup
    import_notes(page, str(ROOT / 'tests/fixtures/clippings.txt'))
    expect(page.locator('#totalNotes')).to_have_text('4')
    expect(page.locator('#storageWarning')).to_contain_text('尚未保存')
    assert page.evaluate('window.readOriginalLibrary()') == protected_backup
    denied.close()
    print('PASS: demo product screenshot, IME, hidden selection, filtered/book export payloads, reader navigation/focus, drag import, invalid files, long text/layout, rejected clipboard toast fully contained at 390px with normal/reduced motion and short/long readers, unbroken date column containment/full reader metadata, corrupt/denied storage')


def check_workspace_upgrade(browser):
    """Exercise new controls through their real DOM and persisted browser state."""
    context = browser.new_context(viewport={'width': 1440, 'height': 1000}, accept_downloads=True)
    page = context.new_page()
    errors, external = [], []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.on('request', lambda request: external.append(request.url) if request.url.startswith(('http:', 'https:')) else None)
    page.goto(URL)
    page.get_by_role('button', name='体验示例', exact=True).click()
    expect(page.locator('#notesList')).to_have_attribute('data-view', 'grid')
    expect(page.locator('#gridView')).to_have_attribute('aria-pressed', 'true')
    grid_metrics = page.locator('#notesList').evaluate("el => ({note_height: el.querySelector('.note-card').getBoundingClientRect().height, total_height: el.getBoundingClientRect().height})")
    selected = page.locator('.note-card').first.get_attribute('data-note-id')
    page.locator('.note-card input[type=checkbox]').first.check()
    page.locator('#listView').click()
    expect(page.locator('#notesList')).to_have_attribute('data-view', 'list')
    expect(page.locator('#listView')).to_have_attribute('aria-pressed', 'true')
    expect(page.locator('#gridView')).to_have_attribute('aria-pressed', 'false')
    expect(page.locator(f'[data-note-id="{selected}"] input[type=checkbox]')).to_be_checked()
    assert page.evaluate("localStorage.getItem('kindle-notes-view-v1')") == 'list'
    list_metrics = page.locator('#notesList').evaluate("el => ({note_height: el.querySelector('.note-card').getBoundingClientRect().height, total_height: el.getBoundingClientRect().height})")
    assert list_metrics['note_height'] < grid_metrics['note_height'], (grid_metrics, list_metrics)
    print('MEASURED_LAYOUT:', json.dumps({'viewport': '1440x1000', 'demo_notes': 8, 'grid': grid_metrics, 'list': list_metrics}))
    page.screenshot(path=str(SCREENSHOTS / 'workspace-list.png'), full_page=True)
    page.set_viewport_size({'width': 320, 'height': 900})
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth'), 'demo layout overflow at 320'
    expect(page.locator('#importBtn')).to_be_visible()
    expect(page.locator('#exportBtn')).to_be_visible()
    page.set_viewport_size({'width': 1440, 'height': 1000})

    # Each removable chip clears exactly its own dimension, not its neighbours.
    page.locator('#favoriteNav').click()
    page.locator('#searchInput').fill('设计')
    page.locator('#typeFilter').select_option('highlight')
    page.locator('#tagFilter').select_option('值得重读')
    book = page.locator('#bookFilter option').evaluate_all("options => options.find(o => o.textContent.startsWith('设计中的秩序')).value")
    page.locator('#bookFilter').select_option(book)
    expect(page.locator('#activeFilters .filter-chip')).to_have_count(5)
    expect(page.locator('.note-card')).to_have_count(1)
    expect(page.locator('.book-group-heading mark.search-hit')).to_have_text('设计')
    for field in ['type', 'query', 'tag', 'book', 'favorite']:
        page.locator(f'#activeFilters .filter-chip[data-filter={field}]').click()
        expect(page.locator(f'#activeFilters .filter-chip[data-filter={field}]')).to_have_count(0)
        if field == 'type':
            expect(page.locator('#typeFilter')).to_have_value('')
            expect(page.locator('#searchInput')).to_have_value('设计')
            expect(page.locator('#tagFilter')).to_have_value('值得重读')
            expect(page.locator('#bookFilter')).to_have_value(book)
            expect(page.locator('#favoriteNav')).to_have_attribute('aria-pressed', 'true')
    expect(page.locator('.note-card')).to_have_count(8)
    expect(page.locator('#activeFilters .filter-chip')).to_have_count(0)

    # The navigation keys belong to the reader, not an input or a nested dialog.
    opener = page.locator('.note-card').first.get_by_role('button', name='完整阅读', exact=True)
    opener.click()
    expect(page.locator('#readerPosition')).to_have_text('1 / 8')
    assert page.locator('#readerProgress').evaluate('(el) => [el.value, el.max]') == [1, 8]
    page.keyboard.press('ArrowLeft')
    expect(page.locator('#readerPosition')).to_have_text('1 / 8')
    page.keyboard.press('ArrowRight')
    expect(page.locator('#readerPosition')).to_have_text('2 / 8')
    assert page.locator('#readerProgress').evaluate('(el) => el.value') == 2
    page.locator('#readerTagBtn').click()
    page.locator('#tagInput').focus()
    page.keyboard.press('ArrowRight')
    expect(page.locator('#readerPosition')).to_have_text('2 / 8')
    page.keyboard.press('Escape')
    expect(page.locator('#tagDialog')).not_to_be_visible()
    expect(page.locator('#readerTagBtn')).to_be_focused()
    page.locator('#readerTagBtn').dispatch_event('keydown', {'key': 'ArrowRight', 'isComposing': True, 'bubbles': True})
    expect(page.locator('#readerPosition')).to_have_text('2 / 8')
    for _ in range(9):
        page.keyboard.press('ArrowRight')
    expect(page.locator('#readerPosition')).to_have_text('8 / 8')
    expect(page.locator('#readerNext')).to_be_disabled()
    page.keyboard.press('Escape')
    expect(page.locator('#readerDialog')).not_to_be_visible()
    expect(opener).to_be_focused()

    # A reader keeps its opening sequence even if a favorite leaves the filter.
    page.locator('#favoriteNav').click()
    expect(page.locator('.note-card')).to_have_count(3)
    page.locator('.note-card').first.get_by_role('button', name='完整阅读', exact=True).click()
    expect(page.locator('#readerPosition')).to_have_text('1 / 3')
    page.locator('#readerFavorite').click()
    expect(page.locator('#readerFavorite')).to_have_attribute('aria-pressed', 'false')
    expect(page.locator('#readerPosition')).to_have_text('1 / 3')
    page.keyboard.press('ArrowRight')
    expect(page.locator('#readerPosition')).to_have_text('2 / 3')
    assert page.locator('#readerProgress').evaluate('(el) => [el.value, el.max]') == [2, 3]
    page.keyboard.press('Escape')
    expect(page.locator('#readerDialog')).not_to_be_visible()
    expect(page.locator('.note-card')).to_have_count(2)

    # A manually released file read keeps busy assertions deterministic on slow hosts.
    page.evaluate("""() => {
        const original = File.prototype.text;
        File.prototype.text = async function() { await new Promise(resolve => { window.releaseFileRead = resolve; }); return original.call(this); };
    }""")
    raw = ''.join(f'分页书 (作者)\n- Your Highlight at location {i + 1} | Added on today\n\n摘录 {i}，用于验证视图和分页。\n==========\n' for i in range(30))
    page.locator('#fileInput').set_input_files({'name': 'paging.txt', 'mimeType': 'text/plain', 'buffer': raw.encode()})
    expect(page.locator('#busyOverlay')).to_be_visible()
    expect(page.locator('#importBtn')).to_be_disabled()
    expect(page.locator('#exportBtn')).to_be_disabled()
    expect(page.locator('#clearBtn')).to_be_disabled()
    expect(page.locator('body')).to_have_attribute('aria-busy', 'true')
    page.wait_for_function("typeof window.releaseFileRead === 'function'")
    page.evaluate('window.releaseFileRead()')
    expect(page.locator('#importBtn')).to_be_enabled(timeout=20000)
    expect(page.locator('#totalNotes')).to_have_text('30')
    expect(page.locator('#reportPanel')).to_be_visible()
    expect(page.locator('#importReport')).to_contain_text('新增 30')
    page.locator('#dismissReport').click()
    expect(page.locator('#reportPanel')).to_be_hidden()
    page.get_by_role('button', name='下一页', exact=True).click()
    expect(page.locator('#pageInfo')).to_have_text('2 / 2 页')
    page.locator('.note-card input[type=checkbox]').first.check()
    chosen = page.locator('.note-card').first.get_attribute('data-note-id')
    page.locator('#gridView').click()
    expect(page.locator('#pageInfo')).to_have_text('2 / 2 页')
    expect(page.locator(f'[data-note-id="{chosen}"] input[type=checkbox]')).to_be_checked()
    page.locator('#listView').click()
    expect(page.locator('#pageInfo')).to_have_text('2 / 2 页')
    expect(page.locator(f'[data-note-id="{chosen}"] input[type=checkbox]')).to_be_checked()
    page.reload()
    expect(page.locator('#notesList')).to_have_attribute('data-view', 'list')
    expect(page.locator('#totalNotes')).to_have_text('30')

    # Search uses literal text nodes: regex and HTML syntax are never evaluated.
    malicious = '安全测试 (作者)\n- Your Highlight at location 1 | Added on today\n\nLiteral [x].* <img src=x onerror=window.unsafe=1> end\n==========\n'
    import_notes(page, {'name': 'literal.txt', 'mimeType': 'text/plain', 'buffer': malicious.encode()})
    for query in ['[x].*', '<img src=x onerror=window.unsafe=1>']:
        page.locator('#searchInput').fill(query)
        expect(page.locator('.note-card')).to_have_count(1)
        expect(page.locator('.note-body mark.search-hit')).to_have_text(query)
        expect(page.locator('#notesList img')).to_have_count(0)
        assert page.evaluate('window.unsafe') is None
    page.locator('#searchInput').fill('不存在的检索词')
    expect(page.locator('#noResults')).to_be_visible()
    expect(page.locator('#selectAll')).to_be_disabled()
    page.locator('#noResultsReset').press('Enter')
    expect(page.locator('#searchInput')).to_be_focused()
    expect(page.locator('.note-card')).to_have_count(24)
    # Hover and focus remain visible without moving the control's layout box.
    page.locator('#gridView').focus()
    page.keyboard.press('Tab')
    expect(page.locator('#listView')).to_be_focused()
    before = page.locator('#listView').bounding_box()
    page.locator('#listView').hover()
    page.wait_for_timeout(200)
    after = page.locator('#listView').bounding_box()
    assert before and after and abs(before['x'] - after['x']) <= 1 and abs(before['y'] - after['y']) <= 1
    assert page.locator('#listView').evaluate("el => getComputedStyle(el).outlineStyle") != 'none'
    for width in [1440, 1024, 768, 390]:
        page.set_viewport_size({'width': width, 'height': 900})
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth'), f'list layout overflow at {width}'
        expect(page.locator('#importBtn')).to_be_visible()
        expect(page.locator('#exportBtn')).to_be_visible()
        expect(page.locator('.note-card').first.get_by_role('button', name='完整阅读')).to_be_visible()
    page.screenshot(path=str(SCREENSHOTS / 'workspace-list-mobile.png'), full_page=True)
    assert not errors, errors
    assert not external, external
    context.close()
    denied = browser.new_context(viewport={'width': 1440, 'height': 1000})
    denied.add_init_script("Storage.prototype.setItem = function() { throw new DOMException('Denied', 'SecurityError'); };")
    page = denied.new_page()
    page.goto(URL)
    page.get_by_role('button', name='体验示例', exact=True).click()
    page.locator('#listView').click()
    expect(page.locator('#notesList')).to_have_attribute('data-view', 'list')
    expect(page.locator('.note-card')).to_have_count(8)
    page.locator('#gridView').click()
    expect(page.locator('#notesList')).to_have_attribute('data-view', 'grid')
    denied.close()
    print('PASS: views/persistence/page/selection, individual filter chips, literal safe highlighting, stable reader sequence/arrows/progress/nested input/IME/focus, delayed import busy state, dismissible report, no-results, hover/focus, responsive list; 0 page errors / 0 external requests')


def measure_performance(browser):
    context = browser.new_context(viewport={'width': 1440, 'height': 1000})
    page = context.new_page()
    page.goto(URL)
    raw = ''.join(f'Book {i // 100} (Author)\n- Your Highlight at location {i + 1} | Added on January 1, 2024\n\n性能摘录 {i}。每一次阅读，都留下一个值得重新思考的片刻。\n==========\n' for i in range(10000))
    core = page.evaluate("""raw => {
      const samples = [];
      for (let i=0;i<5;i++) { const start=performance.now(); const parsed=KindleCore.parseClippings(raw); const merged=KindleCore.mergeNotes([],parsed.notes); samples.push({ms:performance.now()-start,count:merged.notes.length}); }
      return samples;
    }""", raw)
    page.evaluate("document.getElementById('fileInput').addEventListener('change', () => { window.importStart=performance.now(); }, {capture:true,once:true})")
    import_notes(page, {'name': '10000.txt', 'mimeType': 'text/plain', 'buffer': raw.encode()})
    expect(page.locator('#totalNotes')).to_have_text('10,000', timeout=20000)
    import_ms = page.evaluate('new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve(performance.now()-window.importStart))))')
    dom = page.locator('*').count()
    cards = page.locator('.note-card').count()
    assert cards == 24 and dom < 2500, (cards, dom)
    page.get_by_role('button', name='下一页', exact=True).click()
    expect(page.locator('#pageInfo')).to_have_text('2 / 417 页')
    search = page.evaluate("""async () => { const start=performance.now(); const input=document.getElementById('searchInput'); input.value='性能摘录 9999。'; input.dispatchEvent(new Event('input',{bubbles:true})); await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))); return performance.now()-start; }""")
    expect(page.locator('.note-card')).to_have_count(1)
    expect(page.locator('.note-card')).to_contain_text('性能摘录 9999。')
    result = {'browser': browser.version, 'notes':10000, 'books':100, 'parse_and_merge_ms':core, 'full_file_import_to_two_animation_frames_ms':round(import_ms,2), 'first_page_cards':cards, 'first_page_dom_nodes':dom, 'search_to_two_animation_frames_ms':round(search,2), 'runtime_requests':'local file resources only; external requests checked in acceptance run', 'method':'Headless Chromium, 1440x1000; core samples include parsing+exact merging; import includes File.text, parsing, merge, localStorage, options+24 cards and two frames; search includes filter/render/two frames. Not comparable to old three-preview UI synchronous measurement.'}
    (OUTPUT / 'performance.json').write_text(json.dumps(result,ensure_ascii=False,indent=2),encoding='utf8')
    context.close()
    print('MEASURED:', json.dumps(result,ensure_ascii=True))


def run():
    SCREENSHOTS.mkdir(parents=True, exist_ok=True)
    chromium = os.environ.get('PLAYWRIGHT_CHROMIUM_EXECUTABLE')
    if not chromium:
        cached = Path(os.environ['LOCALAPPDATA']) / 'ms-playwright' / 'chromium-1223' / 'chrome-win64' / 'chrome.exe'
        chromium = str(cached) if cached.exists() else None
    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path=chromium, headless=True)
        check_dark_only(browser)
        context = browser.new_context(viewport={'width': 1440, 'height': 1000}, accept_downloads=True)
        context.grant_permissions(['clipboard-read', 'clipboard-write'])
        page = context.new_page()
        errors, external = [], []
        page.on('pageerror', lambda error: errors.append(str(error)))
        page.on('request', lambda request: external.append(request.url) if request.url.startswith(('http:', 'https:')) else None)
        page.goto(URL)
        expect(page.get_by_role('heading', name='让读过的，留下来。')).to_be_visible()
        expect(page.get_by_role('button', name='导出笔记', exact=True)).to_be_disabled()
        page.screenshot(path=str(SCREENSHOTS / 'workspace-empty.png'), full_page=True)
        page.set_viewport_size({'width': 390, 'height': 900})
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth'), 'empty layout overflow at 390'
        expect(page.locator('#uploadArea')).to_be_visible()
        page.screenshot(path=str(SCREENSHOTS / 'workspace-empty-mobile.png'), full_page=True)
        page.set_viewport_size({'width': 320, 'height': 900})
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth'), 'empty layout overflow at 320'
        expect(page.locator('#uploadArea')).to_be_visible()
        page.set_viewport_size({'width': 1440, 'height': 1000})
        page.get_by_role('button', name='体验示例').click()
        expect(page.locator('#demoBanner')).to_be_visible()
        expect(page.locator('.note-card').first).to_be_visible()
        import_notes(page, str(ROOT / 'tests/fixtures/clippings.txt'))
        expect(page.locator('#demoBanner')).to_be_hidden()
        expect(page.locator('#totalNotes')).to_have_text('4')
        expect(page.locator('#totalBooks')).to_have_text('4')
        expect(page.locator('#importReport')).to_contain_text('新增 4')
        expect(page.locator('#importReport')).to_contain_text('跳过 2')
        import_notes(page, [str(ROOT / 'tests/fixtures/clippings.txt'), str(ROOT / 'tests/fixtures/clippings.txt')])
        expect(page.locator('#totalNotes')).to_have_text('4')
        expect(page.locator('#importReport')).to_contain_text('重复 8')
        page.get_by_role('searchbox', name='搜索笔记').fill('Writer')
        expect(page.locator('.note-card')).to_have_count(1)
        page.locator('.note-card').get_by_role('button', name='完整阅读').click()
        expect(page.locator('#readerText')).to_contain_text('<script>window.hacked=true</script>')
        assert page.evaluate('window.hacked') is None
        page.locator('#readerCopy').click()
        expect(page.locator('#toast')).to_have_text('摘录已复制')
        copied = page.evaluate('navigator.clipboard.readText()')
        assert copied.replace('\r\n', '\n') == 'One line.\nAnother line with <script>window.hacked=true</script> and "quotes".', repr(copied)
        expect(page.locator('#readerDialog')).to_be_visible()
        page.wait_for_timeout(300)
        page.screenshot(path=str(SCREENSHOTS / 'workspace-reader.png'), full_page=True)
        page.keyboard.press('Escape')
        expect(page.locator('#readerDialog')).not_to_be_visible()
        expect(page.locator('.note-card').get_by_role('button', name='完整阅读')).to_be_focused()
        page.get_by_role('searchbox', name='搜索笔记').fill('专注')
        page.locator('.note-card').get_by_role('button', name='收藏摘录', exact=True).click()
        page.locator('.note-card').get_by_role('button', name='编辑标签').click()
        page.get_by_label('标签（用逗号分隔）').fill('方法, 深度思考')
        page.get_by_role('button', name='保存标签').click()
        expect(page.locator('#tagDialog')).not_to_be_visible()
        expect(page.locator('.note-card').get_by_role('button', name='编辑标签')).to_be_focused()
        expect(page.locator('.note-card')).to_contain_text('深度思考')
        page.reload()
        expect(page.locator('#totalNotes')).to_have_text('4')
        page.get_by_role('button', name='我的收藏').click()
        expect(page.locator('.note-card')).to_have_count(1)
        expect(page.locator('.note-card')).to_contain_text('深度思考')
        page.locator('.note-card input[type=checkbox]').check()
        page.get_by_role('button', name='导出笔记', exact=True).click()
        page.get_by_label('导出范围').select_option('selected')
        for fmt, extension in [('txt', '.txt'), ('md', '.md'), ('json', '.json')]:
            page.locator(f'input[name="exportFormat"][value="{fmt}"]').check()
            with page.expect_download() as pending:
                page.get_by_role('button', name='下载文件').click()
            download = pending.value
            content = Path(download.path()).read_text(encoding='utf-8-sig')
            assert download.suggested_filename.endswith(extension)
            assert '保留正文中的列表' in content
            assert '第二位作者' not in content
            if fmt == 'json':
                backup = content
                assert json.loads(content)['notes'][0]['favorite'] is True
            page.get_by_role('button', name='导出笔记', exact=True).click()
            page.get_by_label('导出范围').select_option('selected')
        page.keyboard.press('Escape')
        page.get_by_role('button', name='全部摘录', exact=True).click()
        page.get_by_role('button', name='重置筛选').click()
        expect(page.locator('.note-card')).to_have_count(4)
        page.get_by_role('button', name='取消选择', exact=True).click()
        page.wait_for_timeout(400)
        page.locator('#typeFilter').select_option('note')
        expect(page.locator('.note-card')).to_have_count(1)
        page.get_by_role('button', name='重置筛选').click()
        expect(page.locator('html')).to_have_css('color-scheme', 'dark')
        page.wait_for_timeout(300)
        page.screenshot(path=str(SCREENSHOTS / 'workspace-dark.png'), full_page=True)
        page.reload()
        expect(page.locator('html')).to_have_css('color-scheme', 'dark')
        page.wait_for_timeout(300)
        page.screenshot(path=str(SCREENSHOTS / 'workspace-library.png'), full_page=True)
        for width in [1024, 768, 390]:
            page.set_viewport_size({'width': width, 'height': 900})
            assert page.evaluate('document.documentElement.scrollWidth <= innerWidth'), f'overflow at {width}'
        page.screenshot(path=str(SCREENSHOTS / 'workspace-mobile.png'), full_page=True)
        page.set_viewport_size({'width': 1440, 'height': 1000})
        import_notes(page, {'name': 'bad.json', 'mimeType': 'application/json', 'buffer': b'{"broken":true}'})
        expect(page.locator('#importReport')).to_contain_text('失败 1')
        expect(page.locator('#totalNotes')).to_have_text('4')
        import_notes(page, {'name': 'empty.txt', 'mimeType': 'text/plain', 'buffer': b'not a kindle clipping'})
        expect(page.locator('#totalNotes')).to_have_text('4')
        expect(page.locator('#importReport')).to_contain_text('新增 0')
        page.get_by_role('button', name='清空笔记库').click()
        page.get_by_role('button', name='保留笔记').click()
        expect(page.locator('#totalNotes')).to_have_text('4')
        page.get_by_role('button', name='清空笔记库').click()
        page.get_by_role('button', name='确认清空').click()
        expect(page.get_by_role('heading', name='让读过的，留下来。')).to_be_visible()
        page.reload()
        expect(page.locator('.note-card')).to_have_count(0)
        import_notes(page, {'name': 'backup.json', 'mimeType': 'application/json', 'buffer': backup.encode()})
        expect(page.locator('#totalNotes')).to_have_text('1')
        expect(page.locator('.note-card')).to_contain_text('深度思考')
        page.keyboard.press('Control+k')
        expect(page.get_by_role('searchbox', name='搜索笔记')).to_be_focused()
        page.keyboard.type('/')
        expect(page.get_by_role('searchbox', name='搜索笔记')).to_have_value('/')
        page.get_by_role('searchbox', name='搜索笔记').fill('')
        page.locator('.note-card').get_by_role('button', name='完整阅读').click()
        page.locator('#readerTagBtn').click()
        page.get_by_role('button', name='保存标签').click()
        expect(page.locator('#tagDialog')).not_to_be_visible()
        expect(page.locator('#readerTagBtn')).to_be_focused()
        page.keyboard.press('Escape')
        expect(page.locator('#readerDialog')).not_to_be_visible()
        page.emulate_media(reduced_motion='reduce')
        page.get_by_role('button', name='重置筛选').click()
        assert page.locator('.note-card').first.evaluate('(el) => getComputedStyle(el).animationDuration') in ['0s', '1e-05s', '0.00001s']
        # Actual storage quota exception; memory and export remain usable.
        page.evaluate("() => { Storage.prototype.setItem = function() { throw new DOMException('Quota exceeded', 'QuotaExceededError'); }; }")
        page.locator('.note-card').get_by_role('button', name='取消收藏', exact=True).click()
        expect(page.locator('#storageStatus')).to_contain_text('尚未保存')
        page.set_viewport_size({'width': 390, 'height': 900})
        expect(page.locator('#storageWarning')).to_be_visible()
        expect(page.locator('#storageWarning')).to_contain_text('尚未保存')
        expect(page.locator('.note-card')).to_have_count(1)
        import_notes(page, str(ROOT / 'tests/fixtures/clippings.txt'))
        expect(page.locator('#totalNotes')).to_have_text('4')
        expect(page.locator('#storageWarning')).to_be_visible()
        expect(page.locator('#storageWarning')).to_contain_text('尚未保存')
        expect(page.locator('#toast')).to_contain_text('本地存储空间不足或被禁用')
        page.evaluate("() => { Storage.prototype.removeItem = function() { throw new DOMException('Denied', 'SecurityError'); }; }")
        page.get_by_role('button', name='清空笔记库').click()
        page.get_by_role('button', name='确认清空').click()
        expect(page.locator('#storageWarning')).to_contain_text('清空未完成')
        expect(page.locator('#storageWarning')).to_be_visible()
        expect(page.locator('.note-card')).to_have_count(4)
        assert not errors, errors
        assert not external, external
        context.close()
        check_boundaries(browser)
        check_parser_regressions(browser)
        check_workspace_upgrade(browser)
        measure_performance(browser)
        browser.close()
        print('PASS: file:// workspace, imports, dedupe, search, reader, tags/favorites, persistence, exports, backup, dark-only layout, errors, clearing, keyboard, reduced motion, storage failure; 0 page errors / 0 external requests')


if __name__ == '__main__':
    run()
