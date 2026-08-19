# Copyright (c) 2026 Mr-Aurevo-X. All rights reserved.
# SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0
# Author: Mr-Aurevo-X | https://github.com/Mr-Aurevo-X

"""MonitorInfo — Screen.AllScreens + DPI peek."""
from __future__ import annotations

import ctypes
import json
import subprocess
from typing import Any

_CREATE_NO_WINDOW = getattr(subprocess, "CREATE_NO_WINDOW", 0)


def _is_admin() -> bool:
    try:
        return bool(ctypes.windll.shell32.IsUserAnAdmin())
    except Exception:
        return False


def _ps_json(script: str, timeout: int = 45) -> Any:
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


def list_monitors() -> dict:
    try:
        script = r"""
$ErrorActionPreference = 'SilentlyContinue'
Add-Type -AssemblyName System.Windows.Forms
$monitors = @()
$idx = 0
foreach ($s in [System.Windows.Forms.Screen]::AllScreens) {
  $idx++
  $b = $s.Bounds
  $w = $s.WorkingArea
  $monitors += [pscustomobject]@{
    index = $idx
    deviceName = [string]$s.DeviceName
    primary = [bool]$s.Primary
    width = [int]$b.Width
    height = [int]$b.Height
    bitsPerPixel = [int]$s.BitsPerPixel
    boundsX = [int]$b.X
    boundsY = [int]$b.Y
    workingWidth = [int]$w.Width
    workingHeight = [int]$w.Height
    scalePercent = $null
    dpiX = $null
    source = 'Screen.AllScreens'
  }
}
try {
  Add-Type @"
using System;
using System.Runtime.InteropServices;
public class MonitorDpi {
  [DllImport("Shcore.dll")]
  public static extern int GetDpiForMonitor(IntPtr hmonitor, int dpiType, out uint dpiX, out uint dpiY);
  [DllImport("user32.dll")]
  public static extern IntPtr MonitorFromPoint(POINT pt, uint flags);
  [StructLayout(LayoutKind.Sequential)]
  public struct POINT { public int X; public int Y; }
}
"@
  for ($i = 0; $i -lt $monitors.Count; $i++) {
    $m = $monitors[$i]
    $pt = New-Object MonitorDpi+POINT
    $pt.X = $m.boundsX + 1
    $pt.Y = $m.boundsY + 1
    $hMon = [MonitorDpi]::MonitorFromPoint($pt, 2)
    if ($hMon -ne [IntPtr]::Zero) {
      $dx = [uint32]0; $dy = [uint32]0
      $hr = [MonitorDpi]::GetDpiForMonitor($hMon, 0, [ref]$dx, [ref]$dy)
      if ($hr -eq 0 -and $dx -gt 0) {
        $monitors[$i] | Add-Member -NotePropertyName dpiX -NotePropertyValue ([int]$dx) -Force
        $monitors[$i] | Add-Member -NotePropertyName scalePercent -NotePropertyValue ([math]::Round(100 * $dx / 96)) -Force
      }
    }
  }
} catch {}
@($monitors) | ConvertTo-Json -Compress -Depth 4
"""
        data = _ps_json(script)
        if data is None:
            rows = []
        elif isinstance(data, dict):
            rows = [data]
        else:
            rows = list(data)
        return {"ok": True, "monitors": rows, "count": len(rows), "admin": _is_admin()}
    except Exception as exc:  # noqa: BLE001
        return {"ok": False, "error": str(exc), "monitors": []}
