# Copyright (C) 2026 Mr-Aurevo-X
# SPDX-License-Identifier: GPL-3.0-or-later

"""LinkMaker logic — create .lnk, junction, symlink."""
from __future__ import annotations

import os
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


def create_symlink(link_path: str, target: str, is_dir: bool = False) -> dict:
    try:
        link = Path((link_path or "").strip())
        tgt = Path((target or "").strip())
        if not link_path or not str(tgt):
            return {"ok": False, "error": "Chemins requis"}
        if link.exists():
            return {"ok": False, "error": "Le chemin lien existe déjà"}
        os.symlink(str(tgt), str(link), target_is_directory=bool(is_dir))
        return {"ok": True, "path": str(link), "kind": "symlink"}
    except Exception as exc:
        return {"ok": False, "error": str(exc) or "Échec — admin souvent requis"}
