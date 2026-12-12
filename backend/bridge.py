# Copyright (C) 2026 Mr-Aurevo-X
# SPDX-License-Identifier: GPL-3.0-or-later

"""Hub-Utilitaires namespace APIs — flatten bridge (host.py + backend/)."""
from __future__ import annotations

import ctypes

import subprocess

from pathlib import Path
import sys

_BACKEND = Path(__file__).resolve().parent
if str(_BACKEND) not in sys.path:
    sys.path.insert(0, str(_BACKEND))

import os
import sys
from pathlib import Path
from typing import Any

from security import ConfirmGate, sanitize_domains
from suite_launch import launch_suite_app, resolve_suite_accent, resolve_suite_language

# _BACKEND is already on sys.path, so tools.* imports resolve.

from tools._suite_api import SuiteApiMixin  # noqa: E402
from tools.focusblock import service as mod_focus  # noqa: E402
from tools.passgen import service as mod_pass  # noqa: E402
from tools.hotkeylist import service as mod_hotkeys  # noqa: E402
from tools.shellkit import service as mod_shellkit  # noqa: E402
from tools.monitorinfo import service as mod_monitors  # noqa: E402
from tools.audiodevice import service as mod_audio  # noqa: E402
from tools.wallpaper import service as mod_wall  # noqa: E402
from tools.fontmanager import service as mod_fonts  # noqa: E402
from tools.textlab import codec_lab as mod_codec  # noqa: E402
from tools.textlab import json_fmt as mod_json  # noqa: E402
from tools.textlab import regex_lab as mod_regex  # noqa: E402
from tools.textlab import text_diff as mod_diff  # noqa: E402

from tools.clipboard.host_api import ClipBoardHostApi, get_clipboard_text  # noqa: E402
from tools.linkkit.host_api import LinkKitHostApi  # noqa: E402
from tools.tradx.host_api import TradXHostApi  # noqa: E402
from tools.pdfkit.host_api import PdfKitHostApi  # noqa: E402
from tools.ziptools.host_api import ZipToolsHostApi  # noqa: E402
from tools.renamer.host_api import RenamerHostApi  # noqa: E402
from tools.inboxsort.host_api import InboxSortHostApi  # noqa: E402
from tools.capture.host_api import CaptureHostApi  # noqa: E402
from tools.imgbatch.host_api import ImgBatchHostApi  # noqa: E402
from tools.colorpicker.host_api import ColorPickerHostApi  # noqa: E402

class _GateMixin:
    def __init__(self, gate: ConfirmGate) -> None:
        self._confirm = gate

    def prepare_action(self, action: str, payload: dict | None = None) -> dict:
        act = str(action or "").strip()
        if act not in getattr(self, "ACTIONS", ()):
            return {"ok": False, "error": f"action inconnue: {act}", "token": None}
        try:
            return {"ok": True, "token": self._confirm.prepare(act, payload or {})}
        except ValueError as exc:
            return {"ok": False, "error": str(exc), "token": None}

    def _consume(self, action: str, payload: dict | None, token: str | None) -> dict | None:
        if not self._confirm.consume(str(token or ""), action, payload or {}):
            return {"ok": False, "error": "Jeton de confirmation invalide ou expire"}
        return None

def _copy_text_clipboard(text: str) -> dict:
    text = "" if text is None else str(text)
    try:
        import ctypes

        CF_UNICODETEXT = 13
        GMEM_MOVEABLE = 0x0002
        user32 = ctypes.windll.user32
        kernel32 = ctypes.windll.kernel32
        data = text.encode("utf-16-le") + b"\x00\x00"
        if not user32.OpenClipboard(None):
            raise OSError("OpenClipboard failed")
        try:
            user32.EmptyClipboard()
            h_mem = kernel32.GlobalAlloc(GMEM_MOVEABLE, len(data))
            if not h_mem:
                raise OSError("GlobalAlloc failed")
            ptr = kernel32.GlobalLock(h_mem)
            if not ptr:
                kernel32.GlobalFree(h_mem)
                raise OSError("GlobalLock failed")
            ctypes.memmove(ptr, data, len(data))
            kernel32.GlobalUnlock(h_mem)
            if not user32.SetClipboardData(CF_UNICODETEXT, h_mem):
                kernel32.GlobalFree(h_mem)
                raise OSError("SetClipboardData failed")
            return {"ok": True}
        finally:
            user32.CloseClipboard()
    except Exception:
        try:
            import tkinter

            root = tkinter.Tk()
            root.withdraw()
            try:
                root.clipboard_clear()
                root.clipboard_append(text)
                root.update()
                return {"ok": True}
            finally:
                root.destroy()
        except Exception as exc:  # noqa: BLE001
            return {"ok": False, "error": str(exc)}

