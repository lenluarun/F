"""Read and save an approved subfolder file using only the installed WinForms UI."""
import ctypes as c
from ctypes import wintypes as w
from pathlib import Path
import subprocess
import sys
import tempfile
import time
from windows_dialogs import consent, user, wait_window, windows

user.GetWindowLongW.argtypes=[w.HWND,c.c_int]
def eventually(check):
    deadline=time.monotonic()+12
    while time.monotonic()<deadline:
        value=check()
        if value:return value
        time.sleep(.1)
    raise AssertionError('Native workspace did not reach the expected state.')

def button(hwnd,label):
    return eventually(lambda:next((h for h,t,k in windows(hwnd) if t==label and 'BUTTON' in k.upper()),None))

def click(hwnd,label):
    user.PostMessageW(button(hwnd,label),0xF5,0,0)

def set_text(handle,value):
    buf=c.create_unicode_buffer(value)
    user.SendMessageW(handle,12,0,c.addressof(buf))

def get_text(handle):
    buf=c.create_unicode_buffer(1024)
    user.SendMessageW(handle,13,len(buf),c.addressof(buf))
    return buf.value

with tempfile.TemporaryDirectory(dir=Path.cwd()) as temp:
    root=Path(temp)
    (root/'drafts').mkdir()
    path=root/'drafts'/'native.md'
    path.write_text('Native workspace original',encoding='utf-8')
    proc=subprocess.Popen([str(Path(sys.argv[1])/'FolderGate.exe')])
    try:
        hwnd=wait_window('FolderGate · Workspace')
        eventually(lambda:any('Dashboard online' in t for _,t,_ in windows(hwnd)))
        click(hwnd,'‹   Collapse sidebar');click(hwnd,'»')
        finish=consent(root)
        click(hwnd,'Open workspace');finish()
        eventually(lambda:any('Approved folder' in t for _,t,_ in windows(hwnd)))
        edits=[h for h,t,k in windows(hwnd) if 'EDIT' in k.upper()]
        single=next(h for h in edits if not user.GetWindowLongW(h,-16)&4)
        multi=next(h for h in edits if user.GetWindowLongW(h,-16)&4)
        set_text(single,'drafts/native.md')
        finish=consent();click(hwnd,'Read file');finish()
        eventually(lambda:get_text(multi)=='Native workspace original')
        set_text(multi,'Native workspace approved edit')
        finish=consent();click(hwnd,'Review and save');finish()
        eventually(lambda:path.read_text(encoding='utf-8')=='Native workspace approved edit')
        eventually(lambda:any('Saved drafts/native.md' in t for _,t,_ in windows(hwnd)))
        user.PostMessageW(hwnd,0x10,0,0);proc.wait(timeout=10)
    finally:
        if proc.poll() is None:proc.kill();proc.wait()
print('Native workspace opened, sidebar toggled, subfolder read and edit approved, saved bytes verified.')
