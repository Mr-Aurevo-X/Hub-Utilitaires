# Copyright (C) 2026 Mr-Aurevo-X
# SPDX-License-Identifier: GPL-3.0-or-later

"""ClipBoard host API — adapted for Hub-Utilitaires in-process embed."""
from __future__ import annotations

import sys
from pathlib import Path
from typing import Any

_HOST_DIR = Path(__file__).resolve().parents[2]
if str(_HOST_DIR) not in sys.path:
    sys.path.insert(0, str(_HOST_DIR))

from tools._suite_api import SuiteApiMixin  # noqa: E402
from suite_launch import resolve_suite_accent, resolve_suite_language  # noqa: E402

import hashlib
import json
import sys
import uuid
from datetime import datetime, timezone
from pathlib import Path


import hub_data  # noqa: E402
from tools.clipboard.live_expand import get_expander  # noqa: E402
DEFAULT_ACCENT = "#e03545"
ENV_ACCENT = "MRAUREVOX_ACCENT"
ENV_LANG = "MRAUREVOX_LANG"
_MAX_HISTORY = 100
_CF_UNICODETEXT = 13
_GMEM_MOVEABLE = 0x0002


def _snippets_path() -> Path:
    p = hub_data.data_root() / "SnipExpand"
    p.mkdir(parents=True, exist_ok=True)
    return p / "snippets.json"


def load_snippets() -> list[dict[str, Any]]:
    path = _snippets_path()
    if not path.is_file():
        return []
    try:
        data = json.loads(path.read_text(encoding="utf-8-sig"))
        items = data if isinstance(data, list) else (data or {}).get("snippets") or []
        out: list[dict[str, Any]] = []
        for it in items:
            if not isinstance(it, dict):
                continue
            out.append(
                {
                    "id": str(it.get("id") or uuid.uuid4()),
                    "trigger": str(it.get("trigger") or ""),
                    "body": str(it.get("body") or ""),
                    "enabled": bool(it.get("enabled", True)),
                }
            )
        return out
    except (OSError, json.JSONDecodeError, TypeError):
        return []


def save_snippets(items: list[dict[str, Any]]) -> None:
    path = _snippets_path()
    payload = [
        {
            "id": str(it.get("id") or uuid.uuid4()),
            "trigger": str(it.get("trigger") or ""),
            "body": str(it.get("body") or ""),
            "enabled": bool(it.get("enabled", True)),
        }
        for it in items
    ]
    path.write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")










def _appdata_dir() -> Path:
    folder = hub_data.data_root()
    folder.mkdir(parents=True, exist_ok=True)
    return folder


def _history_path() -> Path:
    return _appdata_dir() / "clipboard-history.json"


def _settings_path() -> Path:
    return _appdata_dir() / "clipboard-settings.json"


def _pins_path() -> Path:
    return _appdata_dir() / "clipboard-pins.json"


def _make_id(text: str, ts: str = "") -> str:
    raw = f"{ts}\n{text}".encode("utf-8", errors="replace")
    return hashlib.sha1(raw, usedforsecurity=False).hexdigest()[:16]


def _looks_like_password(text: str) -> bool:
    """Heuristic: single token with mixed character classes — skip disk persist."""
    s = (text or "").strip()
    if not s or any(c.isspace() for c in s):
        return False
    if len(s) < 8 or len(s) > 128:
        return False
    has_letter = any(c.isalpha() for c in s)
    has_digit = any(c.isdigit() for c in s)
    has_special = any(not c.isalnum() for c in s)
    return sum((has_letter, has_digit, has_special)) >= 2


def _clipboard_is_private() -> bool:
    """True when the program that copied asks not to be recorded, as password managers do.

    Called with the clipboard open.
    """
    import ctypes

    user32 = ctypes.WinDLL("user32")
    kernel32 = ctypes.WinDLL("kernel32")
    user32.RegisterClipboardFormatW.argtypes = [ctypes.c_wchar_p]
    user32.GetClipboardData.restype = ctypes.c_void_p
    kernel32.GlobalLock.argtypes = kernel32.GlobalUnlock.argtypes = [ctypes.c_void_p]
    kernel32.GlobalLock.restype = ctypes.c_void_p
    for name in ("ExcludeClipboardContentFromMonitorProcessing", "Clipboard Viewer Ignore"):
        if user32.IsClipboardFormatAvailable(user32.RegisterClipboardFormatW(name)):
            return True
    handle = user32.GetClipboardData(user32.RegisterClipboardFormatW("CanIncludeInClipboardHistory"))
    ptr = kernel32.GlobalLock(handle) if handle else None
    if not ptr:
        return False
    try:
        return ctypes.c_uint32.from_address(ptr).value == 0
    finally:
        kernel32.GlobalUnlock(handle)