# ── UtilKit nested APIs ──────────────────────────────────────────────────────

class TextLabApi(SuiteApiMixin):
    APP_NAME = "TextLab"

    def __init__(self) -> None:
        self._window: Any = None

    def diff_texts(self, a: str, b: str, context: int = 3) -> dict:
        return mod_diff.diff_texts(a, b, context)

    def pretty(self, text: str, indent: int = 2) -> dict:
        return mod_json.pretty(text, indent)

    def minify(self, text: str) -> dict:
        return mod_json.minify(text)

    def validate(self, text: str) -> dict:
        return mod_json.validate(text)

    def format_json(self, text: str, mode: str = "pretty", indent: int = 2) -> dict:
        return mod_json.format_json(text, mode, indent)

    def test_regex(self, pattern: str, text: str, flags: str = "") -> dict:
        return mod_regex.test_regex(pattern, text, flags)

    def b64_encode(self, text: str) -> dict:
        return mod_codec.b64_encode(text)

    def b64_decode(self, text: str) -> dict:
        return mod_codec.b64_decode(text)

    def new_uuid(self, version: int = 4) -> dict:
        return mod_codec.new_uuid(version)

    def open_dedicated(self) -> dict:
        return launch_suite_app("TextLab")

class PassGenApi(SuiteApiMixin):
    APP_NAME = "PassGen"

    def __init__(self) -> None:
        self._window: Any = None

    def generate(
        self,
        mode: str = "password",
        length: int = 20,
        count: int = 1,
        lower: bool = True,
        upper: bool = True,
        digits: bool = True,
        symbols: bool = True,
        excludeAmbiguous: bool = True,
        requireEach: bool = True,
        extraSymbols: str = "",
        words: int = 6,
        separator: str = "-",
        capitalize: bool = True,
        includeNumber: bool = True,
        includeSymbol: bool = False,
    ) -> dict:
        return mod_pass.generate(
            mode,
            length,
            count,
            lower,
            upper,
            digits,
            symbols,
            excludeAmbiguous,
            requireEach,
            extraSymbols,
            words,
            separator,
            capitalize,
            includeNumber,
            includeSymbol,
        )

    def analyze(self, text: str = "") -> dict:
        return mod_pass.analyze(text)

    def copy_text(self, text: str) -> dict:
        return _copy_text_clipboard(text)

    def open_dedicated(self) -> dict:
        return launch_suite_app("PassGen")

class HotkeyListApi(SuiteApiMixin):
    APP_NAME = "HotkeyList"

    def __init__(self) -> None:
        self._window: Any = None

    def list_hotkeys(self) -> dict:
        return mod_hotkeys.list_hotkeys()

    def open_dedicated(self) -> dict:
        return launch_suite_app("HotkeyList")

class ShellKitApi(SuiteApiMixin):
    """ContextMenu (SendTo) + GodModeLite — open-only, no ConfirmGate mutators."""

    APP_NAME = "ShellKit"

    def __init__(self) -> None:
        self._window: Any = None

    def list_tools(self) -> dict:
        return mod_shellkit.list_tools()

    def list_hub_tools(self) -> dict:
        """Alias SoT ShellKit UI."""
        return self.list_tools()

    def open_tool(self, name: str = "") -> dict:
        return mod_shellkit.open_tool(name)

    def open_hub_tool(self, name: str = "") -> dict:
        return self.open_tool(name)

    def open_suite_app(self, name: str = "") -> dict:
        return self.open_tool(name)

    def open_dedicated(self) -> dict:
        return launch_suite_app("ShellKit")

