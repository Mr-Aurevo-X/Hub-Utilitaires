# Copyright (c) 2026 Mr-Aurevo-X. All rights reserved.
# SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0
# Author: Mr-Aurevo-X | https://github.com/Mr-Aurevo-X

"""Local settings for Trad-X (%LOCALAPPDATA%/Trad-X/settings.json)."""
from __future__ import annotations

import json
import os
from pathlib import Path
from typing import Any


def settings_dir() -> Path:
    local = os.environ.get("LOCALAPPDATA") or str(Path.home() / "AppData" / "Local")
    path = Path(local) / "Trad-X"
    path.mkdir(parents=True, exist_ok=True)
    return path


def settings_path() -> Path:
    return settings_dir() / "settings.json"


DEFAULTS: dict[str, Any] = {
    "source_lang": "auto",
    "target_lang": "fr",
    "favorites": ["fr", "en", "de", "es", "it", "pt", "nl", "pl"],
    "recent_langs": [],
}


def load_settings() -> dict[str, Any]:
    path = settings_path()
    data = dict(DEFAULTS)
    if path.is_file():
        try:
            loaded = json.loads(path.read_text(encoding="utf-8-sig"))
            if isinstance(loaded, dict):
                data.update(loaded)
        except (OSError, json.JSONDecodeError, TypeError):
            pass
    return data


def save_settings(partial: dict[str, Any]) -> dict[str, Any]:
    data = load_settings()
    for key, value in (partial or {}).items():
        if key in DEFAULTS or key in ("source_lang", "target_lang", "favorites", "recent_langs"):
            data[key] = value
    path = settings_path()
    path.write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8")
    return data


def remember_lang(code: str) -> list[str]:
    if not code or code == "auto":
        return load_settings().get("recent_langs") or []
    data = load_settings()
    recent = [c for c in (data.get("recent_langs") or []) if c != code]
    recent.insert(0, code)
    data["recent_langs"] = recent[:8]
    save_settings({"recent_langs": data["recent_langs"]})
    return data["recent_langs"]
