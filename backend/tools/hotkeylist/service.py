# Copyright (c) 2026 Mr-Aurevo-X. All rights reserved.
# SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0
# Author: Mr-Aurevo-X | https://github.com/Mr-Aurevo-X

"""HotkeyList — static Windows shortcuts + light registry peek."""
from __future__ import annotations

import ctypes
import json
import subprocess
from typing import Any

_CREATE_NO_WINDOW = getattr(subprocess, "CREATE_NO_WINDOW", 0)

STATIC_HOTKEYS = [
    {"combo": "Win", "action": "Open Start menu", "actionFr": "Ouvrir le menu Démarrer", "source": "static", "detected": True},
    {"combo": "Win+A", "action": "Quick Settings / Action Center", "actionFr": "Paramètres rapides / Centre de notifications", "source": "static", "detected": True},
    {"combo": "Win+D", "action": "Show/hide desktop", "actionFr": "Afficher/masquer le bureau", "source": "static", "detected": True},
    {"combo": "Win+E", "action": "Open File Explorer", "actionFr": "Ouvrir l'Explorateur de fichiers", "source": "static", "detected": True},
    {"combo": "Win+I", "action": "Open Settings", "actionFr": "Ouvrir Paramètres", "source": "static", "detected": True},
    {"combo": "Win+L", "action": "Lock workstation", "actionFr": "Verrouiller la session", "source": "static", "detected": True},
    {"combo": "Win+M", "action": "Minimize all windows", "actionFr": "Réduire toutes les fenêtres", "source": "static", "detected": True},
    {"combo": "Win+R", "action": "Run dialog", "actionFr": "Boîte Exécuter", "source": "static", "detected": True},
    {"combo": "Win+Shift+S", "action": "Snipping Tool / capture", "actionFr": "Outil Capture d'écran", "source": "static", "detected": True},
    {"combo": "Win+Tab", "action": "Task View", "actionFr": "Vue des tâches", "source": "static", "detected": True},
    {"combo": "Win+V", "action": "Clipboard history", "actionFr": "Historique du presse-papiers", "source": "static", "detected": True},
    {"combo": "Win+.", "action": "Emoji panel", "actionFr": "Panneau emoji", "source": "static", "detected": True},
    {"combo": "Win+Ctrl+D", "action": "New virtual desktop", "actionFr": "Nouveau bureau virtuel", "source": "static", "detected": True},
    {"combo": "Win+Ctrl+F4", "action": "Close virtual desktop", "actionFr": "Fermer le bureau virtuel", "source": "static", "detected": True},
    {"combo": "Win+Ctrl+Left/Right", "action": "Switch virtual desktop", "actionFr": "Changer de bureau virtuel", "source": "static", "detected": True},
    {"combo": "Win+Print Screen", "action": "Screenshot to Pictures", "actionFr": "Capture vers Images", "source": "static", "detected": True},
    {"combo": "Alt+Tab", "action": "Switch apps", "actionFr": "Basculer entre applications", "source": "static", "detected": True},
    {"combo": "Ctrl+Shift+Esc", "action": "Task Manager", "actionFr": "Gestionnaire des tâches", "source": "static", "detected": True},
    {"combo": "Ctrl+Alt+Del", "action": "Security screen", "actionFr": "Écran de sécurité Windows", "source": "static", "detected": True},
]


def _is_admin() -> bool:
    try:
        return bool(ctypes.windll.shell32.IsUserAnAdmin())
    except Exception:
        return False


def _ps_json(script: str, timeout: int = 30) -> Any:
    proc = subprocess.run(
        ["powershell", "-NoProfile", "-ExecutionPolicy", "Bypass", "-Command", script],
        capture_output=True,
        text=True,
        encoding="utf-8",
        errors="replace",
        timeout=timeout,
        creationflags=_CREATE_NO_WINDOW,
    )
    out = (proc.stdout or "").strip()
    if not out:
        return None
    try:
        return json.loads(out)
    except json.JSONDecodeError:
        return {"raw": out, "returncode": proc.returncode}


def list_hotkeys() -> dict:
    try:
        script = r"""
$ErrorActionPreference = 'SilentlyContinue'
$detected = @()
$adv = Get-ItemProperty 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Explorer\Advanced' -ErrorAction SilentlyContinue
if ($adv) {
  if ($null -ne $adv.DisabledHotkeys) {
    $detected += [pscustomobject]@{ combo = 'Explorer:DisabledHotkeys'; value = [string]$adv.DisabledHotkeys; source = 'registry'; note = 'HKCU Explorer Advanced' }
  }
  if ($null -ne $adv.Hidden) {
    $detected += [pscustomobject]@{ combo = 'Explorer:Show hidden files'; value = if ($adv.Hidden -eq 1) { 'enabled' } else { 'disabled' }; source = 'registry'; note = 'HKCU Explorer Advanced Hidden' }
  }
}
$lm = Get-ItemProperty 'HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\Explorer\Advanced' -ErrorAction SilentlyContinue
if ($lm -and $null -ne $lm.DisabledHotkeys) {
  $detected += [pscustomobject]@{ combo = 'Explorer:DisabledHotkeys (HKLM)'; value = [string]$lm.DisabledHotkeys; source = 'registry'; note = 'Machine policy' }
}
$sticky = Get-ItemProperty 'HKCU:\Control Panel\Accessibility\StickyKeys' -ErrorAction SilentlyContinue
if ($sticky -and $null -ne $sticky.Flags) {
  $detected += [pscustomobject]@{ combo = 'StickyKeys'; value = ('0x{0:X}' -f [int]$sticky.Flags); source = 'registry'; note = 'Accessibility StickyKeys flags' }
}
[pscustomobject]@{
  detected = @($detected)
  limitation = 'Windows does not expose most global hotkey bindings in registry. Third-party hooks are invisible.'
} | ConvertTo-Json -Compress -Depth 5
"""
        data = _ps_json(script) or {}
        detected = list(data.get("detected") or [])
        rows = list(STATIC_HOTKEYS)
        for d in detected:
            rows.append(
                {
                    "combo": str(d.get("combo") or ""),
                    "action": str(d.get("note") or d.get("value") or ""),
                    "actionFr": str(d.get("note") or d.get("value") or ""),
                    "source": "registry",
                    "detected": True,
                    "value": str(d.get("value") or ""),
                }
            )
        return {
            "ok": True,
            "hotkeys": rows,
            "count": len(rows),
            "limitation": str(data.get("limitation") or ""),
            "admin": _is_admin(),
        }
    except Exception as exc:  # noqa: BLE001
        return {"ok": False, "error": str(exc), "hotkeys": STATIC_HOTKEYS}