def _read_clipboard_ctypes() -> str | None:
    try:
        import ctypes

        user32 = ctypes.windll.user32
        kernel32 = ctypes.windll.kernel32

        if not user32.OpenClipboard(None):
            return None
        try:
            if _clipboard_is_private():
                return ""
            handle = user32.GetClipboardData(_CF_UNICODETEXT)
            if not handle:
                return ""
            ptr = kernel32.GlobalLock(handle)
            if not ptr:
                return ""
            try:
                return ctypes.wstring_at(ptr)
            finally:
                kernel32.GlobalUnlock(handle)
        finally:
            user32.CloseClipboard()
    except Exception:
        return None


def _write_clipboard_ctypes(text: str) -> bool:
    try:
        import ctypes

        user32 = ctypes.windll.user32
        kernel32 = ctypes.windll.kernel32

        data = text.encode("utf-16-le") + b"\x00\x00"
        if not user32.OpenClipboard(None):
            return False
        try:
            user32.EmptyClipboard()
            h_mem = kernel32.GlobalAlloc(_GMEM_MOVEABLE, len(data))
            if not h_mem:
                return False
            ptr = kernel32.GlobalLock(h_mem)
            if not ptr:
                kernel32.GlobalFree(h_mem)
                return False
            ctypes.memmove(ptr, data, len(data))
            kernel32.GlobalUnlock(h_mem)
            if not user32.SetClipboardData(_CF_UNICODETEXT, h_mem):
                kernel32.GlobalFree(h_mem)
                return False
            return True
        finally:
            user32.CloseClipboard()
    except Exception:
        return False


def _read_clipboard_tk() -> str | None:
    try:
        import tkinter

        root = tkinter.Tk()
        root.withdraw()
        try:
            return root.clipboard_get()
        except tkinter.TclError:
            return ""
        finally:
            root.destroy()
    except Exception:
        return None


def _write_clipboard_tk(text: str) -> bool:
    try:
        import tkinter

        root = tkinter.Tk()
        root.withdraw()
        try:
            root.clipboard_clear()
            root.clipboard_append(text)
            root.update()
            return True
        finally:
            root.destroy()
    except Exception:
        return False


def get_clipboard_text() -> str:
    text = _read_clipboard_ctypes()
    if text is None:
        text = _read_clipboard_tk()
    return text if text is not None else ""


def set_clipboard_text(text: str) -> bool:
    if _write_clipboard_ctypes(text):
        return True
    return _write_clipboard_tk(text)


