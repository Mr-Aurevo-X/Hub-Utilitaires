# Copyright (c) 2026 Mr-Aurevo-X. All rights reserved.
# SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0
# Author: Mr-Aurevo-X | https://github.com/Mr-Aurevo-X

"""WallpaperPick — history + SystemParametersInfo set."""
from __future__ import annotations

import ctypes
import json
import os
from datetime import datetime
from pathlib import Path
from typing import Any


def _local_appdata() -> Path:
    local = os.environ.get("LOCALAPPDATA") or str(Path.home() / "AppData" / "Local")
    return Path(local) / "Mr-Aurevo-X"


def history_path() -> Path:
    return _local_appdata() / "WallpaperPick" / "history.json"


def get_history() -> dict:
    try:
        path = history_path()
        if not path.is_file():
            return {"ok": True, "history": []}
        data = json.loads(path.read_text(encoding="utf-8-sig"))
        hist = data if isinstance(data, list) else data.get("history") or []
        return {"ok": True, "history": hist[:30]}
    except Exception as exc:  # noqa: BLE001
        return {"ok": False, "error": str(exc)}


def set_wallpaper(path: str) -> dict:
    try:
        p = Path((path or "").strip())
        if not p.is_file():
            return {"ok": False, "error": "Fichier introuvable"}
        if p.suffix.lower() not in (".bmp", ".jpg", ".jpeg", ".png"):
            return {"ok": False, "error": "Formats : bmp/jpg/png"}
        ok = ctypes.windll.user32.SystemParametersInfoW(20, 0, str(p), 3)
        if not ok:
            return {"ok": False, "error": "SystemParametersInfo a échoué"}
        hist_path = history_path()
        hist_path.parent.mkdir(parents=True, exist_ok=True)
        hist: list[Any] = []
        if hist_path.is_file():
            try:
                loaded = json.loads(hist_path.read_text(encoding="utf-8-sig"))
                hist = loaded if isinstance(loaded, list) else loaded.get("history") or []
            except (OSError, json.JSONDecodeError):
                hist = []
        entry = {"path": str(p), "at": datetime.now().isoformat(timespec="seconds")}
        hist = [entry] + [h for h in hist if h.get("path") != str(p)]
        hist_path.write_text(json.dumps(hist[:30], ensure_ascii=False, indent=2), encoding="utf-8")
        return {"ok": True, "path": str(p), "history": hist[:30]}
    except Exception as exc:  # noqa: BLE001
        return {"ok": False, "error": str(exc)}