class FocusBlockApi(_GateMixin, SuiteApiMixin):
    APP_NAME = "FocusBlock"
    ACTIONS = ("enable_block", "disable_block", "set_config")

    def __init__(self, gate: ConfirmGate) -> None:
        _GateMixin.__init__(self, gate)
        self._window: Any = None

    def prepare_hosts_action(self, action: str, payload: dict | None = None) -> dict:
        """Alias attendu par l'UI FocusBlock embarquée."""
        return self.prepare_action(action, payload)

    def status(self) -> dict:
        cfg = mod_focus.load_cfg()
        return {
            "ok": True,
            "app": "FocusBlock",
            "inProcess": True,
            "blocked": mod_focus.is_blocked(),
            "domainCount": len(cfg.get("domains") or []),
        }

    def get_config(self) -> dict:
        return {
            "ok": True,
            "config": mod_focus.load_cfg(),
            "blocked": mod_focus.is_blocked(),
        }

    def set_config(
        self,
        workMin: int = 25,
        breakMin: int = 5,
        domains: list | None = None,
        token: str | None = None,
    ) -> dict:
        payload = {
            "workMin": int(workMin or 25),
            "breakMin": int(breakMin or 5),
            "domains": list(domains) if domains is not None else None,
        }
        denied = self._consume("set_config", payload, token)
        if denied is not None:
            return denied
        cfg = mod_focus.load_cfg()
        cfg["workMin"] = max(1, min(180, int(workMin or 25)))
        cfg["breakMin"] = max(1, min(60, int(breakMin or 5)))
        rejected: list[str] = []
        if domains is not None:
            accepted, rejected = sanitize_domains(list(domains), max_count=50)
            cfg["domains"] = accepted
        mod_focus.save_cfg(cfg)
        out: dict[str, Any] = {"ok": True, "config": cfg}
        if rejected:
            out["rejected"] = rejected
        return out

    def enable_block(self, token: str | None = None) -> dict:
        denied = self._consume("enable_block", {}, token)
        if denied is not None:
            return denied
        cfg = mod_focus.load_cfg()
        domains, rejected = sanitize_domains(list(cfg.get("domains") or []), max_count=50)
        if not domains:
            return {"ok": False, "error": "no valid domains", "rejected": rejected}
        cfg["domains"] = domains
        mod_focus.save_cfg(cfg)
        out = mod_focus.enable_block(domains)
        if rejected:
            out["rejected"] = rejected
        return out

    def disable_block(self, token: str | None = None) -> dict:
        denied = self._consume("disable_block", {}, token)
        if denied is not None:
            return denied
        return mod_focus.disable_block()

    def open_dedicated(self) -> dict:
        return launch_suite_app("FocusBlock")

class UtilKitApi:
    """Nested util APIs — Accueil sidebar UtilKit, segments = apps."""

    APPS = [
        "TextLab",
        "ClipBoard",
        "LinkKit",
        "PassGen",
        "Trad-X",
        "PdfKit",
        "ZipTools",
        "Renamer",
        "InboxSort",
        "FocusBlock",
        "HotkeyList",
        "ShellKit",
    ]

    def __init__(self, gate: ConfirmGate) -> None:
        self.textlab = TextLabApi()
        self.clipboard = ClipBoardHostApi()
        self.linkkit = LinkKitHostApi(gate)
        self.passgen = PassGenApi()
        self.tradx = TradXHostApi()
        self.pdfkit = PdfKitHostApi()
        self.ziptools = ZipToolsHostApi(gate)
        self.renamer = RenamerHostApi(gate)
        self.inboxsort = InboxSortHostApi(gate)
        self.focusblock = FocusBlockApi(gate)
        self.hotkeylist = HotkeyListApi()
        self.shellkit = ShellKitApi()
        self.apps = list(self.APPS)

    def set_window(self, window: Any) -> None:
        for name in (
            "textlab",
            "clipboard",
            "linkkit",
            "passgen",
            "tradx",
            "pdfkit",
            "ziptools",
            "renamer",
            "inboxsort",
            "focusblock",
            "hotkeylist",
            "shellkit",
        ):
            child = getattr(self, name, None)
            if child is not None and hasattr(child, "set_window"):
                child.set_window(window)

    def list_apps(self) -> dict:
        return {"ok": True, "module": "utilkit", "apps": self.apps}

    def open_app(self, name: str = "") -> dict:
        name = (name or "").strip()
        if name not in self.apps:
            return {"ok": False, "error": f"App hors module utilkit: {name}"}
        return launch_suite_app(name)

