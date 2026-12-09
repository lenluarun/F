"""Exercise the packaged Windows host and installed Edge UI with disposable files."""
import subprocess
import sys
from pathlib import Path

from playwright.sync_api import expect, sync_playwright


def exercise_editor(page):
    # Provide a real, isolated browser filesystem in place of the native picker.
    page.evaluate("""async () => {
        const folder = await navigator.storage.getDirectory();
        const file = await folder.getFileHandle('example.md', {create: true});
        const stream = await file.createWritable();
        await stream.write('First line\\r\\nSecond line');
        await stream.close();
        await folder.getFileHandle('.secret.md', {create: true});
        window.showDirectoryPicker = async () => folder;
        window.fixture = file;
    }""")
    page.click('#choose')
    page.get_by_role('button', name='example.md').click()
    editor = page.locator('#editor')
    expect(editor).to_have_value('First line\nSecond line')
    expect(page.locator('.entry')).to_have_count(1)

    page.click('#enable')
    editor.fill('Updated\nSecond line')
    page.click('#review')
    expect(page.locator('dialog')).to_be_visible()
    page.click('#cancel')
    read_disk = "async () => (await fixture.getFile()).text()"
    assert page.evaluate(read_disk) == 'First line\r\nSecond line'

    page.click('#review')
    page.click('#save')
    expect(page.locator('#notice')).to_have_text('Approved edit saved.')
    assert page.evaluate(read_disk) == 'Updated\r\nSecond line'

    page.click('#enable')
    editor.fill('Draft')
    page.evaluate("""async () => {
        const stream = await fixture.createWritable();
        await stream.write('External update');
        await stream.close();
    }""")
    page.click('#review')
    page.click('#save')
    expect(page.locator('#notice')).to_contain_text('File changed on disk.')
    assert page.evaluate(read_disk) == 'External update'
    with page.expect_download() as download:
        page.click('#export')
    assert download.value.suggested_filename.endswith('.csv')


def main(installed_page):
    helper = installed_page.parents[1] / 'FolderGateHost.exe'
    with subprocess.Popen([str(helper)], stdin=subprocess.PIPE,
                          stdout=subprocess.PIPE, text=True) as host:
        try:
            url = host.stdout.readline().strip()
            assert url.startswith('http://127.0.0.1:')
            with sync_playwright() as automation:
                browser = automation.chromium.launch(channel='msedge')
                page = browser.new_page()
                errors = []
                page.on('pageerror', lambda error: errors.append(str(error)))
                page.goto(url)
                assert page.evaluate("typeof window.showDirectoryPicker === 'function'")
                page.get_by_text('Open mobile bridge demo').click()
                expect(page.get_by_role('heading', name='Bridge overview')).to_be_visible()
                page.go_back()
                exercise_editor(page)
                assert not errors, errors
                browser.close()
        finally:
            host.stdin.close()
            host.wait(timeout=10)


if __name__ == '__main__':
    main(Path(sys.argv[1]).resolve())
