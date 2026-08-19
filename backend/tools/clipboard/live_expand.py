# Copyright (c) 2026 Mr-Aurevo-X. All rights reserved.
# SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0
# Author: Mr-Aurevo-X | https://github.com/Mr-Aurevo-X

"""Global keyboard expansion after Space / Enter / Tab (ctypes, no pynput)."""

from __future__ import annotations

import ctypes
import ctypes.wintypes as wt
import json
import os
import threading
import time
from pathlib import Path
from typing import Callable

user32 = ctypes.WinDLL("user32", use_last_error=True)
kernel32 = ctypes.WinDLL("kernel32", use_last_error=True)

WH_KEYBOARD_LL = 13
WM_KEYDOWN = 0x0100
WM_SYSKEYDOWN = 0x0104
WM_KEYUP = 0x0101
WM_SYSKEYUP = 0x0105

VK_BACK = 0x08
VK_TAB = 0x09
VK_RETURN = 0x0D
VK_SHIFT = 0x10
VK_CONTROL = 0x11
VK_MENU = 0x12
VK_CAPITAL = 0x14
VK_SPACE = 0x20
VK_LWIN = 0x5B
VK_RWIN = 0x5C
VK_PACKET = 0xE7

LLKHF_INJECTED = 0x10

INPUT_KEYBOARD = 1
KEYEVENTF_KEYUP = 0x0002
KEYEVENTF_UNICODE = 0x0004
CF_UNICODETEXT = 13
GMEM_MOVEABLE = 0x0002


class KBDLLHOOKSTRUCT(ctypes.Structure):
    _fields_ = [
        ("vkCode", wt.DWORD),
        ("scanCode", wt.DWORD),
        ("flags", wt.DWORD),
        ("time", wt.DWORD),
        ("dwExtraInfo", ctypes.POINTER(ctypes.c_ulong)),
    ]


class KEYBDINPUT(ctypes.Structure):
    _fields_ = [
        ("wVk", wt.WORD),
        ("wScan", wt.WORD),
        ("dwFlags", wt.DWORD),
        ("time", wt.DWORD),
        ("dwExtraInfo", ctypes.POINTER(ctypes.c_ulong)),
    ]


class INPUT(ctypes.Structure):
    class _I(ctypes.Union):
        _fields_ = [("ki", KEYBDINPUT)]

    _anonymous_ = ("i",)
    _fields_ = [("type", wt.DWORD), ("i", _I)]


LowLevelKeyboardProc = ctypes.WINFUNCTYPE(
    ctypes.c_long, ctypes.c_int, wt.WPARAM, wt.LPARAM
)

user32.SetWindowsHookExW.argtypes = [ctypes.c_int, LowLevelKeyboardProc, wt.HINSTANCE, wt.DWORD]
user32.SetWindowsHookExW.restype = wt.HHOOK
user32.CallNextHookEx.argtypes = [wt.HHOOK, ctypes.c_int, wt.WPARAM, wt.LPARAM]
user32.CallNextHookEx.restype = ctypes.c_long
user32.UnhookWindowsHookEx.argtypes = [wt.HHOOK]
user32.UnhookWindowsHookEx.restype = wt.BOOL
user32.GetMessageW.argtypes = [ctypes.POINTER(wt.MSG), wt.HWND, wt.UINT, wt.UINT]
user32.GetMessageW.restype = wt.BOOL
user32.TranslateMessage.argtypes = [ctypes.POINTER(wt.MSG)]
user32.DispatchMessageW.argtypes = [ctypes.POINTER(wt.MSG)]
user32.PostThreadMessageW.argtypes = [wt.DWORD, wt.UINT, wt.WPARAM, wt.LPARAM]
user32.ToUnicode.argtypes = [
    wt.UINT,
    wt.UINT,
    ctypes.POINTER(ctypes.c_ubyte),
    wt.LPWSTR,
    ctypes.c_int,
    wt.UINT,
]
user32.ToUnicode.restype = ctypes.c_int
user32.GetKeyboardState.argtypes = [ctypes.POINTER(ctypes.c_ubyte)]
user32.GetAsyncKeyState.argtypes = [ctypes.c_int]
user32.GetForegroundWindow.restype = wt.HWND
user32.GetWindowTextW.argtypes = [wt.HWND, wt.LPWSTR, ctypes.c_int]
user32.SendInput.argtypes = [wt.UINT, ctypes.POINTER(INPUT), ctypes.c_int]
user32.SendInput.restype = wt.UINT
user32.OpenClipboard.argtypes = [wt.HWND]
user32.CloseClipboard.restype = wt.BOOL
user32.EmptyClipboard.restype = wt.BOOL
user32.SetClipboardData.argtypes = [wt.UINT, wt.HANDLE]
user32.SetClipboardData.restype = wt.HANDLE
user32.GetClipboardData.argtypes = [wt.UINT]
user32.GetClipboardData.restype = wt.HANDLE
kernel32.GlobalAlloc.argtypes = [wt.UINT, ctypes.c_size_t]
kernel32.GlobalAlloc.restype = wt.HGLOBAL
kernel32.GlobalLock.argtypes = [wt.HGLOBAL]
kernel32.GlobalLock.restype = ctypes.c_void_p
kernel32.GlobalUnlock.argtypes = [wt.HGLOBAL]
kernel32.GetModuleHandleW.argtypes = [wt.LPCWSTR]
kernel32.GetModuleHandleW.restype = wt.HMODULE
kernel32.GetCurrentThreadId.restype = wt.DWORD

