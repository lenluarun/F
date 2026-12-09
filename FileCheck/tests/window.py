"""Scan with the installed Windows app and inspect its actual result rows."""
import ctypes as c
from ctypes import wintypes as w
import subprocess, sys, tempfile, time
from pathlib import Path
u=c.WinDLL('user32')
fn=c.WINFUNCTYPE(w.BOOL,w.HWND,w.LPARAM)
u.EnumWindows.argtypes=[fn,w.LPARAM]
u.EnumChildWindows.argtypes=[w.HWND,fn,w.LPARAM]
u.GetWindowTextW.argtypes=[w.HWND,w.LPWSTR,c.c_int]
u.GetClassNameW.argtypes=[w.HWND,w.LPWSTR,c.c_int]
u.PostMessageW.argtypes=[w.HWND,w.UINT,w.WPARAM,w.LPARAM]
u.SendMessageW.argtypes=[w.HWND,w.UINT,w.WPARAM,w.LPARAM]
def handles(parent=None):
    rows=[]
    @fn
    def collect(h,_):
        t=c.create_unicode_buffer(1024);k=c.create_unicode_buffer(256)
        u.GetWindowTextW(h,t,1024);u.GetClassNameW(h,k,256);rows.append((h,t.value,k.value));return True
    if parent:u.EnumChildWindows(parent,collect,0)
    else:u.EnumWindows(collect,0)
    return rows
def wait(check):
    for _ in range(150):
        result=check()
        if result:return result
        time.sleep(.1)
    raise AssertionError('Expected Windows UI state was not reached')
with tempfile.TemporaryDirectory() as folder:
    root=Path(folder);(root/'nested').mkdir()
    for path,content in [('a.txt','first'),('nested/b.txt','first'),('other.txt','third')]:
        (root/path).write_text(content)
    app=subprocess.Popen([sys.argv[1],folder])
    try:
        win=wait(lambda:next((h for h,t,k in handles() if t=='Lenlu FileCheck'),None))
        click=lambda name:u.PostMessageW(next(h for h,t,k in handles(win) if t==name),0xF5,0,0)
        wait(lambda:any(t=='A digital product by Lenlu Groups' for _,t,_ in handles(win)))
        click('Scan folder')
        wait(lambda:any('Scan complete · 1 duplicate group' in t for h,t,k in handles(win)))
        lists=[h for h,t,k in handles(win) if 'LISTVIEW' in k.upper()]
        assert sorted(u.SendMessageW(h,0x1004,0,0) for h in lists)==[1,2]
        assert (root/'nested/b.txt').read_text()=='first'
        click('Include subfolders');click('Scan folder')
        wait(lambda:any('Scan complete · 0 duplicate group' in t for h,t,k in handles(win)))
        assert all(u.SendMessageW(h,0x1004,0,0)==0 for h in lists)
        u.PostMessageW(win,0x10,0,0);app.wait(timeout=8)
    finally:
        if app.poll() is None:app.kill();app.wait()
print('Installed app found the nested duplicate and cleared results on a top-level-only rescan.')