# ── MediaKit nested APIs ─────────────────────────────────────────────────────

class MonitorInfoApi(SuiteApiMixin):
    APP_NAME = "MonitorInfo"

    def __init__(self) -> None:
        self._window: Any = None

    def list_monitors(self) -> dict:
        return mod_monitors.list_monitors()

    def open_dedicated(self) -> dict:
        return launch_suite_app("MonitorInfo")

class AudioDeviceApi(SuiteApiMixin):
    APP_NAME = "AudioDevice"

    def __init__(self) -> None:
        self._window: Any = None

    def list_devices(self) -> dict:
        return mod_audio.list_devices()

    def open_mmsys(self) -> dict:
        return mod_audio.open_mmsys()

    def open_dedicated(self) -> dict:
        return launch_suite_app("AudioDevice")

class FontManagerApi(SuiteApiMixin):
    APP_NAME = "FontManager"

    def __init__(self) -> None:
        self._window: Any = None

    def list_fonts(self, limit: int = 400) -> dict:
        return mod_fonts.list_fonts(limit)

    def open_folder(self, path: str = "") -> dict:
        target = str(path or "").strip()
        if not target:
            windir = os.environ.get("WINDIR", r"C:\Windows")
            target = str(Path(windir) / "Fonts")
        p = Path(target)
        try:
            folder = p if p.is_dir() else p.parent
            if not folder.is_dir():
                return {"ok": False, "error": "Dossier introuvable"}
            os.startfile(str(folder))  # noqa: S606
            return {"ok": True, "path": str(folder)}
        except OSError as exc:
            return {"ok": False, "error": str(exc)}

    def open_dedicated(self) -> dict:
        return launch_suite_app("FontManager")

class WallpaperPickApi(_GateMixin, SuiteApiMixin):
    APP_NAME = "WallpaperPick"
    ACTIONS = ("set_wallpaper",)

    def __init__(self, gate: ConfirmGate) -> None:
        _GateMixin.__init__(self, gate)
        self._window: Any = None

    def status(self) -> dict:
        hist = mod_wall.get_history()
        return {
            "ok": True,
            "app": "WallpaperPick",
            "inProcess": True,
            "historyCount": len(hist.get("history") or []) if hist.get("ok") else 0,
        }

    def get_history(self) -> dict:
        return mod_wall.get_history()

    def pick_file(self) -> dict:
        if self._window is None:
            return {"ok": False, "error": "no window"}
        import webview

        result = self._window.create_file_dialog(
            webview.OPEN_DIALOG, file_types=("Images (*.bmp;*.jpg;*.jpeg;*.png)",)
        )
        if not result:
            return {"ok": True, "path": ""}
        path = result if isinstance(result, str) else result[0]
        return {"ok": True, "path": str(path)}

    def set_wallpaper(self, path: str = "", token: str | None = None) -> dict:
        payload = {"path": str(path or "").strip()}
        denied = self._consume("set_wallpaper", payload, token)
        if denied is not None:
            return denied
        return mod_wall.set_wallpaper(payload["path"])

    def open_dedicated(self) -> dict:
        return launch_suite_app("WallpaperPick")