WM_QUIT = 0x0012


def _settings_path() -> Path:
    local = os.environ.get("LOCALAPPDATA") or str(Path.home() / "AppData" / "Local")
    p = Path(local) / "Mr-Aurevo-X" / "SnipExpand"
    p.mkdir(parents=True, exist_ok=True)
    return p / "settings.json"


def load_live_enabled(default: bool = False) -> bool:
    path = _settings_path()
    if not path.is_file():
        return default
    try:
        data = json.loads(path.read_text(encoding="utf-8"))
        return bool(data.get("live_enabled", default))
    except Exception:
        return default


def save_live_enabled(enabled: bool) -> None:
    path = _settings_path()
    data = {}
    if path.is_file():
        try:
            data = json.loads(path.read_text(encoding="utf-8"))
        except Exception:
            data = {}
    data["live_enabled"] = bool(enabled)
    path.write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8")


def _foreground_title() -> str:
    hwnd = user32.GetForegroundWindow()
    if not hwnd:
        return ""
    buf = ctypes.create_unicode_buffer(512)
    user32.GetWindowTextW(hwnd, buf, 512)
    return buf.value or ""


def _is_snip_foreground() -> bool:
    title = _foreground_title().lower()
    return "snipexpand" in title or "clipboard" in title


def _send_vk(vk: int, up: bool = False) -> None:
    inp = INPUT()
    inp.type = INPUT_KEYBOARD
    inp.ki = KEYBDINPUT(vk, 0, KEYEVENTF_KEYUP if up else 0, 0, None)
    user32.SendInput(1, ctypes.byref(inp), ctypes.sizeof(INPUT))


def _send_unicode(ch: str) -> None:
    for c in ch:
        code = ord(c)
        down = INPUT()
        down.type = INPUT_KEYBOARD
        down.ki = KEYBDINPUT(0, code, KEYEVENTF_UNICODE, 0, None)
        up = INPUT()
        up.type = INPUT_KEYBOARD
        up.ki = KEYBDINPUT(0, code, KEYEVENTF_UNICODE | KEYEVENTF_KEYUP, 0, None)
        arr = (INPUT * 2)(down, up)
        user32.SendInput(2, arr, ctypes.sizeof(INPUT))


def _set_clipboard_text(text: str) -> bool:
    data = text.encode("utf-16-le") + b"\x00\x00"
    if not user32.OpenClipboard(None):
        return False
    try:
        user32.EmptyClipboard()
        h = kernel32.GlobalAlloc(GMEM_MOVEABLE, len(data))
        if not h:
            return False
        ptr = kernel32.GlobalLock(h)
        if not ptr:
            return False
        ctypes.memmove(ptr, data, len(data))
        kernel32.GlobalUnlock(h)
        if not user32.SetClipboardData(CF_UNICODETEXT, h):
            return False
        return True
    finally:
        user32.CloseClipboard()


def _paste_clipboard() -> None:
    _send_vk(VK_CONTROL, False)
    _send_vk(ord("V"), False)
    _send_vk(ord("V"), True)
    _send_vk(VK_CONTROL, True)


def _backspaces(n: int) -> None:
    for _ in range(max(0, n)):
        _send_vk(VK_BACK, False)
        _send_vk(VK_BACK, True)


def _vk_to_char(vk: int, scan: int) -> str:
    state = (ctypes.c_ubyte * 256)()
    user32.GetKeyboardState(state)
    buf = ctypes.create_unicode_buffer(8)
    n = user32.ToUnicode(vk, scan, state, buf, 8, 0)
    if n > 0:
        return buf.value[:n]
    return ""


