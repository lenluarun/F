"""Check controller lifecycle and actual approved file operations over HTTP and TLS."""
import http.client
import ipaddress
import json
import os
from pathlib import Path
import re
import shutil
import socket
import ssl
import subprocess
import sys
import tempfile
import time
import urllib.error
import urllib.parse
import urllib.request

from windows_dialogs import consent, wait_window, windows, user

install=Path(sys.argv[1])
with subprocess.Popen([str(install/'FolderGate.exe'),'--controller-only']) as controller:
    hwnd=wait_window('FolderGate · Host controller')
    try:
        for _ in range(100):
            found=re.search(r'http://127\.0\.0\.1:\d+/',str(windows(hwnd)))
            if found:break
            time.sleep(.1)
        assert found,'Controller did not publish its local address.'
        local=found.group()
        for _ in range(2):
            assert urllib.request.urlopen(local+'health',timeout=3).read()==b'ready'
            time.sleep(.4)
    finally:
        user.PostMessageW(hwnd,0x10,0,0)
        controller.wait(timeout=10)
try:
    urllib.request.urlopen(local+'health',timeout=2)
except OSError:pass
else:raise AssertionError('Controller did not release its listener.')

with tempfile.TemporaryDirectory(dir=Path.cwd()) as temp:
    folder=Path(temp);(folder/'drafts').mkdir()
    openssl=shutil.which('openssl') or str(Path(os.environ['ProgramFiles'])/'Git/usr/bin/openssl.exe')
    ip=next(a[4][0] for a in socket.getaddrinfo(socket.gethostname(),None,socket.AF_INET) if ipaddress.ip_address(a[4][0]).is_private and not ipaddress.ip_address(a[4][0]).is_loopback)
    cert=folder/'cert.pem';key=folder/'key.pem'
    subprocess.run([openssl,'req','-x509','-newkey','rsa:2048','-nodes','-days','1','-subj','/CN=FolderGateTest','-addext','subjectAltName=IP:'+ip,'-keyout',str(key),'-out',str(cert)],check=True,capture_output=True)
    for network in [False,True]:
        args=[str(install/'FolderGateHost.exe')]
        if network:args+=['--lan',ip,'--cert',str(cert),'--key',str(key)]
        with subprocess.Popen(args,stdin=subprocess.PIPE,stdout=subprocess.PIPE,text=True) as host:
            try:
                url=urllib.parse.urlsplit(host.stdout.readline().strip());assert url.hostname
                origin=url.scheme+'://'+url.netloc
                client=urllib.request.build_opener(urllib.request.ProxyHandler({}),urllib.request.HTTPSHandler(context=ssl.create_default_context(cafile=str(cert))))
                print("Checking", origin, flush=True)
                with client.open(origin+'/health',timeout=10) as health:
                    assert health.read()==b'ready'
                def request(tool,arguments,auth=True,source=origin):
                    headers={'Origin':source,'Content-Type':'application/json','X-FolderGate':'dashboard'}
                    if auth and network:headers['Authorization']='Bearer '+url.fragment
                    connection = (http.client.HTTPSConnection(url.hostname,url.port,timeout=35,context=ssl.create_default_context(cafile=str(cert)))
                                  if network else http.client.HTTPConnection(url.hostname,url.port,timeout=35))
                    try:
                        connection.request('POST','/api/tool',json.dumps({'name':tool,'arguments':arguments}),headers)
                        response=connection.getresponse()
                        body=response.read()
                        if response.status>=400:raise urllib.error.HTTPError(origin,response.status,response.reason,response.headers,None)
                        return json.loads(body)
                    finally:connection.close()
                for auth,source in [(True,'https://another.invalid')]+([(False,origin)] if network else []):
                    try:request('list_directory',{},auth,source)
                    except urllib.error.HTTPError as exc:assert exc.code==403
                    else:raise AssertionError('Access should have been denied.')
                done=consent(folder)
                result=request('write_text_file',{'name':'drafts/host.md','text':'verified '+url.scheme})
                assert not result['isError'],result;done()
                done=consent();result=request('read_text_file',{'name':'drafts/host.md'});done()
                assert result['content'][0]['text']=='verified '+url.scheme
                done=consent(approve=False);result=request('write_text_file',{'name':'drafts/host.md','text':'denied'});done()
                assert result['isError'] and (folder/'drafts/host.md').read_text()=='verified '+url.scheme
            finally:
                host.stdin.close();host.wait(timeout=10)