class MediaKitApi:
    """Nested media APIs — Accueil sidebar MediaKit, segments = apps."""

    APPS = [
        "Capture",
        "ImgBatch",
        "ColorPicker",
        "FontManager",
        "MonitorInfo",
        "AudioDevice",
        "WallpaperPick",
    ]

    def __init__(self, gate: ConfirmGate) -> None:
        self.capture = CaptureHostApi()
        self.imgbatch = ImgBatchHostApi()
        self.colorpicker = ColorPickerHostApi()
        self.fontmanager = FontManagerApi()
        self.monitorinfo = MonitorInfoApi()
        self.audiodevice = AudioDeviceApi()
        self.wallpaperpick = WallpaperPickApi(gate)
        self.apps = list(self.APPS)

    def set_window(self, window: Any) -> None:
        for name in (
            "capture",
            "imgbatch",
            "colorpicker",
            "fontmanager",
            "monitorinfo",
            "audiodevice",
            "wallpaperpick",
        ):
            child = getattr(self, name, None)
            if child is not None and hasattr(child, "set_window"):
                child.set_window(window)

    def list_apps(self) -> dict:
        return {"ok": True, "module": "mediakit", "apps": self.apps}

    def open_app(self, name: str = "") -> dict:
        name = (name or "").strip()
        if name not in self.apps:
            return {"ok": False, "error": f"App hors module mediakit: {name}"}
        return launch_suite_app(name)

HUB_TITLE = "PC Command | Utilities"
HUB_ID = "utilitaires"
_HUB_ROOT = _BACKEND.parent
from window_chrome import WindowChromeMixin  # noqa: E402
import hub_update  # noqa: E402

def is_admin() -> bool:
    try:
        return bool(ctypes.windll.shell32.IsUserAnAdmin())
    except Exception:
        return False

def _ps_json(script: str, timeout: int = 20) -> Any:
    cmd = [
        "powershell",
        "-NoProfile",
        "-ExecutionPolicy",
        "Bypass",
        "-Command",
        script,
    ]
    flags = subprocess.CREATE_NO_WINDOW if hasattr(subprocess, "CREATE_NO_WINDOW") else 0
    proc = subprocess.run(cmd, capture_output=True, timeout=timeout, creationflags=flags, text=True)
    out = (proc.stdout or "").strip()
    if not out:
        return None
    import json as _json

    try:
        return _json.loads(out)
    except _json.JSONDecodeError:
        return {"raw": out, "returncode": proc.returncode}

class DashboardApi:
    """Lecture seule — aucun mutator."""

    def __init__(self, hub: "Api") -> None:
        self._hub = hub

    def get_metrics_url(self) -> dict:
        """URL of embedded localhost metrics API for Accueil live UI."""
        host = getattr(self._hub, "_metrics_host", "127.0.0.1") or "127.0.0.1"
        port = int(getattr(self._hub, "_metrics_port", 0) or 0)
        if port <= 0:
            return {"ok": False, "url": "", "error": "metrics offline"}
        return {"ok": True, "url": f"http://{host}:{port}/api/metrics"}

    def get_kpis(self) -> dict:
        base: dict[str, Any] = {"ok": True, "admin": is_admin(), "partial": False}
        try:
            try:
                fb = self._hub.utilkit.focusblock.status()
                base["focusBlocked"] = bool(fb.get("blocked"))
            except Exception:  # noqa: BLE001
                base["focusBlocked"] = None
            try:
                mon = self._hub.mediakit.monitorinfo.list_monitors()
                base["monitorCount"] = mon.get("count") if mon.get("ok") else None
            except Exception:  # noqa: BLE001
                base["monitorCount"] = None
            try:
                audio = self._hub.mediakit.audiodevice.list_devices()
                base["audioCount"] = audio.get("count") if audio.get("ok") else None
            except Exception:  # noqa: BLE001
                base["audioCount"] = None
            try:
                text = get_clipboard_text()
                base["clipboardNonEmpty"] = bool(str(text or "").strip())
            except Exception:  # noqa: BLE001
                base["clipboardNonEmpty"] = None
            try:
                hk = self._hub.utilkit.hotkeylist.list_hotkeys()
                base["hotkeyCount"] = hk.get("count") if hk.get("ok") else None
            except Exception:  # noqa: BLE001
                base["hotkeyCount"] = None
        except Exception as exc:  # noqa: BLE001
            base["partial"] = True
            base["error"] = str(exc)
        return base

    def list_modules(self) -> dict:
        return {"ok": True, "modules": self._hub.module_catalog()}

