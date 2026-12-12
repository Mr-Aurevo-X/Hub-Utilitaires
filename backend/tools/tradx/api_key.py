# Copyright (C) 2026 Mr-Aurevo-X
# SPDX-License-Identifier: GPL-3.0-or-later

"""The user's own translation API key, kept on this PC and encrypted for their Windows account.

The key is stored in Trad-X\\api-key.bin in the Hub's data folder (see hub_data; elevated, that is
%ProgramData%\\Mr-Aurevo-X\\Hub-Utilitaires\\Data\\<user SID>, which other users cannot read) with
Windows DPAPI (CryptProtectData): only the same Windows user on the same PC can read it back. It is never returned to the page,
never logged, and the user can delete it.
"""

from __future__ import annotations

import ctypes
import json
import os
from ctypes import wintypes
from pathlib import Path

from . import settings as mod_settings

PROVIDERS = ("deepl-free", "deepl-pro", "google")
_ENTROPY = b"Trad-X translation API key"
_KEY_FILE = "api-key.bin"


class _Blob(ctypes.Structure):
    _fields_ = [("cbData", wintypes.DWORD), ("pbData", ctypes.POINTER(ctypes.c_char))]


def _blob(data: bytes) -> tuple[_Blob, ctypes.Array]:
    buf = ctypes.create_string_buffer(data, len(data))
    return _Blob(len(data), ctypes.cast(buf, ctypes.POINTER(ctypes.c_char))), buf


def _dpapi(data: bytes, protect: bool) -> bytes:
    crypt32 = ctypes.windll.crypt32
    src, _src_buf = _blob(data)
    ent, _ent_buf = _blob(_ENTROPY)
    out = _Blob()
    fn = crypt32.CryptProtectData if protect else crypt32.CryptUnprotectData
    # 0x1 = CRYPTPROTECT_UI_FORBIDDEN: never show a prompt.
    ok = fn(ctypes.byref(src), None, ctypes.byref(ent), None, None, 0x1, ctypes.byref(out))
    if not ok:
        raise OSError("DPAPI failed")
    try:
        return ctypes.string_at(out.pbData, out.cbData)
    finally:
        ctypes.windll.kernel32.LocalFree(out.pbData)


def key_path() -> Path:
    return mod_settings.settings_dir() / _KEY_FILE


def valid_key(key: str) -> bool:
    """API keys are short printable ASCII tokens without spaces."""
    return 8 <= len(key) <= 256 and all(33 <= ord(c) <= 126 for c in key)


def save_key(provider: str, key: str) -> None:
    provider = (provider or "").strip()
    key = (key or "").strip()
    if provider not in PROVIDERS:
        raise ValueError("provider")
    if not valid_key(key):
        raise ValueError("key")
    data = _dpapi(json.dumps({"provider": provider, "key": key}).encode("utf-8"), protect=True)
    path = key_path()
    tmp = path.with_suffix(".tmp")
    tmp.write_bytes(data)
    os.replace(tmp, path)


def load_key() -> tuple[str, str] | None:
    path = key_path()
    if not path.is_file():
        return None
    try:
        raw = json.loads(_dpapi(path.read_bytes(), protect=False).decode("utf-8"))
    except (OSError, ValueError, UnicodeDecodeError):
        return None
    provider = str(raw.get("provider") or "") if isinstance(raw, dict) else ""
    key = str(raw.get("key") or "") if isinstance(raw, dict) else ""
    if provider not in PROVIDERS or not valid_key(key):
        return None
    return provider, key


def clear_key() -> None:
    try:
        key_path().unlink()
    except FileNotFoundError:
        pass


def status() -> dict:
    """What the page may know: whether a key is set and for which service, never the key."""
    found = load_key()
    return {"configured": found is not None, "provider": found[0] if found else None}