class ClipBoardHostApi(SuiteApiMixin):
    def __init__(self) -> None:
        self._last_text: str | None = None
        self._items: list[dict[str, Any]] = []
        self._pinned_ids: set[str] = set()
        self._clear_on_exit = True
        self._snippets: list[dict[str, Any]] = load_snippets()
        self._expander = get_expander(lambda: self._snippets)
        self._load_settings()
        self._load_pins()
        self._load_history()

    def _set_window(self, window: Any) -> None:
        self._window = window

    def get_suite_accent(self) -> dict:
        return {"ok": True, "accent": resolve_suite_accent()}

    def get_suite_settings(self) -> dict:
        return {
            "ok": True,
            "accent": resolve_suite_accent(),
            "language": resolve_suite_language(),
        }

    def get_suite_language(self) -> dict:
        return {"ok": True, "language": resolve_suite_language()}

    def list_snippets(self) -> dict:
        return {"ok": True, "items": list(self._snippets), "liveEnabled": self._expander.enabled}

    def save_snippet(self, trigger: str, body: str, item_id: str = "", enabled: bool = True) -> dict:
        trigger = str(trigger or "").strip()
        body = "" if body is None else str(body)
        if not trigger:
            return {"ok": False, "error": "Trigger vide"}
        item_id = str(item_id or "").strip() or str(uuid.uuid4())
        found = False
        for it in self._snippets:
            if str(it.get("id")) == item_id:
                it["trigger"] = trigger
                it["body"] = body
                it["enabled"] = bool(enabled)
                found = True
                break
        if not found:
            self._snippets.append(
                {"id": item_id, "trigger": trigger, "body": body, "enabled": bool(enabled)}
            )
        save_snippets(self._snippets)
        return {"ok": True, "id": item_id}

    def delete_snippet(self, item_id: str) -> dict:
        item_id = str(item_id or "").strip()
        before = len(self._snippets)
        self._snippets = [it for it in self._snippets if str(it.get("id")) != item_id]
        save_snippets(self._snippets)
        return {"ok": True, "removed": before - len(self._snippets)}

    def get_live_expand(self) -> dict:
        return {"ok": True, "enabled": self._expander.enabled}

    def set_live_expand(self, enabled: bool = False) -> dict:
        self._expander.set_enabled(bool(enabled))
        return {"ok": True, "enabled": self._expander.enabled}

    def _load_settings(self) -> None:
        path = _settings_path()
        if not path.is_file():
            self._clear_on_exit = True
            return
        try:
            data = json.loads(path.read_text(encoding="utf-8-sig"))
            self._clear_on_exit = bool((data or {}).get("clearOnExit", True))
        except (OSError, json.JSONDecodeError, TypeError):
            self._clear_on_exit = True

    def _save_settings(self) -> None:
        try:
            _settings_path().write_text(
                json.dumps({"clearOnExit": self._clear_on_exit}, ensure_ascii=False, indent=2),
                encoding="utf-8",
            )
        except OSError:
            pass

    def _load_pins(self) -> None:
        path = _pins_path()
        if not path.is_file():
            self._pinned_ids = set()
            return
        try:
            data = json.loads(path.read_text(encoding="utf-8-sig"))
            ids = data if isinstance(data, list) else (data or {}).get("ids") or []
            self._pinned_ids = {str(x) for x in ids if x}
        except (OSError, json.JSONDecodeError, TypeError):
            self._pinned_ids = set()

    def _save_pins(self) -> None:
        try:
            _pins_path().write_text(
                json.dumps({"ids": sorted(self._pinned_ids)}, ensure_ascii=False, indent=2),
                encoding="utf-8",
            )
        except OSError:
            pass

    def _load_history(self) -> None:
        path = _history_path()
        if not path.is_file():
            self._items = []
            return
        try:
            data = json.loads(path.read_text(encoding="utf-8-sig"))
            items = data if isinstance(data, list) else (data or {}).get("items") or []
            cleaned: list[dict[str, Any]] = []
            for it in items:
                if not isinstance(it, dict):
                    continue
                text = it.get("text")
                if text is None:
                    continue
                ts = str(it.get("ts") or "")
                item_id = str(it.get("id") or "") or _make_id(str(text), ts)
                cleaned.append(
                    {
                        "id": item_id,
                        "text": str(text),
                        "ts": ts,
                        "pinned": item_id in self._pinned_ids,
                    }
                )
            self._items = cleaned[:_MAX_HISTORY]
            if self._items:
                self._last_text = self._items[0]["text"]
        except (OSError, json.JSONDecodeError, TypeError):
            self._items = []

    def _save_history(self) -> None:
        path = _history_path()
        try:
            payload = [
                {"id": it.get("id"), "text": it.get("text"), "ts": it.get("ts")}
                for it in self._items
                if not _looks_like_password(str(it.get("text") or ""))
            ]
            path.write_text(
                json.dumps(payload, ensure_ascii=False, indent=2),
                encoding="utf-8",
            )
        except OSError:
            pass

    def _decorate(self, items: list[dict[str, Any]]) -> list[dict[str, Any]]:
        out: list[dict[str, Any]] = []
        for it in items:
            item_id = str(it.get("id") or "")
            out.append(
                {
                    "id": item_id,
                    "text": it.get("text"),
                    "ts": it.get("ts") or "",
                    "pinned": item_id in self._pinned_ids,
                }
            )
        # Pinned first, then by list order
        out.sort(key=lambda x: (0 if x["pinned"] else 1))
        return out

    def poll_clipboard(self) -> dict:
        try:
            text = get_clipboard_text()
            changed = False
            if text and text != self._last_text:
                changed = True
                self._last_text = text
                ts = datetime.now(timezone.utc).astimezone().isoformat(timespec="seconds")
                item_id = _make_id(text, ts + str(uuid.uuid4())[:8])
                self._items = [it for it in self._items if it.get("text") != text]
                self._items.insert(
                    0,
                    {
                        "id": item_id,
                        "text": text,
                        "ts": ts,
                        "pinned": item_id in self._pinned_ids,
                    },
                )
                self._items = self._items[:_MAX_HISTORY]
                self._save_history()
            elif not text and self._last_text is None:
                self._last_text = ""
            return {"ok": True, "text": text, "changed": changed}
        except Exception as exc:
            return {"ok": False, "error": str(exc), "text": "", "changed": False}

    def get_history(self) -> dict:
        return {"ok": True, "items": self._decorate(self._items)}

    def clear_history(self) -> dict:
        self._items = [it for it in self._items if it.get("id") in self._pinned_ids]
        self._save_history()
        return {"ok": True}

    def pin_item(self, item_id: str, pinned: bool = True) -> dict:
        item_id = str(item_id or "").strip()
        if not item_id:
            return {"ok": False, "error": "Id vide"}
        if pinned:
            self._pinned_ids.add(item_id)
        else:
            self._pinned_ids.discard(item_id)
        self._save_pins()
        return {"ok": True, "id": item_id, "pinned": pinned}

    def get_app_settings(self) -> dict:
        return {"ok": True, "clearOnExit": self._clear_on_exit}

    def set_app_settings(self, clear_on_exit: bool | None = None) -> dict:
        if clear_on_exit is not None:
            self._clear_on_exit = bool(clear_on_exit)
        self._save_settings()
        return {"ok": True, "clearOnExit": self._clear_on_exit}

    def _on_closing(self) -> dict:
        if self._clear_on_exit:
            self._items = [it for it in self._items if it.get("id") in self._pinned_ids]
            self._save_history()
        return {"ok": True, "cleared": self._clear_on_exit}

    def copy_text(self, text: str) -> dict:
        text = "" if text is None else str(text)
        if not set_clipboard_text(text):
            return {"ok": False, "error": "Impossible d'écrire le presse-papiers"}
        self._last_text = text
        return {"ok": True}
