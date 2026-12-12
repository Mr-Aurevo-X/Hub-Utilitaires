# Copyright (C) 2026 Mr-Aurevo-X
# SPDX-License-Identifier: GPL-3.0-or-later

"""Where WebView2 keeps its data for the Hub: per user, under %LOCALAPPDATA%.

Without ``storage_path``, pywebview 5.4 in private mode gives WebView2 a random folder in
%TEMP%. The Hub passes a fixed folder instead, never next to the exe (Program Files is
read-only for the user) and never in %TEMP%:

    %LOCALAPPDATA%\\Mr-Aurevo-X\\Hub-Utilitaires\\WebView2

Private mode stays on: cookies are cleared and pywebview deletes this folder when the
window closes.

``storage_path`` is not used: in pywebview 5.4 it makes edgechromium create the WebView2
environment without the creation properties, so private mode and
``--allow-file-access-from-files`` are lost and the interface's modules no longer load from
``file://``. ``use_webview_data_dir`` replaces ``winforms.init_storage``, the one function
that picks the folder, and leaves the rest of pywebview's start unchanged.

The Hub runs as administrator and the folder is writable by the user, so no part of the path below %LOCALAPPDATA% may be a junction or a link, and what an earlier
run left behind (after a crash) is removed before WebView2 starts.
"""
from __future__ import annotations

import os
import shutil
import stat
from pathlib import Path

PARTS = ("Mr-Aurevo-X", "Hub-Utilitaires", "WebView2")


def local_appdata() -> Path:
    return Path(os.environ.get("LOCALAPPDATA") or str(Path.home() / "AppData" / "Local"))


def webview_data_dir() -> Path:
    return local_appdata().joinpath(*PARTS)


def _is_link(path: Path) -> bool:
    try:
        st = os.lstat(path)
    except FileNotFoundError:
        return False
    attrs = getattr(st, "st_file_attributes", 0)
    return stat.S_ISLNK(st.st_mode) or bool(attrs & stat.FILE_ATTRIBUTE_REPARSE_POINT)


def prepare_webview_data_dir() -> Path:
    """Return a fresh, empty WebView2 folder, or raise OSError if the path is redirected."""
    path = local_appdata()
    for part in PARTS:
        path = path / part
        if _is_link(path):
            raise OSError(f"{path} is a junction or a link: refused")
    if path.exists():
        shutil.rmtree(path)  # Python 3.13: refuses a top-level link, never follows one inside
    path.mkdir(parents=True)
    return path


def use_webview_data_dir(path: Path) -> None:
    """Make pywebview's WinForms backend give ``path`` to WebView2 as its data folder."""
    import webview.platforms.winforms as winforms  # what webview.start() imports on Windows

    def init_storage() -> None:
        winforms.cache_dir = str(path)

    winforms.init_storage = init_storage
