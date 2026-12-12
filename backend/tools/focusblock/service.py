# Copyright (C) 2026 Mr-Aurevo-X
# SPDX-License-Identifier: GPL-3.0-or-later

"""FocusBlock hosts-file block helpers (Hub-Utilitaires Couche B)."""
from __future__ import annotations

import json
import re
import subprocess
from pathlib import Path
from typing import Any
import hub_data
from security import system32, system_exe

CREATE_NO_WINDOW = getattr(subprocess, "CREATE_NO_WINDOW", 0)

MARK_B = "# Mr-Aurevo-X FocusBlock BEGIN"
MARK_E = "# Mr-Aurevo-X FocusBlock END"
# Asked from Windows: SystemRoot comes from the user's environment, and this module is loaded
# before the Hub resets it (an admin write of "hosts" where the user chooses).
HOSTS = Path(system32()) / "drivers" / "etc" / "hosts"


def _local_appdata() -> Path:
    """The Hub's data folder (protected when elevated, see hub_data)."""
    return hub_data.data_root()


def cfg_path() -> Path:
    p = _local_appdata() / "FocusBlock"
    p.mkdir(parents=True, exist_ok=True)
    return p / "config.json"


def load_cfg() -> dict[str, Any]:
    path = cfg_path()
    if not path.is_file():
        return {
            "workMin": 25,
            "breakMin": 5,
            "domains": ["twitter.com", "www.twitter.com", "youtube.com", "www.youtube.com"],
        }
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except Exception:
        return {"workMin": 25, "breakMin": 5, "domains": []}


def save_cfg(cfg: dict[str, Any]) -> None:
    cfg_path().write_text(json.dumps(cfg, indent=2), encoding="utf-8")


def is_blocked() -> bool:
    try:
        return MARK_B in HOSTS.read_text(encoding="utf-8", errors="ignore")
    except OSError:
        return False


def enable_block(domains: list[str]) -> dict[str, Any]:
    if not domains:
        return {"ok": False, "error": "no valid domains"}
    try:
        text = HOSTS.read_text(encoding="utf-8", errors="ignore")
    except OSError as exc:
        return {"ok": False, "error": str(exc)}
    bak = _local_appdata() / "FocusBlock" / "hosts.bak"
    bak.parent.mkdir(parents=True, exist_ok=True)
    if not bak.is_file():
        bak.write_text(text, encoding="utf-8")
    text = re.sub(re.escape(MARK_B) + r".*?" + re.escape(MARK_E) + r"\n?", "", text, flags=re.S)
    block = [MARK_B] + [f"127.0.0.1 {d}" for d in domains] + [f"::1 {d}" for d in domains] + [MARK_E, ""]
    text = text.rstrip() + "\n" + "\n".join(block)
    try:
        HOSTS.write_text(text, encoding="utf-8")
    except OSError as exc:
        return {"ok": False, "error": str(exc) + " (try Elevate)"}
    subprocess.run([system_exe("ipconfig.exe"), "/flushdns"], capture_output=True, creationflags=CREATE_NO_WINDOW)
    return {"ok": True, "blocked": True, "count": len(domains)}


def disable_block() -> dict[str, Any]:
    try:
        text = HOSTS.read_text(encoding="utf-8", errors="ignore")
    except OSError as exc:
        return {"ok": False, "error": str(exc)}
    text2 = re.sub(re.escape(MARK_B) + r".*?" + re.escape(MARK_E) + r"\n?", "", text, flags=re.S)
    try:
        HOSTS.write_text(text2, encoding="utf-8")
    except OSError as exc:
        return {"ok": False, "error": str(exc) + " (try Elevate)"}
    subprocess.run([system_exe("ipconfig.exe"), "/flushdns"], capture_output=True, creationflags=CREATE_NO_WINDOW)
    return {"ok": True, "blocked": False}
