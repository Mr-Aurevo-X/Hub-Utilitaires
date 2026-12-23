# Copyright (C) 2026 Mr-Aurevo-X
# SPDX-License-Identifier: GPL-3.0-or-later

"""Where the Hub keeps its own files, chosen by the real elevation of the process.

- Not elevated (only the HUB_CAPTURE test mode): ``%LOCALAPPDATA%\\Mr-Aurevo-X`` and
  ``%LOCALAPPDATA%\\Trad-X``, as before.
- Elevated (the normal case): ``admin_folders.elevated_data_dir()``, that is
  ``%ProgramData%\\Mr-Aurevo-X\\Hub-Utilitaires\\Data\\<user SID>``. Only SYSTEM and administrators
  can change it, the user can read it, other users get nothing. The Mr-Aurevo-X files go at its
  top, Trad-X's in ``Trad-X\\``, temporary captures in ``Temp\\``.

Elevated, the Hub writes, creates and deletes nothing under %LOCALAPPDATA% or %TEMP%: a junction
there would turn that into an admin write elsewhere. It still reads the shared
``user-settings.json`` (accent and language, also used by the other Mr-Aurevo-X apps), without
following any link; what is changed as administrator goes to its own ``user-settings.json`` in
the protected folder, which wins.

An older version, elevated too, kept these files under %LOCALAPPDATA%. They are copied once into
the protected folder (``copy_old_files``): each file is read without following a link or junction,
refused if it has other hard links or is too big, and the originals are left as they are.
"""

from __future__ import annotations

import json
import os
import secrets
from pathlib import Path
from typing import Any

import admin_folders
import test_build

SUITE = "Mr-Aurevo-X"
TRADX = "Trad-X"
SHARED_SETTINGS = (SUITE, "user-settings.json")
SETTINGS_MAX_BYTES = 256 * 1024
COPY_MAX_BYTES = 16 * 1024 * 1024
COPIED_MARKER = "copied-from-localappdata"

# Files an older version wrote under %LOCALAPPDATA%, copied once when elevated.
OLD_FILES: tuple[tuple[str, ...], ...] = (
    (SUITE, "clipboard-history.json"),
    (SUITE, "clipboard-settings.json"),
    (SUITE, "clipboard-pins.json"),
    (SUITE, "SnipExpand", "snippets.json"),
    (SUITE, "SnipExpand", "settings.json"),
    (SUITE, "FocusBlock", "config.json"),
    (SUITE, "FocusBlock", "hosts.bak"),
    (SUITE, "InboxSort", "config.json"),
    (SUITE, "InboxSort", "journal.json"),
    (SUITE, "WallpaperPick", "history.json"),
    (TRADX, "settings.json"),
    (TRADX, "api-key.bin"),
)

_elevated_root: Path | None = None


def local_appdata() -> Path:
    return Path(os.environ.get("LOCALAPPDATA") or str(Path.home() / "AppData" / "Local"))


def elevated() -> bool:
    return admin_folders.is_elevated()


def _protected_root() -> Path:
    """The elevated data folder, checked once (see admin_folders), then kept."""
    global _elevated_root
    if _elevated_root is None:
        _elevated_root = admin_folders.elevated_data_dir()
    return _elevated_root


def data_root() -> Path:
    """Folder of the Hub's Mr-Aurevo-X files (clipboard, SnipExpand, FocusBlock...)."""
    return _protected_root() if elevated() else local_appdata() / SUITE


def tradx_dir() -> Path:
    return _protected_root() / TRADX if elevated() else local_appdata() / TRADX


def temp_dir() -> str | None:
    """Folder for temporary captures: None (the usual %TEMP%) unless elevated."""
    if not elevated():
        return None
    path = _protected_root() / "Temp"
    path.mkdir(exist_ok=True)
    return str(path)


def _target(parts: tuple[str, ...]) -> Path:
    """Where a file of OLD_FILES lives now."""
    if parts[0] == TRADX:
        return tradx_dir().joinpath(*parts[1:])
    return data_root().joinpath(*parts[1:])


def settings_path() -> Path:
    """The user-settings.json the Hub writes: the shared one, or its own when elevated."""
    return data_root() / "user-settings.json"


def shared_settings_path() -> Path:
    return local_appdata().joinpath(*SHARED_SETTINGS)


def _json_dict(raw: bytes | str | None) -> dict[str, Any]:
    if not raw:
        return {}
    try:
        data = json.loads(raw.decode("utf-8-sig") if isinstance(raw, bytes) else raw)
    except (ValueError, UnicodeDecodeError):
        return {}
    return data if isinstance(data, dict) else {}


def _read_plain(path: Path) -> dict[str, Any]:
    try:
        return _json_dict(path.read_text(encoding="utf-8-sig"))
    except OSError:
        return {}


def read_user_settings() -> dict[str, Any]:
    """Shared settings, then (elevated) the Hub's own ones on top."""
    if not elevated():
        return _read_plain(shared_settings_path())
    try:
        shared = _json_dict(admin_folders.read_file_no_link(local_appdata(), SHARED_SETTINGS, SETTINGS_MAX_BYTES))
    except admin_folders.FolderError:
        shared = {}
    shared.update(_read_plain(settings_path()))
    return shared


def write_user_settings_merge(patch: dict[str, Any]) -> dict[str, Any]:
    """Merge keys into the user-settings.json the Hub writes; return the settings now in force."""
    path = settings_path()
    current = _read_plain(path)
    current.update(patch or {})
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(current, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    return read_user_settings()


def _write_new(path: Path, data: bytes) -> None:
    """Write a file in the protected folder: new temp file (exclusive), then replace."""
    tmp = path.with_name(f"{path.name}.{os.getpid()}.{secrets.token_hex(8)}.tmp")
    with open(tmp, "xb") as fh:
        fh.write(data)
    os.replace(tmp, path)


def copy_old_files() -> dict[str, list[str]]:
    """Elevated: copy once the files an older version left under %LOCALAPPDATA%.

    Never overwrites a file already in the protected folder, never changes the originals.
    The "(Test)" variant starts with empty settings: nothing is copied.
    Returns the names copied and refused (a link, a hard link, too big), never their content.
    """
    done: dict[str, list[str]] = {"copied": [], "refused": []}
    if not elevated() or test_build.is_test_build():
        return done
    marker = data_root() / COPIED_MARKER
    if marker.exists():
        return done
    for parts in OLD_FILES:
        name = "\\".join(parts)
        target = _target(parts)
        if target.exists():
            continue
        try:
            data = admin_folders.read_file_no_link(local_appdata(), parts, COPY_MAX_BYTES)
        except admin_folders.FolderError:
            done["refused"].append(name)
            continue
        if data is None:
            continue
        target.parent.mkdir(parents=True, exist_ok=True)
        _write_new(target, data)
        done["copied"].append(name)
    _write_new(marker, b"")
    return done
