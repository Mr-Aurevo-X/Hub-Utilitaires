# Copyright (c) 2026 Mr-Aurevo-X. All rights reserved.
# SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0
# Author: Mr-Aurevo-X | https://github.com/Mr-Aurevo-X

"""ShellKit — local shell shortcuts (SendTo / God Mode)."""
from __future__ import annotations

import os
import subprocess
from pathlib import Path
from typing import Any

HUB_TOOLS = [
    {
        "id": "ContextMenu",
        "label": "SendTo / menu contextuel",
        "desc": "Ouvre le dossier SendTo (raccourcis clic droit)",
    },
    {
        "id": "GodModeLite",
        "label": "God Mode",
        "desc": "Panneau God Mode Windows (tous les réglages)",
    },
]

_ALLOWED = {t["id"] for t in HUB_TOOLS}
_CREATE_NO_WINDOW = getattr(subprocess, "CREATE_NO_WINDOW", 0)


def list_tools() -> dict[str, Any]:
    rows = [
        {
            "id": item["id"],
            "label": item["label"],
            "desc": item["desc"],
            "available": True,
        }
        for item in HUB_TOOLS
    ]
    return {"ok": True, "tools": rows, "count": len(rows)}


def open_tool(name: str = "") -> dict[str, Any]:
    name = (name or "").strip()
    if name not in _ALLOWED:
        return {"ok": False, "error": "Outil non autorisé"}
    try:
        if name in ("GodModeLite", "GodMode"):
            target = "shell:::{ED7BA470-8E54-465E-825C-99712043E01C}"
            subprocess.Popen(["explorer", target], shell=False, creationflags=_CREATE_NO_WINDOW)
            return {"ok": True, "path": target, "id": "GodModeLite"}
        if name == "ContextMenu":
            sendto = Path(os.environ.get("APPDATA") or "") / "Microsoft" / "Windows" / "SendTo"
            if sendto.is_dir():
                subprocess.Popen(
                    ["explorer", str(sendto)],
                    shell=False,
                    creationflags=_CREATE_NO_WINDOW,
                )
                return {"ok": True, "path": str(sendto), "id": "ContextMenu"}
            subprocess.Popen(
                ["explorer", "shell:sendto"],
                shell=False,
                creationflags=_CREATE_NO_WINDOW,
            )
            return {"ok": True, "path": "shell:sendto", "id": "ContextMenu"}
        return {"ok": False, "error": "Outil non implémenté"}
    except OSError as exc:
        return {"ok": False, "error": str(exc)}
