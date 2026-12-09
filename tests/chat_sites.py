"""Exercise the installed in-chat controls on three offline provider-shaped pages."""
import json
from pathlib import Path
from playwright.sync_api import expect
from windows_dialogs import consent

def test_chat(context, folder):
    folder=Path(folder);(folder/'drafts').mkdir()
    (folder/'drafts'/'notes.md').write_text('Approved local content')
    for domain in ['chatgpt.com','gemini.google.com','grok.com']:
        page=context.new_page()
        fixture='<main><article data-message-author-role="assistant" data-testid="assistant-message"><model-response><pre><code></code></pre></model-response></article><textarea aria-label="Chat message"></textarea></main>'
        page.route('https://'+domain+'/**',lambda route:route.fulfill(content_type='text/html',body=fixture))
        page.goto('https://'+domain+'/foldergate-test')
        page.locator('#foldergate-chat').wait_for(state='attached')
        # The closed shadow root keeps file results outside the provider page.
        # DevTools can inspect it to drive trusted mouse input in the test.
        dev=context.new_cdp_session(page)
        def click(label):
            tree=dev.send('Accessibility.getFullAXTree')['nodes']
            node=next(n for n in tree if n.get('role',{}).get('value')=='button' and n.get('name',{}).get('value')==label)
            nodeid={'backendNodeId':node['backendDOMNodeId']}
            dev.send('DOM.scrollIntoViewIfNeeded',nodeid)
            q=dev.send('DOM.getBoxModel',nodeid)['model']['content']
            page.mouse.click(sum(q[::2])/4,sum(q[1::2])/4)
        click('FolderGate')
        req={'name':'read_text_file','arguments':{'name':'drafts/notes.md'}}
        page.locator('code').evaluate('(e,t)=>e.textContent=t',json.dumps(req))
        click('Use AI request')
        done=consent(folder);click('Request approval');done()
        def result_ready():
            import time
            for _ in range(80):
                nodes=dev.send('Accessibility.getFullAXTree')['nodes']
                if any('Desktop approved.' in str(n.get('name',{}).get('value','')) for n in nodes):return
                time.sleep(.15)
            raise AssertionError('Approval result missing from chat')
        result_ready();click('Add result to chat draft')
        expect(page.locator('textarea')).to_have_value('\nApproved local content')
        req={'name':'write_text_file','arguments':{'name':'drafts/result.md','text':'From '+domain}}
        page.locator('code').evaluate('(e,t)=>e.textContent=t',json.dumps(req));click('Use AI request')
        done=consent();click('Request approval');done();result_ready()
        assert (folder/'drafts/result.md').read_text()=='From '+domain
        click('End session');page.close()