class Api(WindowChromeMixin):
    def __init__(self) -> None:
        self._window: Any = None
        self._maximized = False
        self._confirm = ConfirmGate(ttl_seconds=90.0)
        self._metrics_host = "127.0.0.1"
        self._metrics_port = 0
        self.dashboard = DashboardApi(self)
        self.utilkit = UtilKitApi(self._confirm)
        self.mediakit = MediaKitApi(self._confirm)

    def set_window(self, window: Any) -> None:
        WindowChromeMixin.set_window(self, window)
        self.utilkit.set_window(window)
        self.mediakit.set_window(window)

    def module_catalog(self) -> list[dict]:
        return [
            {
                "id": "utilkit",
                "label": "UtilKit",
                "desc": "Text · Clip · Link · Pass · Trad · Pdf · Zip · Rename · Inbox · Focus · Hotkeys · Shell",
                "apps": self.utilkit.apps,
            },
            {
                "id": "mediakit",
                "label": "MediaKit",
                "desc": "Capture · Img · Color · Font · Monitor · Audio · Wallpaper",
                "apps": self.mediakit.apps,
            },
        ]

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

    def set_suite_language(self, language: str = "fr") -> dict:
        lang = str(language or "").strip().lower()
        if lang not in ("fr", "en"):
            return {"ok": False, "error": "language must be fr or en"}
        hub_update.write_user_settings_merge({"language": lang})
        return {
            "ok": True,
            "language": lang,
            "path": str(hub_update.user_settings_path()),
        }

    def is_admin(self) -> dict:
        return {"ok": True, "admin": is_admin()}

    def set_metrics_endpoint(self, host: str = "127.0.0.1", port: int = 0) -> dict:
        h = (host or "127.0.0.1").strip().lower()
        if h not in ("127.0.0.1", "localhost", "::1"):
            return {"ok": False, "error": "metrics host must be loopback"}
        self._metrics_host = "127.0.0.1" if h in ("127.0.0.1", "localhost") else "::1"
        self._metrics_port = int(port or 0)
        return {"ok": True, "host": self._metrics_host, "port": self._metrics_port}

    def set_window_title(self, title: str = "") -> dict:
        title = (title or "").strip() or HUB_TITLE
        try:
            if self._window is not None:
                self._window.set_title(title)
            return {"ok": True, "title": title}
        except Exception as exc:  # noqa: BLE001
            return {"ok": False, "error": str(exc)}

    def get_app_version(self) -> dict:
        ver = hub_update.get_local_suite_version(_HUB_ROOT)
        return {
            "ok": True,
            "version": ver,
            "hubId": HUB_ID,
            "title": hub_update.title_with_version(HUB_TITLE, ver),
        }

    def list_crypto_donations(self) -> dict:
        return hub_update.list_crypto_donations()

    def copy_crypto_address(self, asset_id: str = "") -> dict:
        return hub_update.copy_crypto_address(asset_id)

    def open_support_url(self, kind: str = "") -> dict:
        return hub_update.open_support_url(kind)

    def get_update_check_pref(self) -> dict:
        enabled = hub_update.is_github_update_check_enabled()
        return {
            "ok": True,
            "checkGithubUpdates": enabled,
            "path": str(hub_update.user_settings_path()),
        }

    def set_update_check_pref(self, enabled: bool = True) -> dict:
        return hub_update.set_github_update_check(bool(enabled))

    def get_about_local_paths(self) -> dict:
        return hub_update.about_local_paths(_HUB_ROOT, hub_id=HUB_ID)

    def check_latest_release(self) -> dict:
        return hub_update.check_hub_release(HUB_ID, _HUB_ROOT)

    def open_release_page(self, url: str = "") -> dict:
        target = (url or "").strip()
        if not target:
            info = hub_update.check_hub_release(HUB_ID, _HUB_ROOT)
            target = str(info.get("releaseUrl") or "")
        return hub_update.open_release_url(target)

    def open_suite_app(self, name: str) -> dict:
        return launch_suite_app(name)

