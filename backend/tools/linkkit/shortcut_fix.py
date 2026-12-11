# Copyright (c) 2026 Mr-Aurevo-X. All rights reserved.
# SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0
# Author: Mr-Aurevo-X | https://github.com/Mr-Aurevo-X

"""ShortcutFix logic — scan broken .lnk and recycle delete."""
from __future__ import annotations

import json
import subprocess
from pathlib import Path
from typing import Any

from tools._pwsh import ps_escape


def _ps_json(script: str, timeout: int = 60) -> Any:
    cmd = [
        "powershell",
        "-NoProfile",
        "-ExecutionPolicy",
        "Bypass",
        "-Command",
        script,
    ]
    proc = subprocess.run(
        cmd,
        capture_output=True,
        text=True,
        encoding="utf-8",
        errors="replace",
        timeout=timeout,
        creationflags=subprocess.CREATE_NO_WINDOW if hasattr(subprocess, "CREATE_NO_WINDOW") else 0,
    )
    out = (proc.stdout or "").strip()
    err = (proc.stderr or "").strip()
    if proc.returncode != 0 and not out:
        raise RuntimeError(err or f"PowerShell exit {proc.returncode}")
    if not out:
        return None
    try:
        return json.loads(out)
    except json.JSONDecodeError:
        return {"raw": out, "stderr": err, "returncode": proc.returncode}


def _normalize_row(row: Any) -> dict:
    """Normalize PowerShell PascalCase keys to lowercase for JS consumers."""
    if not isinstance(row, dict):
        return {}
    raw_path = row.get("Path") or row.get("path") or ""
    name = raw_path.replace("\\", "/").rstrip("/").split("/")[-1] if raw_path else ""
    return {
        "path": raw_path,
        "name": name,
        "target": row.get("Target") or row.get("target") or "",
        "root": row.get("Root") or row.get("root") or "",
    }


def scan_broken() -> dict:
    try:
        script = r"""
$ErrorActionPreference = 'SilentlyContinue'
$shell = New-Object -ComObject WScript.Shell
$roots = @(
  [Environment]::GetFolderPath('Desktop'),
  [Environment]::GetFolderPath('Startup'),
  [Environment]::GetFolderPath('StartMenu'),
  (Join-Path $env:APPDATA 'Microsoft\Windows\Start Menu'),
  (Join-Path $env:ProgramData 'Microsoft\Windows\Start Menu')
) | Select-Object -Unique
$rows = @()
foreach ($root in $roots) {
  if (-not (Test-Path $root)) { continue }
  Get-ChildItem -Path $root -Filter *.lnk -Recurse -ErrorAction SilentlyContinue | ForEach-Object {
    try {
      $sc = $shell.CreateShortcut($_.FullName)
      $target = $sc.TargetPath
      $broken = $false
      if ([string]::IsNullOrWhiteSpace($target)) { $broken = $true }
      elseif ($target -match '^[A-Za-z]:\\' -or $target.StartsWith('\\')) {
        if (-not (Test-Path -LiteralPath $target)) { $broken = $true }
      }
      if ($broken) {
        $rows += [pscustomobject]@{ Path = $_.FullName; Target = $target; Root = $root }
      }
    } catch {}
  }
}
$rows | ConvertTo-Json -Compress -Depth 3
"""
        data = _ps_json(script, timeout=180)
        if data is None:
            rows: list = []
        elif isinstance(data, dict):
            rows = [_normalize_row(data)]
        else:
            rows = [_normalize_row(r) for r in data]
        return {"ok": True, "shortcuts": rows, "count": len(rows)}
    except Exception as exc:
        return {"ok": False, "error": str(exc)}


def delete_shortcut(path: str) -> dict:
    try:
        p = Path((path or "").strip())
        if not p.is_file() or p.suffix.lower() != ".lnk":
            return {"ok": False, "error": "Fichier .lnk invalide"}
        safe = ps_escape(p)
        script = (
            f"$shell = New-Object -ComObject Shell.Application; "
            f"$folder = $shell.NameSpace(10); "
            f"$folder.MoveHere((Resolve-Path -LiteralPath '{safe}').Path); 'OK'"
        )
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
        if out != "OK" and p.exists():
            return {"ok": False, "error": out or (proc.stderr or "").strip() or "Recycle failed"}
        return {"ok": True, "path": str(p)}
    except Exception as exc:
        return {"ok": False, "error": str(exc)}
