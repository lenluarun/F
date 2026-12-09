"""Check installed MCP framing, capabilities and registration on Windows."""
import base64
import hashlib
import json
from pathlib import Path
import struct
import subprocess
import sys
import winreg

root = Path(sys.argv[1]).resolve()
manifest = json.loads((root / 'extension/manifest.json').read_text())
digest = hashlib.sha256(base64.b64decode(manifest['key'])).hexdigest()[:32]
extension_id = ''.join(chr(ord('a') + int(n, 16)) for n in digest)
origin = f'chrome-extension://{extension_id}/'
registration = json.loads((root / 'native-host.json').read_text())
assert registration['allowed_origins'] == [origin]
assert (root / registration['path']).is_file()
for browser in [r'Google\Chrome', r'Microsoft\Edge']:
    key = rf'Software\{browser}\NativeMessagingHosts\com.lenlu.foldergate'
    with winreg.OpenKey(winreg.HKEY_CURRENT_USER, key) as entry:
        assert Path(winreg.QueryValueEx(entry, '')[0]) == root / 'native-host.json'

for native in [False, True]:
    args = [str(root / 'FolderGateMcp.exe'), origin if native else '--stdio']
    requests = [
        {'id': 1, 'method': 'initialize', 'params': {'protocolVersion': '2025-06-18'}},
        {'method': 'notifications/initialized'},
        {'id': 2, 'method': 'tools/list'},
        {'id': 3, 'method': 'tools/call', 'params': {'name':'read_text_file','arguments':{'name':'../bad.txt'}}},
        {'id': 4, 'method': 'tools/call', 'params': {'name':'shell','arguments':{}}},
    ]
    wire = bytearray()
    for req in requests:
        msg = json.dumps({'jsonrpc':'2.0', **req}).encode()
        wire.extend(struct.pack('<I',len(msg))+msg if native else msg+b'\n')
    data = subprocess.run(args, input=wire, capture_output=True, check=True, timeout=15).stdout
    if native:
        responses = []
        while data:
            size = struct.unpack('<I', data[:4])[0]
            responses.append(json.loads(data[4:4+size]))
            data = data[4+size:]
    else:
        responses = [json.loads(line) for line in data.splitlines()]
    assert [r['id'] for r in responses] == [1,2,3,4]
    assert responses[0]['result']['protocolVersion'] == '2025-06-18'
    assert {t['name'] for t in responses[1]['result']['tools']} == {'list_directory','read_text_file','write_text_file'}
    assert all(r['result']['isError'] for r in responses[2:])
print('Both MCP transports and installed browser registrations passed.')
