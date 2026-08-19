# Copyright (c) 2026 Mr-Aurevo-X. All rights reserved.
# SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0
# Author: Mr-Aurevo-X | https://github.com/Mr-Aurevo-X

"""FontManager — list system/user font files."""
from __future__ import annotations

import os
from pathlib import Path


def list_fonts(limit: int = 400) -> dict:
    try:
        folders = [
            Path(os.environ.get("WINDIR", r"C:\Windows")) / "Fonts",
            Path(os.environ.get("LOCALAPPDATA", "")) / "Microsoft" / "Windows" / "Fonts",
        ]
        rows = []
        for folder in folders:
            if not folder.is_dir():
                continue
            for p in folder.iterdir():
                if not p.is_file():
                    continue
                if p.suffix.lower() not in (".ttf", ".otf", ".ttc", ".fon", ".woff", ".woff2"):
                    continue
                try:
                    size = p.stat().st_size
                except OSError:
                    size = 0
                rows.append(
                    {
                        "name": p.name,
                        "path": str(p),
                        "folder": str(folder),
                        "sizeKb": round(size / 1024, 1),
                        "ext": p.suffix.lower(),
                    }
                )
                if len(rows) >= max(50, min(2000, int(limit or 400))):
                    break
            if len(rows) >= max(50, min(2000, int(limit or 400))):
                break
        rows.sort(key=lambda r: r["name"].lower())
        return {"ok": True, "fonts": rows, "count": len(rows)}
    except Exception as exc:  # noqa: BLE001
        return {"ok": False, "error": str(exc), "fonts": []}
