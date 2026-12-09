"""Drive the real Windows consent dialogs from installer integration tests."""
import ctypes as c
from ctypes import wintypes as w
import time
import threading

user = c.WinDLL('user32', use_last_error=True)
callback = c.WINFUNCTYPE(w.BOOL, w.HWND, w.LPARAM)
user.EnumWindows.argtypes=[callback,w.LPARAM]
user.EnumChildWindows.argtypes=[w.HWND,callback,w.LPARAM]
user.GetWindowTextW.argtypes=[w.HWND,w.LPWSTR,c.c_int]
user.GetClassNameW.argtypes=[w.HWND,w.LPWSTR,c.c_int]
user.SendMessageW.argtypes=[w.HWND,w.UINT,w.WPARAM,w.LPARAM]
user.PostMessageW.argtypes=[w.HWND,w.UINT,w.WPARAM,w.LPARAM]
user.IsWindowVisible.argtypes=[w.HWND]

def windows(parent=None):
    found=[]
    def collect(handle,_):
        text=c.create_unicode_buffer(2048);cls=c.create_unicode_buffer(256)
        user.GetWindowTextW(handle,text,2048);user.GetClassNameW(handle,cls,256)
        found.append((handle,text.value,cls.value));return True
    fn=callback(collect)
    if parent:user.EnumChildWindows(parent,fn,0)
    else:user.EnumWindows(fn,0)
    return found

def wait_window(title):
    end=time.monotonic()+22
    while time.monotonic()<end:
        for hwnd,text,_ in windows():
            if text==title and user.IsWindowVisible(hwnd):return hwnd
        time.sleep(.1)
    raise AssertionError('Missing dialog '+title)

def consent(folder=None, approve=True):
    errors=[]
    def handle():
        try:
            if folder:
                win=wait_window('FolderGate · Choose workspace')
                controls=windows(win)
                edit=next(h for h,t,k in controls if 'EDIT' in k.upper())
                path=c.create_unicode_buffer(str(folder))
                user.SendMessageW(edit,12,0,c.addressof(path))
                box=next(h for h,t,k in controls if t.startswith('Allow individual'))
                user.SendMessageW(box,0xF5,0,0)
                user.PostMessageW(next(h for h,t,k in controls if t=='Use folder'),0xF5,0,0)
            win=wait_window('FolderGate · Desktop approval')
            button=next(h for h,t,k in windows(win) if t==('Approve once' if approve else 'Deny'))
            user.PostMessageW(button,0xF5,0,0)
        except BaseException as exc:errors.append(exc)
    t=threading.Thread(target=handle,daemon=True);t.start()
    def finished():
        t.join(25);assert not t.is_alive();assert not errors,errors
    return finished
