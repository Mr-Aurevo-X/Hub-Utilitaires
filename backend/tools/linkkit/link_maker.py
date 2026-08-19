# Copyright (c) 2026 Mr-Aurevo-X. All rights reserved.
# SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0
# Author: Mr-Aurevo-X | https://github.com/Mr-Aurevo-X

"""LinkMaker logic — create .lnk, junction, symlink."""
from __future__ import annotations

import subprocess
from pathlib import Path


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
        link.parent.mkdir(parents=True, exist_ok=True)
        safe_link = str(link).replace("'", "''")
        safe_tgt = tgt.replace("'", "''")
        safe_args = (arguments or "").replace("'", "''")
        safe_wd = (workdir or "").replace("'", "''")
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
        proc = subprocess.run(
            ["powershell", "-NoProfile", "-ExecutionPolicy", "Bypass", "-Command", script],
            capture_output=True,
            text=True,
            encoding="utf-8",
            errors="replace",
            timeout=30,
            creationflags=subprocess.CREATE_NO_WINDOW if hasattr(subprocess, "CREATE_NO_WINDOW") else 0,
        )
        out = (proc.stdout or "").strip()
        if out != "OK":
            return {"ok": False, "error": out or (proc.stderr or "").strip()}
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
        proc = subprocess.run(
            ["cmd", "/c", "mklink", "/J", str(link), str(tgt)],
            capture_output=True,
            text=True,
            encoding="utf-8",
            errors="replace",
            timeout=30,
            creationflags=subprocess.CREATE_NO_WINDOW if hasattr(subprocess, "CREATE_NO_WINDOW") else 0,
        )
        if proc.returncode != 0:
            return {"ok": False, "error": (proc.stderr or proc.stdout or "Échec").strip()}
        return {"ok": True, "path": str(link), "kind": "junction"}
    except Exception as exc:
        return {"ok": False, "error": str(exc)}


def create_symlink(link_path: str, target: str, is_dir: bool = False) -> dict:
    try:
        link = Path((link_path or "").strip())
        tgt = Path((target or "").strip())
        if not link_path or not str(tgt):
            return {"ok": False, "error": "Chemins requis"}
        if link.exists():
            return {"ok": False, "error": "Le chemin lien existe déjà"}
        flags = ["/D"] if is_dir else []
        proc = subprocess.run(
            ["cmd", "/c", "mklink", *flags, str(link), str(tgt)],
            capture_output=True,
            text=True,
            encoding="utf-8",
            errors="replace",
            timeout=30,
            creationflags=subprocess.CREATE_NO_WINDOW if hasattr(subprocess, "CREATE_NO_WINDOW") else 0,
        )
        if proc.returncode != 0:
            return {
                "ok": False,
                "error": (proc.stderr or proc.stdout or "Échec — admin souvent requis").strip(),
            }
        return {"ok": True, "path": str(link), "kind": "symlink"}
    except Exception as exc:
        return {"ok": False, "error": str(exc)}