class LiveExpander:
    def __init__(self, load_snippets: Callable[[], list]):
        self._load_snippets = load_snippets
        self._enabled = False
        self._buffer = ""
        self._max_buf = 128
        self._hook = None
        self._thread: threading.Thread | None = None
        self._tid = 0
        self._proc = None
        self._busy = False
        self._lock = threading.Lock()

    @property
    def enabled(self) -> bool:
        return self._enabled

    def set_enabled(self, on: bool) -> None:
        self._enabled = bool(on)
        save_live_enabled(self._enabled)
        if self._enabled:
            self.start()
        else:
            self.stop()
            with self._lock:
                self._buffer = ""

    def start(self) -> None:
        if self._thread and self._thread.is_alive():
            return
        self._thread = threading.Thread(target=self._run, name="SnipExpandLive", daemon=True)
        self._thread.start()

    def stop(self) -> None:
        if self._tid:
            user32.PostThreadMessageW(self._tid, WM_QUIT, 0, 0)
        if self._hook:
            try:
                user32.UnhookWindowsHookEx(self._hook)
            except Exception:
                pass
            self._hook = None

    def _run(self) -> None:
        self._tid = kernel32.GetCurrentThreadId()
        self._proc = LowLevelKeyboardProc(self._callback)
        mod = kernel32.GetModuleHandleW(None)
        self._hook = user32.SetWindowsHookExW(WH_KEYBOARD_LL, self._proc, mod, 0)
        if not self._hook:
            return
        msg = wt.MSG()
        while user32.GetMessageW(ctypes.byref(msg), None, 0, 0) > 0:
            user32.TranslateMessage(ctypes.byref(msg))
            user32.DispatchMessageW(ctypes.byref(msg))
        if self._hook:
            user32.UnhookWindowsHookEx(self._hook)
            self._hook = None

    def _callback(self, nCode: int, wParam: int, lParam: int) -> int:
        if nCode >= 0 and self._enabled and not self._busy:
            try:
                info = ctypes.cast(lParam, ctypes.POINTER(KBDLLHOOKSTRUCT)).contents
                injected = bool(info.flags & LLKHF_INJECTED)
                if not injected and wParam in (WM_KEYDOWN, WM_SYSKEYDOWN):
                    self._on_key(info.vkCode, info.scanCode)
            except Exception:
                pass
        return user32.CallNextHookEx(self._hook, nCode, wParam, lParam)

    def _on_key(self, vk: int, scan: int) -> None:
        if vk in (VK_SHIFT, VK_CONTROL, VK_MENU, VK_LWIN, VK_RWIN, VK_CAPITAL):
            return
        if user32.GetAsyncKeyState(VK_CONTROL) & 0x8000:
            return
        if user32.GetAsyncKeyState(VK_MENU) & 0x8000:
            return
        if _is_snip_foreground():
            with self._lock:
                self._buffer = ""
            return

        if vk == VK_BACK:
            with self._lock:
                self._buffer = self._buffer[:-1]
            return

        if vk in (VK_SPACE, VK_RETURN, VK_TAB):
            sep = " " if vk == VK_SPACE else ("\n" if vk == VK_RETURN else "\t")
            self._try_expand(sep)
            return

        ch = _vk_to_char(vk, scan)
        if not ch or ch < " ":
            # navigation / unknown — reset buffer
            if vk not in (VK_PACKET,):
                with self._lock:
                    if vk >= 0x25 and vk <= 0x28:  # arrows
                        self._buffer = ""
            return
        with self._lock:
            self._buffer = (self._buffer + ch)[-self._max_buf :]

    def _try_expand(self, sep: str) -> None:
        with self._lock:
            buf = self._buffer
        if not buf:
            return
        snippets = []
        try:
            snippets = list(self._load_snippets() or [])
        except Exception:
            return
        candidates = []
        for s in snippets:
            if not s.get("enabled", True):
                continue
            tr = (s.get("trigger") or "").strip()
            if not tr:
                continue
            candidates.append((tr, s.get("body") or ""))
        candidates.sort(key=lambda x: len(x[0]), reverse=True)
        match_tr = None
        match_body = None
        for tr, body in candidates:
            if buf.endswith(tr):
                match_tr = tr
                match_body = body
                break
        if not match_tr:
            with self._lock:
                self._buffer = ""
            return

        # Schedule expansion shortly so the separator key finishes first
        def _do() -> None:
            time.sleep(0.02)
            self._expand_now(match_tr, match_body, sep)

        threading.Thread(target=_do, daemon=True).start()

    def _expand_now(self, trigger: str, body: str, sep: str) -> None:
        if self._busy:
            return
        self._busy = True
        try:
            # erase separator + trigger (separator already typed)
            _backspaces(len(trigger) + len(sep))
            time.sleep(0.01)
            if body:
                if _set_clipboard_text(body):
                    time.sleep(0.01)
                    _paste_clipboard()
                else:
                    _send_unicode(body)
            with self._lock:
                self._buffer = ""
        finally:
            time.sleep(0.05)
            self._busy = False


_expander: LiveExpander | None = None


def get_expander(load_snippets: Callable[[], list]) -> LiveExpander:
    global _expander
    if _expander is None:
        _expander = LiveExpander(load_snippets)
        if load_live_enabled(False):
            _expander.set_enabled(True)
    return _expander
