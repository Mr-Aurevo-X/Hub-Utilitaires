# Copyright (c) 2026 Mr-Aurevo-X. All rights reserved.
# SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0
# Author: Mr-Aurevo-X | https://github.com/Mr-Aurevo-X

"""Config + undo journal under LocalAppData."""
from __future__ import annotations

import json
import os
import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import Any


APP_DIR_NAME = "InboxSort"


def data_dir() -> Path:
    local = os.environ.get("LOCALAPPDATA") or str(Path.home() / "AppData" / "Local")
    path = Path(local) / "Mr-Aurevo-X" / APP_DIR_NAME
    path.mkdir(parents=True, exist_ok=True)
    return path


def config_path() -> Path:
    return data_dir() / "config.json"


def journal_path() -> Path:
    return data_dir() / "journal.json"


def default_config() -> dict[str, Any]:
    home = "%USERPROFILE%"
    return {
        "version": 1,
        "sources": [
            {
                "id": "downloads",
                "path": f"{home}\\Downloads",
                "enabled": True,
                "includeSubfolders": False,
            },
            {
                "id": "desktop",
                "path": f"{home}\\Desktop",
                "enabled": False,
                "includeSubfolders": False,
            },
            {
                "id": "screenshots",
                "path": f"{home}\\Pictures\\Screenshots",
                "enabled": False,
                "includeSubfolders": False,
            },
        ],
        "rules": [
            {
                "id": "r-docs",
                "name": "Documents",
                "enabled": True,
                "priority": 10,
                "match": {
                    "extensions": [".pdf", ".doc", ".docx", ".odt", ".txt"],
                },
                "action": {
                    "type": "move",
                    "dest": f"{home}\\Documents\\InboxSort",
                },
            },
            {
                "id": "r-images",
                "name": "Images",
                "enabled": True,
                "priority": 20,
                "match": {
                    "extensions": [
                        ".jpg",
                        ".jpeg",
                        ".png",
                        ".webp",
                        ".gif",
                        ".bmp",
                        ".heic",
                    ],
                },
                "action": {
                    "type": "move",
                    "dest": f"{home}\\Pictures\\InboxSort",
                },
            },
            {
                "id": "r-archives",
                "name": "Archives",
                "enabled": True,
                "priority": 30,
                "match": {
                    "extensions": [".zip", ".7z", ".rar", ".tar", ".gz"],
                },
                "action": {
                    "type": "move",
                    "dest": f"{home}\\Downloads\\_Archive",
                },
            },
            {
                "id": "r-old-installers",
                "name": "Installers > 14j",
                "enabled": True,
                "priority": 40,
                "match": {
                    "extensions": [".exe", ".msi"],
                    "olderThanDays": 14,
                },
                "action": {
                    "type": "move",
                    "dest": f"{home}\\Downloads\\_Archive\\Installers",
                },
            },
            {
                "id": "r-videos",
                "name": "Videos",
                "enabled": True,
                "priority": 50,
                "match": {
                    "extensions": [".mp4", ".mkv", ".webm", ".mov"],
                },
                "action": {
                    "type": "move",
                    "dest": f"{home}\\Videos\\InboxSort",
                },
            },
        ],
        "options": {
            "onCollision": "rename",
            "createDest": True,
            "skipHidden": True,
            "skipInUse": True,
        },
    }


def _normalize_config(raw: dict[str, Any] | None) -> dict[str, Any]:
    base = default_config()
    if not isinstance(raw, dict):
        return base
    out = dict(base)
    out["version"] = int(raw.get("version") or 1)
    if isinstance(raw.get("sources"), list) and raw["sources"]:
        out["sources"] = raw["sources"]
    if isinstance(raw.get("rules"), list) and raw["rules"]:
        out["rules"] = raw["rules"]
    if isinstance(raw.get("options"), dict):
        opts = dict(base["options"])
        opts.update({k: raw["options"][k] for k in raw["options"]})
        out["options"] = opts
    # Ensure rule ids
    for rule in out["rules"]:
        if not rule.get("id"):
            rule["id"] = f"r-{uuid.uuid4().hex[:8]}"
    for src in out["sources"]:
        if not src.get("id"):
            src["id"] = f"s-{uuid.uuid4().hex[:8]}"
    return out


def load_config() -> dict[str, Any]:
    path = config_path()
    if not path.is_file():
        cfg = default_config()
        save_config(cfg)
        return cfg
    try:
        raw = json.loads(path.read_text(encoding="utf-8-sig"))
    except (OSError, json.JSONDecodeError, TypeError):
        cfg = default_config()
        save_config(cfg)
        return cfg
    return _normalize_config(raw)


def save_config(cfg: dict[str, Any]) -> dict[str, Any]:
    normalized = _normalize_config(cfg)
    path = config_path()
    path.write_text(
        json.dumps(normalized, ensure_ascii=False, indent=2),
        encoding="utf-8",
    )
    return normalized


def load_journal() -> dict[str, Any] | None:
    path = journal_path()
    if not path.is_file():
        return None
    try:
        data = json.loads(path.read_text(encoding="utf-8-sig"))
    except (OSError, json.JSONDecodeError, TypeError):
        return None
    if not isinstance(data, dict) or not isinstance(data.get("ops"), list):
        return None
    return data


def save_journal(ops: list[dict[str, str]]) -> None:
    payload = {
        "at": datetime.now(timezone.utc).isoformat(),
        "ops": ops,
    }
    journal_path().write_text(
        json.dumps(payload, ensure_ascii=False, indent=2),
        encoding="utf-8",
    )


def clear_journal() -> None:
    path = journal_path()
    try:
        if path.is_file():
            path.unlink()
    except OSError:
        pass


def can_undo() -> bool:
    journal = load_journal()
    return bool(journal and journal.get("ops"))
