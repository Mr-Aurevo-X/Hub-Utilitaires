# Copyright (c) 2026 Mr-Aurevo-X. All rights reserved.
# SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0
# Author: Mr-Aurevo-X | https://github.com/Mr-Aurevo-X

"""ColorPicker host API — adapted for Hub-Utilitaires in-process embed."""
from __future__ import annotations

import sys
from pathlib import Path
from typing import Any

_HOST_DIR = Path(__file__).resolve().parents[2]
if str(_HOST_DIR) not in sys.path:
    sys.path.insert(0, str(_HOST_DIR))

from tools._suite_api import SuiteApiMixin  # noqa: E402
from suite_launch import launch_suite_app  # noqa: E402


import json
import shutil
import subprocess
import time

_HELPER = Path(__file__).resolve().parent / "pick_helper.py"


def _resolve_helper_python() -> list[str]:
    if getattr(sys, "frozen", False):
        # The hub exe runs pick_helper itself (host.py --helper): no PATH lookup as admin.
        return [sys.executable, "--helper", "colorpicker-pick"]
    exe = Path(sys.executable)
    name = exe.name.lower()
    if name in ("python.exe", "pythonw.exe") and not getattr(sys, "frozen", False):
        if name == "python.exe":
            pyw = exe.with_name("pythonw.exe")
            if pyw.is_file():
                return [str(pyw)]
        return [str(exe)]
    for candidate in ("pythonw", "pythonw.exe", "python", "python.exe"):
        found = shutil.which(candidate)
        if found:
            return [found]
    py = shutil.which("py")
    if py:
        return [py, "-3"]
    return [sys.executable]


class ColorPickerHostApi(SuiteApiMixin):
    APP_NAME = "ColorPicker"

    def __init__(self) -> None:
        self._window: Any = None
        self._picking = False
        self._last: dict | None = None

    def get_last_color(self) -> dict:
        if not self._last:
            return {"ok": False, "error": "Aucune couleur"}
        if self._last.get("cancelled"):
            return {"ok": False, "cancelled": True, **self._last}
        return {"ok": True, **self._last}

    def _hide_window(self) -> None:
        if self._window is None:
            return
        try:
            self._window.hide()
        except Exception:
            pass

    def _show_window(self) -> None:
        if self._window is None:
            return
        try:
            self._window.show()
        except Exception:
            pass

    def _notify_ui(self, payload: dict | None, cancelled: bool = False) -> None:
        if self._window is None:
            return
        try:
            if cancelled or not payload or not payload.get("ok"):
                self._window.evaluate_js(
                    "window.__onScreenColorCancel && window.__onScreenColorCancel()"
                )
            else:
                self._window.evaluate_js(
                    f"window.__onScreenColor && window.__onScreenColor({json.dumps(payload)})"
                )
        except Exception:
            pass

    def start_screen_pick(self) -> dict:
        if self._picking:
            return {"ok": False, "error": "Pick déjà en cours"}
        helper = _HELPER
        if not helper.is_file():
            return {"ok": False, "error": f"pick_helper introuvable: {helper}"}

        self._picking = True
        creationflags = 0
        if sys.platform == "win32":
            creationflags = getattr(subprocess, "CREATE_NO_WINDOW", 0)
        try:
            self._hide_window()
            time.sleep(0.12)
            proc = subprocess.run(
                [*_resolve_helper_python(), *([] if getattr(sys, "frozen", False) else [str(helper)])],
                capture_output=True,
                text=True,
                encoding="utf-8",
                errors="replace",
                cwd=str(helper.parent),
                timeout=300,
                creationflags=creationflags,
            )
        except subprocess.TimeoutExpired:
            self._last = {"cancelled": True, "error": "Pick expiré"}
            self._notify_ui(None, cancelled=True)
            return {"ok": False, "cancelled": True, "error": "Pick expiré"}
        except OSError as exc:
            self._last = {"cancelled": True, "error": str(exc)}
            self._notify_ui(None, cancelled=True)
            return {"ok": False, "error": str(exc)}
        finally:
            self._picking = False
            self._show_window()

        raw = (proc.stdout or "").strip()
        if not raw:
            err = (proc.stderr or "").strip() or f"exit {proc.returncode}"
            self._last = {"cancelled": True, "error": err}
            self._notify_ui(None, cancelled=True)
            return {"ok": False, "error": f"Helper silencieux: {err}"}
        try:
            payload = json.loads(raw)
        except json.JSONDecodeError:
            self._last = {"cancelled": True, "error": "JSON helper invalide"}
            self._notify_ui(None, cancelled=True)
            return {"ok": False, "error": f"JSON helper invalide: {raw[:200]}"}
        if not isinstance(payload, dict):
            return {"ok": False, "error": "Réponse helper invalide"}

        self._last = payload
        if payload.get("ok") and payload.get("hex"):
            self._notify_ui(payload, cancelled=False)
            return payload
        self._notify_ui(None, cancelled=True)
        return payload

    def open_dedicated(self) -> dict:
        return launch_suite_app("ColorPicker")
