"""Capture host API — adapted for Hub-Utilitaires in-process embed."""
from __future__ import annotations

import sys
from pathlib import Path
from typing import Any

_HOST_DIR = Path(__file__).resolve().parents[2]
if str(_HOST_DIR) not in sys.path:
    sys.path.insert(0, str(_HOST_DIR))

from modules._suite_api import SuiteApiMixin  # noqa: E402
from suite_launch import launch_suite_app, resolve_suite_accent, resolve_suite_language  # noqa: E402

import json
import os
import shutil
import subprocess
import sys
import time
from pathlib import Path
from typing import Any

import webview

_HOST_DIR = Path(__file__).resolve().parent
if str(_HOST_DIR) not in sys.path:
    sys.path.insert(0, str(_HOST_DIR))

from modules.capture import annotate as mod_annotate  # noqa: E402

# Published under ui/ so in-hub iframe can load via same-origin HTTP (not 6MB js_api).
_LAST_CAPTURE_NAME = "_last_capture.png"

DEFAULT_ACCENT = "#e03545"
ENV_ACCENT = "MRAUREVOX_ACCENT"
ENV_LANG = "MRAUREVOX_LANG"


def app_dir() -> Path:
    if getattr(sys, "frozen", False):
        return Path(sys.executable).resolve().parent
    # host_api lives at host/modules/capture/ → hub root is parents[3]
    return Path(__file__).resolve().parents[3]


def ui_dir() -> Path:
    external = app_dir() / "ui"
    if (external / "index.html").is_file():
        return external
    if getattr(sys, "frozen", False):
        base = Path(getattr(sys, "_MEIPASS", app_dir()))
        nested = base / "ui"
        return nested if nested.is_dir() else base
    return app_dir() / "ui"






def _suite_candidate_roots() -> list[Path]:
    roots: list[Path] = []
    here = app_dir().resolve()
    parent = here.parent
    roots.append(parent)
    for key in ("MRAUREVOX_SUITE_ROOT", "MRAUREVOX_DEV_ROOT", "MRAUREVOX_APPS_ROOT"):
        raw = (os.environ.get(key) or "").strip()
        if raw:
            roots.append(Path(raw).expanduser().resolve())
    local = os.environ.get("LOCALAPPDATA") or str(Path.home() / "AppData" / "Local")
    local_base = Path(local) / "Mr-Aurevo-X"
    for cand in (local_base / "Apps", local_base, Path(local) / "Programs" / "Mr-Aurevo-X" / "Apps"):
        if cand.is_dir():
            roots.append(cand.resolve())
    seen: set[str] = set()
    out: list[Path] = []
    for r in roots:
        key = str(r).lower()
        if key not in seen:
            seen.add(key)
            out.append(r)
    return out


LAUNCHER_MARK = "Mr-Aurevo-X-LAUNCHER-ID: Mr-Aurevo-X"


def _cmd_has_launcher_mark(path: Path) -> bool:
    try:
        raw = path.read_bytes()[:4096]
    except OSError:
        return False
    for enc in ("utf-8-sig", "utf-8", "cp1252", "latin-1"):
        try:
            text = raw.decode(enc)
            break
        except UnicodeDecodeError:
            continue
    else:
        return False
    return LAUNCHER_MARK in text


def resolve_colorpicker_launch() -> Path | None:
    """Only marked ColorPicker Lancer*.cmd (no exe fallback)."""
    for root in _suite_candidate_roots():
        folder = root / "ColorPicker"
        if not folder.is_dir():
            continue
        candidates = [
            folder / "Lancer.cmd",
            folder / "Lancer ColorPicker.cmd",
            *sorted(folder.glob("Lancer*.cmd")),
        ]
        seen: set[str] = set()
        for p in candidates:
            key = str(p).lower()
            if key in seen or not p.is_file():
                continue
            seen.add(key)
            if _cmd_has_launcher_mark(p):
                return p
    return None


def launch_colorpicker() -> dict:
    child_env = dict(os.environ)
    child_env[ENV_ACCENT] = (os.environ.get(ENV_ACCENT) or "").strip() or resolve_suite_accent()
    child_env[ENV_LANG] = (os.environ.get(ENV_LANG) or "").strip() or resolve_suite_language()
    target = resolve_colorpicker_launch()
    if target is None:
        return {"ok": False, "error": "ColorPicker introuvable (Lancer marque requis)"}
    try:
        no_window = getattr(subprocess, "CREATE_NO_WINDOW", 0x08000000) if sys.platform == "win32" else 0
        subprocess.Popen(
            ["cmd.exe", "/d", "/c", str(target)],
            cwd=str(target.parent),
            shell=False,
            env=child_env,
            creationflags=no_window,
        )
        return {"ok": True, "path": str(target)}
    except OSError as exc:
        return {"ok": False, "error": str(exc)}


class CaptureHostApi(SuiteApiMixin):
    def __init__(self) -> None:
        self._window: Any = None
        self._last_capture: Path | None = None

    def set_window(self, window: Any) -> None:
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

    def colorpicker_available(self) -> dict:
        launch = resolve_colorpicker_launch()
        return {"ok": True, "available": launch is not None, "path": str(launch) if launch else None}

    def open_suite_app(self, name: str) -> dict:
        if str(name or "").strip() != "ColorPicker":
            return {"ok": False, "error": "Outil non autorisé"}
        return launch_colorpicker()

    def open_colorpicker(self) -> dict:
        return launch_colorpicker()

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

    def _save_capture(self, img: Any) -> dict:
        result = mod_annotate.capture_result(img)
        if result.get("ok"):
            self._last_capture = Path(result["path"])
        return result

    def _python_argv(self) -> list[str]:
        """Real CPython for helpers — never frozen PCCommand.exe / Atelier.exe."""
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

    def _publish_capture(self, src: Path) -> dict:
        """
        Copy capture into ui/_last_capture.png for same-origin iframe load.
        Avoids multi-MB data_url through pywebview module_invoke (often fails silently).
        """
        try:
            from PIL import Image

            img = Image.open(src)
            width, height = img.size
        except Exception:
            width = height = None
        dest = ui_dir() / "embedded" / "capture" / _LAST_CAPTURE_NAME
        if not dest.parent.is_dir():
            # Fallback: hub root ui/ (standalone-style)
            dest = ui_dir() / _LAST_CAPTURE_NAME
        dest.parent.mkdir(parents=True, exist_ok=True)
        try:
            dest.parent.mkdir(parents=True, exist_ok=True)
            shutil.copy2(src, dest)
        except OSError as exc:
            return {"ok": False, "error": f"Publication UI impossible: {exc}"}
        self._last_capture = src
        # Keep data_url only for tiny images (standalone / small region); hub uses url.
        data_url = None
        try:
            size = src.stat().st_size
            if size <= 350_000:
                data_url = mod_annotate.png_to_data_url(src)
        except OSError:
            data_url = None
        out: dict[str, Any] = {
            "ok": True,
            "path": str(src),
            "url": f"{_LAST_CAPTURE_NAME}?t={int(time.time() * 1000)}",
            "width": width,
            "height": height,
        }
        if data_url:
            out["data_url"] = data_url
        return out

    def _run_grab_helper(self, mode: str) -> dict:
        """Spawn short-lived Tk grab outside the hub WebView2 process."""
        helper = Path(__file__).resolve().parent / "grab_helper.py"
        if not helper.is_file():
            return {"ok": False, "error": f"grab_helper introuvable: {helper}"}
        py = self._python_argv()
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
                [*py, str(helper), mode, lang],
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

    def open_dedicated(self) -> dict:
        return launch_suite_app("Capture")
