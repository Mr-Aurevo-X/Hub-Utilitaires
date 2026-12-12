# Copyright (C) 2026 Mr-Aurevo-X
# SPDX-License-Identifier: GPL-3.0-or-later

"""Where WebView2 keeps its data for the Hub. Never in %TEMP%.

- Elevated (the normal case: the Hub always runs as administrator): ``WebView2`` next to the
  exe. Installed, that is ``C:\\Program Files\\Hub-Utilitaires\\WebView2``, where only
  administrators can write. An admin process must not write and delete in a folder the user
  can change (a junction there would redirect it), so %LOCALAPPDATA% and %TEMP% are out.
- Not elevated (only the HUB_CAPTURE test mode starts the Hub without admin rights; Program
  Files is then read-only): ``%LOCALAPPDATA%\\Mr-Aurevo-X\\Hub-Utilitaires\\WebView2``.

Without this, pywebview 5.4 in private mode gives WebView2 a random folder in %TEMP%.
Private mode stays on: cookies are cleared and pywebview deletes the folder when the window
closes. What a crashed run left behind is removed before WebView2 starts, and no part of the
path below its base may be a junction or a link. The uninstaller deletes ``{app}\\WebView2``.

``storage_path`` is not used: in pywebview 5.4 it makes edgechromium create the WebView2
environment without the creation properties, so private mode and
``--allow-file-access-from-files`` are lost and the interface's modules no longer load from
``file://``. ``use_webview_data_dir`` replaces ``winforms.init_storage``, the one function
that picks the folder, and leaves the rest of pywebview's start unchanged.

WebView2 lowers the rights of its browser process even when the Hub is elevated, and a
de-elevated browser cannot write in ``{app}\\WebView2`` ("Microsoft Edge can't read and write
to its data directory"). ``keep_webview2_elevated`` adds the documented browser flag
``--do-not-de-elevate`` (Microsoft Learn, "WebView2 browser flags") to the arguments pywebview
puts in ``CoreWebView2CreationProperties``. It goes through code on purpose: an elevated
process ignores the ``WEBVIEW2_*`` environment variables (Microsoft Learn, WebView2 security),
which are also removed from the Hub's environment when it is elevated.
"""
from __future__ import annotations

import os
import shutil
import stat
import sys
from pathlib import Path

USER_PARTS = ("Mr-Aurevo-X", "Hub-Utilitaires", "WebView2")
APP_PARTS = ("WebView2",)


def local_appdata() -> Path:
    return Path(os.environ.get("LOCALAPPDATA") or str(Path.home() / "AppData" / "Local"))


def app_dir() -> Path:
    if getattr(sys, "frozen", False):
        return Path(sys.executable).resolve().parent
    return Path(__file__).resolve().parents[1]


def _base_and_parts(elevated: bool) -> tuple[Path, tuple[str, ...]]:
    return (app_dir(), APP_PARTS) if elevated else (local_appdata(), USER_PARTS)


def webview_data_dir(elevated: bool) -> Path:
    base, parts = _base_and_parts(elevated)
    return base.joinpath(*parts)


def _is_link(path: Path) -> bool:
    try:
        st = os.lstat(path)
    except FileNotFoundError:
        return False
    attrs = getattr(st, "st_file_attributes", 0)
    return stat.S_ISLNK(st.st_mode) or bool(attrs & stat.FILE_ATTRIBUTE_REPARSE_POINT)


def prepare_webview_data_dir(elevated: bool) -> Path:
    """Return a fresh, empty WebView2 folder, or raise OSError if the path is redirected."""
    path, parts = _base_and_parts(elevated)
    for part in parts:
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


NO_DE_ELEVATE = "--do-not-de-elevate"


def with_no_de_elevate(args: str | None) -> str:
    """Return ``args`` with ``--do-not-de-elevate`` exactly once, at the end."""
    kept = [a for a in (args or "").split() if a != NO_DE_ELEVATE]
    return " ".join([*kept, NO_DE_ELEVATE])


def drop_webview2_env() -> list[str]:
    """Remove the WEBVIEW2_* variables (browser folder, user data folder, arguments...)."""
    names = [k for k in os.environ if k.upper().startswith("WEBVIEW2_")]
    for name in names:
        del os.environ[name]
    return names


_props_class = None


def keep_webview2_elevated() -> None:
    """Make every WebView2 that pywebview creates start with ``--do-not-de-elevate``."""
    global _props_class
    import webview.platforms.edgechromium as edgechromium  # what webview.start() loads on Windows

    if _props_class is None:
        base = edgechromium.CoreWebView2CreationProperties

        class HubCreationProperties(base):  # type: ignore[misc, valid-type]
            __namespace__ = "HubUtilitaires"

            @property
            def AdditionalBrowserArguments(self) -> str:  # noqa: N802 (.NET name)
                return base.AdditionalBrowserArguments.__get__(self)

            @AdditionalBrowserArguments.setter
            def AdditionalBrowserArguments(self, value: str) -> None:  # noqa: N802
                base.AdditionalBrowserArguments.__set__(self, with_no_de_elevate(value))

        _props_class = HubCreationProperties
    edgechromium.CoreWebView2CreationProperties = _props_class
