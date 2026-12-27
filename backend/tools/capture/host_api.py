# Copyright (C) 2026 Mr-Aurevo-X
# SPDX-License-Identifier: GPL-3.0-or-later

"""Capture host API — adapted for Hub-Utilitaires in-process embed."""
from __future__ import annotations

import base64
import contextlib
import io
import json
import shutil
import subprocess
import sys
import time
from pathlib import Path
from typing import Any

import webview

_HOST_DIR = Path(__file__).resolve().parents[2]  # backend/
if str(_HOST_DIR) not in sys.path:
    sys.path.insert(0, str(_HOST_DIR))

_CAPTURE_DIR = Path(__file__).resolve().parent  # backend/tools/capture/
if str(_CAPTURE_DIR) not in sys.path:
    sys.path.insert(0, str(_CAPTURE_DIR))

from tools._suite_api import SuiteApiMixin  # noqa: E402
from suite_launch import resolve_suite_accent, resolve_suite_language  # noqa: E402
from tools.capture import annotate as mod_annotate  # noqa: E402


class CaptureHostApi(SuiteApiMixin):
    def __init__(self) -> None:
        self._window: Any = None
        self._last_capture: Path | None = None

    def _set_window(self, window: Any) -> None:
        self._window = window

    def get_suite_accent(self) -> dict:
        return {"ok": True, "accent": resolve_suite_accent()}

    def get_suite_settings(self) -> dict:
        return {
            "ok": True,
            "accent": resolve_suite_accent(),
            "language": resolve_suite_language(),
        }

    def get_suite_language(self) -> dict:
        return {"ok": True, "language": resolve_suite_language()}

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

    def _python_argv(self) -> list[str]:
        """Interpreter for helpers: the hub exe itself when frozen, else this CPython."""
        if getattr(sys, "frozen", False):
            # Never search PATH from an elevated process: a pythonw.exe planted in a
            # user-writable PATH folder would run as admin. host.py runs the helper.
            return [sys.executable, "--helper", "capture-grab"]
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

    def _forget_capture(self) -> None:
        """Delete the last raw capture: the page has its own copy."""
        if self._last_capture is not None:
            with contextlib.suppress(OSError):
                self._last_capture.unlink()
            self._last_capture = None

    def _on_closing(self) -> None:
        self._forget_capture()
        mod_annotate.delete_old_captures()

    def _publish_capture(self, src: Path) -> dict:
        """Build the in-hub result: always includes a thumbnail data_url for immediate display."""
        from PIL import Image

        width = height = None
        data_url: str | None = None
        try:
            img = Image.open(src, formats=("PNG",))
            width, height = img.size
            # Generate a thumbnail for in-hub preview (max 900×700).
            # This avoids file:// URL caching issues and keeps the data small enough for pywebview IPC.
            thumb = img.copy()
            thumb.thumbnail((900, 700), Image.LANCZOS)
            buf = io.BytesIO()
            thumb.save(buf, format="PNG", optimize=True)
            data_url = "data:image/png;base64," + base64.b64encode(buf.getvalue()).decode("ascii")
        except Exception as exc:
            return {"ok": False, "error": f"Lecture capture impossible: {exc}"}

        self._forget_capture()
        self._last_capture = src
        return {
            "ok": True,
            "path": str(src),
            "data_url": data_url,
            "width": width,
            "height": height,
        }

    def _run_grab_helper(self, mode: str) -> dict:
        """Spawn short-lived Tk grab outside the hub WebView2 process."""
        helper = Path(__file__).resolve().parent / "grab_helper.py"
        if not helper.is_file():
            return {"ok": False, "error": f"grab_helper introuvable: {helper}"}
        py = self._python_argv()
        if getattr(sys, "frozen", False):
            helper_args = [mode]
        else:
            helper_args = [str(helper), mode]
        # Guard: frozen hub must not spawn itself as the grab interpreter.
        if Path(py[0]).name.lower() in ("pccommand.exe", "atelier.exe"):
            return {
                "ok": False,
                "error": "Python introuvable pour grab_helper (installez pythonw sur le PATH)",
            }
        lang = resolve_suite_language()
        creationflags = 0
        if sys.platform == "win32":
            creationflags = getattr(subprocess, "CREATE_NO_WINDOW", 0)
        try:
            self._hide_window()
            time.sleep(0.12)
            proc = subprocess.run(
                [*py, *helper_args, lang],
                capture_output=True,
                text=True,
                encoding="utf-8",
                errors="replace",
                cwd=str(helper.parent),
                timeout=300,
                creationflags=creationflags,
            )
        except subprocess.TimeoutExpired:
            return {"ok": False, "error": "Capture expirée"}
        except OSError as exc:
            return {"ok": False, "error": str(exc)}
        finally:
            self._show_window()

        raw = (proc.stdout or "").strip()
        if not raw:
            err = (proc.stderr or "").strip() or f"exit {proc.returncode}"
            return {"ok": False, "error": f"Helper silencieux: {err}"}
        # Helper may print a huge data_url — prefer path-only parse via trailing JSON object.
        # grab_helper emits a single JSON line; if oversized, extract path with a light parse.
        try:
            payload = json.loads(raw)
        except json.JSONDecodeError:
            # Truncated / huge stdout: recover path with a targeted search
            import re

            m = re.search(r'"path"\s*:\s*"((?:\\.|[^"\\])*)"', raw)
            if not m:
                return {"ok": False, "error": f"JSON helper invalide: {raw[:200]}"}
            path_s = json.loads(f'"{m.group(1)}"')
            payload = {"ok": True, "path": path_s}
        if not isinstance(payload, dict):
            return {"ok": False, "error": "Réponse helper invalide"}
        if payload.get("cancelled"):
            return payload
        if not payload.get("ok") or not payload.get("path"):
            return payload
        src = Path(str(payload["path"]))
        if not src.is_file():
            return {"ok": False, "error": f"Fichier capture introuvable: {src}"}
        return self._publish_capture(src)

    def capture_screen(self) -> dict:
        try:
            return self._run_grab_helper("full")
        except Exception as exc:
            self._show_window()
            return {"ok": False, "error": str(exc)}

    def capture_region(self) -> dict:
        try:
            return self._run_grab_helper("region")
        except Exception as exc:
            self._show_window()
            return {"ok": False, "error": str(exc)}

    def save_png(self, data_url: str) -> dict:
        try:
            path = mod_annotate.write_data_url_temp(data_url)
            return {"ok": True, "path": str(path)}
        except Exception as exc:
            return {"ok": False, "error": str(exc)}

    def copy_to_clipboard(self, path: str) -> dict:
        try:
            p = Path(path)
            if not p.is_file():
                return {"ok": False, "error": f"Fichier introuvable: {path}"}
            if not mod_annotate.copy_file_clipboard(p):
                return {
                    "ok": False,
                    "error": "Impossible de copier l'image (Set-Clipboard échoué)",
                }
            return {"ok": True, "path": str(p)}
        except Exception as exc:
            return {"ok": False, "error": str(exc)}

    def copy_image(self, data_url: str) -> dict:
        saved = self.save_png(data_url)
        if not saved.get("ok"):
            return saved
        return self.copy_to_clipboard(saved["path"])

    def save_annotated(self, data_url: str) -> dict:
        try:
            data = mod_annotate.decode_data_url(data_url)
            if self._window is None:
                return {"ok": False, "error": "Fenêtre indisponible"}
            result = self._window.create_file_dialog(
                webview.SAVE_DIALOG,
                directory=str(Path.home() / "Pictures"),
                save_filename="annotated.png",
                file_types=("PNG (*.png)",),
            )
            if not result:
                return {"ok": False, "cancelled": True, "error": "Annulé"}
            out = Path(result if isinstance(result, str) else result[0])
            if out.suffix.lower() != ".png":
                out = out.with_suffix(".png")
            out.write_bytes(data)
            return {"ok": True, "path": str(out)}
        except Exception as exc:
            return {"ok": False, "error": str(exc)}
