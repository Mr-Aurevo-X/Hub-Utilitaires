"""Hub-Utilitaires namespace APIs — Couche B H5 (UtilKit + MediaKit)."""
from __future__ import annotations

import sys
from pathlib import Path
from typing import Any

from security import ConfirmGate, sanitize_domains
from suite_launch import launch_suite_app

_HOST = Path(__file__).resolve().parent
_MOD = _HOST / "modules"
if str(_HOST) not in sys.path:
    sys.path.insert(0, str(_HOST))
if str(_MOD) not in sys.path:
    sys.path.insert(0, str(_MOD))

from modules.focusblock import service as mod_focus  # noqa: E402
from modules.passgen import service as mod_pass  # noqa: E402
from modules.hotkeylist import service as mod_hotkeys  # noqa: E402
from modules.monitorinfo import service as mod_monitors  # noqa: E402
from modules.audiodevice import service as mod_audio  # noqa: E402
from modules.wallpaper import service as mod_wall  # noqa: E402
from modules.fontmanager import service as mod_fonts  # noqa: E402
from modules.textlab import codec_lab as mod_codec  # noqa: E402
from modules.textlab import json_fmt as mod_json  # noqa: E402
from modules.textlab import regex_lab as mod_regex  # noqa: E402
from modules.textlab import text_diff as mod_diff  # noqa: E402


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


class _LaunchOnlyApi:
    """Thin fallback — status + fenêtre dédiée."""

    def __init__(self, app_name: str, note: str = "") -> None:
        self._app = app_name
        self._note = note or "Ouvrir la fenêtre dédiée pour l'UI complète."

    def status(self) -> dict:
        return {"ok": True, "app": self._app, "inProcess": False, "note": self._note}

    def open_dedicated(self) -> dict:
        return launch_suite_app(self._app)


# ── UtilKit nested APIs ──────────────────────────────────────────────────────


class TextLabApi:
    def status(self) -> dict:
        return {"ok": True, "app": "TextLab", "inProcess": True}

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


class PassGenApi:
    def status(self) -> dict:
        return {"ok": True, "app": "PassGen", "inProcess": True}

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

    def open_dedicated(self) -> dict:
        return launch_suite_app("PassGen")


class HotkeyListApi:
    def status(self) -> dict:
        return {"ok": True, "app": "HotkeyList", "inProcess": True}

    def list_hotkeys(self) -> dict:
        return mod_hotkeys.list_hotkeys()

    def open_dedicated(self) -> dict:
        return launch_suite_app("HotkeyList")


class FocusBlockApi(_GateMixin):
    ACTIONS = ("enable_block", "disable_block", "set_config")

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
    ]

    def __init__(self, gate: ConfirmGate) -> None:
        self.textlab = TextLabApi()
        self.clipboard = _LaunchOnlyApi("ClipBoard", "Snippets / historique — fenêtre dédiée.")
        self.linkkit = _LaunchOnlyApi("LinkKit", "LNK / junctions / symlinks — fenêtre dédiée.")
        self.passgen = PassGenApi()
        self.tradx = _LaunchOnlyApi("Trad-X", "Traduction OCR / URL — fenêtre dédiée.")
        self.pdfkit = _LaunchOnlyApi("PdfKit", "Merge / split / compress PDF — fenêtre dédiée.")
        self.ziptools = _LaunchOnlyApi("ZipTools", "Archives ZIP / 7z — fenêtre dédiée.")
        self.renamer = _LaunchOnlyApi("Renamer", "Renommage batch — fenêtre dédiée.")
        self.inboxsort = _LaunchOnlyApi("InboxSort", "Tri Downloads / Inbox — fenêtre dédiée.")
        self.focusblock = FocusBlockApi(gate)
        self.hotkeylist = HotkeyListApi()
        self.apps = list(self.APPS)

    def list_apps(self) -> dict:
        return {"ok": True, "module": "utilkit", "apps": self.apps}

    def open_app(self, name: str = "") -> dict:
        name = (name or "").strip()
        if name not in self.apps:
            return {"ok": False, "error": f"App hors module utilkit: {name}"}
        return launch_suite_app(name)


# ── MediaKit nested APIs ─────────────────────────────────────────────────────


class MonitorInfoApi:
    def status(self) -> dict:
        return {"ok": True, "app": "MonitorInfo", "inProcess": True}

    def list_monitors(self) -> dict:
        return mod_monitors.list_monitors()

    def open_dedicated(self) -> dict:
        return launch_suite_app("MonitorInfo")


class AudioDeviceApi:
    def status(self) -> dict:
        return {"ok": True, "app": "AudioDevice", "inProcess": True}

    def list_devices(self) -> dict:
        return mod_audio.list_devices()

    def open_mmsys(self) -> dict:
        return mod_audio.open_mmsys()

    def open_dedicated(self) -> dict:
        return launch_suite_app("AudioDevice")


class FontManagerApi:
    def status(self) -> dict:
        return {"ok": True, "app": "FontManager", "inProcess": True}

    def list_fonts(self, limit: int = 400) -> dict:
        return mod_fonts.list_fonts(limit)

    def open_dedicated(self) -> dict:
        return launch_suite_app("FontManager")


class WallpaperPickApi(_GateMixin):
    ACTIONS = ("set_wallpaper",)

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
        self.capture = _LaunchOnlyApi("Capture", "Capture écran / région — fenêtre dédiée.")
        self.imgbatch = _LaunchOnlyApi("ImgBatch", "Batch images — fenêtre dédiée.")
        self.colorpicker = _LaunchOnlyApi("ColorPicker", "Pipette écran — fenêtre dédiée.")
        self.fontmanager = FontManagerApi()
        self.monitorinfo = MonitorInfoApi()
        self.audiodevice = AudioDeviceApi()
        self.wallpaperpick = WallpaperPickApi(gate)
        self.apps = list(self.APPS)

    def list_apps(self) -> dict:
        return {"ok": True, "module": "mediakit", "apps": self.apps}

    def open_app(self, name: str = "") -> dict:
        name = (name or "").strip()
        if name not in self.apps:
            return {"ok": False, "error": f"App hors module mediakit: {name}"}
        return launch_suite_app(name)
