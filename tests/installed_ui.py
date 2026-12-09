from playwright.sync_api import sync_playwright
from pathlib import Path
import sys
import subprocess
import atexit
with sync_playwright() as p:
 b=p.chromium.launch(channel='msedge')
 v=b.new_page()
 errors=[];v.on('pageerror',lambda e:errors.append(str(e)))
 host = subprocess.Popen([str(Path(sys.argv[1]).parents[1] / "FolderGateHost.exe")],stdin=subprocess.PIPE,stdout=subprocess.PIPE,text=True)
 atexit.register(host.stdin.close)
 v.goto(host.stdout.readline().strip())
 assert v.evaluate("typeof window.showDirectoryPicker === 'function'")
 v.evaluate("""async () => {
 const dir=await navigator.storage.getDirectory();
 const file=await dir.getFileHandle('example.md',{create:true});
 const stream=await file.createWritable(); await stream.write('First line\\r\\nSecond line'); await stream.close();
 await dir.getFileHandle('.secret.md',{create:true});
 window.showDirectoryPicker=async()=>dir;
 window.fixture=file;
 }""")
 v.click('#choose');v.get_by_role('button',name='example.md').click();v.wait_for_function("document.getElementById('editor').value.length > 0");assert v.locator('#editor').input_value()=='First line\nSecond line';assert v.locator('.entry').count()==1
 v.click('#enable');v.fill('#editor','Updated\nSecond line');v.click('#review');assert v.locator('dialog').is_visible();v.click('#cancel');assert 'First' in v.evaluate("async()=>(await fixture.getFile()).text()")
 v.click('#review');v.click('#save');v.get_by_text('Approved edit saved.',exact=True).wait_for();assert v.evaluate("async()=>(await fixture.getFile()).text()")=='Updated\r\nSecond line'
 v.click('#enable');v.fill('#editor','Draft');v.evaluate("async()=>{const s=await fixture.createWritable();await s.write('External update');await s.close()}")
 v.click('#review');v.click('#save');v.get_by_text('File changed on disk.',exact=False).wait_for()
 assert v.evaluate("async()=>(await fixture.getFile()).text()")=='External update'
 with v.expect_download() as d: v.click('#export')
 assert d.value.suggested_filename.endswith('.csv')
 assert not errors,errors
 print('Installed loopback UI passed: read, filter, review, cancel, approved save, CRLF preservation, conflict rejection, CSV export.')
