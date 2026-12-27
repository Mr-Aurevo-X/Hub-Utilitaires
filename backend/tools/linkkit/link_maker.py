# Copyright (C) 2026 Mr-Aurevo-X
# SPDX-License-Identifier: GPL-3.0-or-later

"""LinkMaker logic — create .lnk, junction, symlink."""
from __future__ import annotations

import ctypes
import msvcrt
import os
import uuid
from collections.abc import Iterator
from contextlib import contextmanager
from pathlib import Path

import unelevated
from tools._pwsh import ps_escape
from security import powershell_exe


def path_exists(path: str) -> dict:
    try:
        p = Path((path or "").strip())
        return {"ok": True, "exists": p.exists(), "path": str(p)}
    except Exception as exc:
        return {"ok": False, "error": str(exc), "exists": False}


def create_lnk(link_path: str, target: str, arguments: str = "", workdir: str = "") -> dict:
    try:
        link = Path((link_path or "").strip())
        tgt = (target or "").strip()
        if not link_path or not tgt:
            return {"ok": False, "error": "Chemin lien et cible requis"}
        if link.suffix.lower() != ".lnk":
            link = link.with_suffix(".lnk")
        with unelevated.as_user():
            link.parent.mkdir(parents=True, exist_ok=True)
        safe_link = ps_escape(link)
        safe_tgt = ps_escape(tgt)
        safe_args = ps_escape(arguments or "")
        safe_wd = ps_escape(workdir or "")
        script = f"""
$ErrorActionPreference = 'Stop'
$s = New-Object -ComObject WScript.Shell
$sc = $s.CreateShortcut('{safe_link}')
$sc.TargetPath = '{safe_tgt}'
$sc.Arguments = '{safe_args}'
if ('{safe_wd}') {{ $sc.WorkingDirectory = '{safe_wd}' }}
$sc.Save()
'OK'
"""
        _code, raw, raw_err = unelevated.run(
            [powershell_exe(), "-NoProfile", "-ExecutionPolicy", "Bypass", "-Command", script], timeout=30,
        )
        out = raw.decode("utf-8", "replace").strip()
        err = raw_err.decode("utf-8", "replace").strip()
        if out != "OK":
            return {"ok": False, "error": out or err}
        return {"ok": True, "path": str(link), "kind": "lnk"}
    except Exception as exc:
        return {"ok": False, "error": str(exc)}


def create_junction(link_path: str, target: str) -> dict:
    try:
        link = Path((link_path or "").strip())
        tgt = Path((target or "").strip())
        if not link_path or not tgt.is_dir():
            return {"ok": False, "error": "Cible dossier requise"}
        if link.exists():
            return {"ok": False, "error": "Le chemin lien existe déjà"}
        # No cmd.exe: the paths never go through a command-line parser.
        import _winapi  # Windows only

        with unelevated.as_user():
            _winapi.CreateJunction(str(tgt), str(link))
        return {"ok": True, "path": str(link), "kind": "junction"}
    except Exception as exc:
        return {"ok": False, "error": str(exc) or "Échec"}


@contextmanager
def _users_folder(folder: Path) -> Iterator[Path]:
    """The real path of a folder where the user, without admin rights, can create files.

    The file created there stays open: until the end nobody can move this folder, or one above
    it, nor turn it into a link to another place.
    """
    probe = folder / f".linkkit-{uuid.uuid4().hex}.tmp"
    with unelevated.as_user():
        fh = open(probe, "xb")  # noqa: SIM115 - closed below
    try:
        get_path = ctypes.WinDLL("kernel32", use_last_error=True).GetFinalPathNameByHandleW
        get_path.argtypes = [ctypes.c_void_p, ctypes.c_wchar_p, ctypes.c_uint32, ctypes.c_uint32]
        buf = ctypes.create_unicode_buffer(32768)
        if not get_path(msvcrt.get_osfhandle(fh.fileno()), buf, len(buf), 0):
            raise ctypes.WinError(ctypes.get_last_error())
        yield Path(buf.value).parent
    finally:
        fh.close()
        with unelevated.as_user():
            probe.unlink(missing_ok=True)


def create_symlink(link_path: str, target: str, is_dir: bool = False) -> dict:
    try:
        link = Path((link_path or "").strip())
        tgt = Path((target or "").strip())
        if not link_path or not str(tgt):
            return {"ok": False, "error": "Chemins requis"}
        if link.exists():
            return {"ok": False, "error": "Le chemin lien existe déjà"}
        # Windows keeps symbolic links for administrators (except in developer mode), so the
        # rights stay for this one call, but only in a folder the user can write to anyway.
        with _users_folder(link.parent) as folder:
            os.symlink(str(tgt), str(folder / link.name), target_is_directory=bool(is_dir))
        return {"ok": True, "path": str(link), "kind": "symlink"}
    except Exception as exc:
        return {"ok": False, "error": str(exc) or "Échec — admin souvent requis"}
