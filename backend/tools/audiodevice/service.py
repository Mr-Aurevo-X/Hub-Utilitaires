# Copyright (c) 2026 Mr-Aurevo-X. All rights reserved.
# SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0
# Author: Mr-Aurevo-X | https://github.com/Mr-Aurevo-X

"""AudioDevice — Win32_SoundDevice list + mmsys.cpl opener."""
from __future__ import annotations

import json
import os
import subprocess
from typing import Any

_CREATE_NO_WINDOW = getattr(subprocess, "CREATE_NO_WINDOW", 0)


def _ps_json(script: str, timeout: int = 60) -> Any:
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


def list_devices() -> dict:
    try:
        script = r"""
$ErrorActionPreference = 'SilentlyContinue'
$devs = @(Get-CimInstance Win32_SoundDevice | Select-Object Name, Status, Manufacturer, PNPDeviceID)
$devs | ConvertTo-Json -Compress -Depth 3
"""
        data = _ps_json(script, timeout=60)
        if data is None:
            rows = []
        elif isinstance(data, dict):
            rows = [data]
        else:
            rows = list(data)
        return {"ok": True, "devices": rows, "count": len(rows)}
    except Exception as exc:  # noqa: BLE001
        return {"ok": False, "error": str(exc)}


def open_mmsys() -> dict:
    try:
        subprocess.Popen(["mmsys.cpl"], creationflags=_CREATE_NO_WINDOW)
        return {"ok": True}
    except Exception as exc:  # noqa: BLE001
        try:
            os.startfile("mmsys.cpl")  # type: ignore[attr-defined]
            return {"ok": True}
        except Exception as exc2:  # noqa: BLE001
            return {"ok": False, "error": str(exc2) or str(exc)}
