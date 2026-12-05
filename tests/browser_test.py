"""Real file:// acceptance checks. Uses an existing Chromium, no server or install."""
import json
import os
import time
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

ROOT = Path(__file__).resolve().parents[1]
SCREENSHOTS = ROOT / 'docs' / 'images'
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
    # Denied reads and corrupt persisted backups are visible, never silently overwritten.
    page.evaluate("localStorage.setItem('kindle-notes-library-v1','broken')")
    page.reload()
    expect(page.locator('#storageWarning')).to_be_visible()
    expect(page.locator('#storageWarning')).to_contain_text('原存储未被覆盖')
    assert page.evaluate("localStorage.getItem('kindle-notes-library-v1')") == 'broken'
    context.close()
    denied = browser.new_context(viewport={'width': 390, 'height': 900})
    denied.add_init_script("Storage.prototype.getItem = function() { throw new DOMException('Denied','SecurityError'); };")
    page = denied.new_page()
    page.goto(URL)
    expect(page.locator('#storageWarning')).to_be_visible()
    expect(page.get_by_role('button', name='体验示例')).to_be_enabled()
    denied.close()
    print('PASS: demo product screenshot, IME, hidden selection, filtered/book export payloads, reader navigation/focus, drag import, invalid files, long text/layout, corrupt/denied storage')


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
    (ROOT / 'docs' / 'performance.json').write_text(json.dumps(result,ensure_ascii=False,indent=2),encoding='utf8')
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
        measure_performance(browser)
        browser.close()
        print('PASS: file:// workspace, imports, dedupe, search, reader, tags/favorites, persistence, exports, backup, dark-only layout, errors, clearing, keyboard, reduced motion, storage failure; 0 page errors / 0 external requests')


if __name__ == '__main__':
    run()
