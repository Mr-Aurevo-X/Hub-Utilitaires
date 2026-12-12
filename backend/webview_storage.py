# Copyright (C) 2026 Mr-Aurevo-X
# SPDX-License-Identifier: GPL-3.0-or-later

"""Where WebView2 keeps its data for the Hub. Never in %TEMP%, never in the program folder.

- Elevated (the normal case: the Hub always runs as administrator):
  ``%ProgramData%\\Mr-Aurevo-X\\Hub-Utilitaires\\WebView2\\<user SID>``, built by
  ``admin_folders.elevated_profile_dir``. WebView2 de-elevates its own processes even when the
  Hub is admin, and ``--do-not-de-elevate`` does not stop it, so a folder only administrators
  can write (``{app}\\WebView2``) fails with "Microsoft Edge can't read and write to its data
  directory". Only the last folder is writable by the user; the elevated Hub never writes,
  empties or deletes anything inside it: pywebview's delete-on-close is switched off.
- Not elevated (only the HUB_CAPTURE test mode starts the Hub without admin rights):
  ``%LOCALAPPDATA%\\Mr-Aurevo-X\\Hub-Utilitaires\\WebView2``. What a crashed run left there
  is removed before WebView2 starts, no part of the path below %LOCALAPPDATA% may be a junction
  or a link, and pywebview deletes the folder when the window closes.

Private mode stays on in both cases: WebView2 keeps no cookies or site storage.

``storage_path`` is not used: in pywebview 5.4 it makes edgechromium create the WebView2
environment without the creation properties, so private mode and
``--allow-file-access-from-files`` are lost and the interface's modules no longer load from
``file://``. ``use_webview_data_dir`` replaces ``winforms.init_storage``, the one function
that picks the folder, and leaves the rest of pywebview's start unchanged.

The elevated Hub also removes the ``WEBVIEW2_*`` variables from its environment: any program
can set them in HKCU\\Environment, which the elevated Hub inherits.
"""
from __future__ import annotations

import os
import shutil
import stat
from pathlib import Path

import admin_folders

USER_PARTS = ("Mr-Aurevo-X", "Hub-Utilitaires", "WebView2")


def local_appdata() -> Path:
    return Path(os.environ.get("LOCALAPPDATA") or str(Path.home() / "AppData" / "Local"))


def _is_link(path: Path) -> bool:
    try:
        st = os.lstat(path)
    except FileNotFoundError:
        return False
    attrs = getattr(st, "st_file_attributes", 0)
    return stat.S_ISLNK(st.st_mode) or bool(attrs & stat.FILE_ATTRIBUTE_REPARSE_POINT)


def user_profile_dir() -> Path:
    """Not elevated: a fresh, empty folder under %LOCALAPPDATA%; OSError if redirected."""
    path = local_appdata()
    for part in USER_PARTS:
        path = path / part
        if _is_link(path):
            raise OSError(f"{path} is a junction or a link: refused")
    if path.exists():
        shutil.rmtree(path)  # Python 3.13: refuses a top-level link, never follows one inside
    path.mkdir(parents=True)
    return path


def prepare_webview_data_dir(elevated: bool) -> Path:
    """The WebView2 folder for this run; OSError (FolderError) when it cannot be used safely.

    Elevated, the folder is only checked or created, never emptied.
    """
    if elevated:
        return admin_folders.elevated_profile_dir()
    return user_profile_dir()


def use_webview_data_dir(path: Path) -> None:
    """Make pywebview's WinForms backend give ``path`` to WebView2 as its data folder."""
    import webview.platforms.winforms as winforms  # what webview.start() imports on Windows

    def init_storage() -> None:
        winforms.cache_dir = str(path)

    winforms.init_storage = init_storage


def keep_profile_on_close() -> None:
    """Elevated: pywebview must not delete the profile folder when the window closes.

    In private mode pywebview 5.4 runs ``shutil.rmtree`` on WebView2's data folder at close.
    From the elevated Hub that would be an admin delete in a folder the user can write.
    """
    import webview.platforms.edgechromium as edgechromium  # what webview.start() loads on Windows

    def clear_user_data(self) -> None:
        return None

    edgechromium.EdgeChrome.clear_user_data = clear_user_data


def drop_webview2_env() -> list[str]:
    """Remove the WEBVIEW2_* variables (browser folder, user data folder, arguments...).

    Returns the names removed, never their values.
    """
    names = [k for k in os.environ if k.upper().startswith("WEBVIEW2_")]
    for name in names:
        del os.environ[name]
    return names
