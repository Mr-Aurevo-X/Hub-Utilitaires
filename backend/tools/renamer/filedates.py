# Copyright (c) 2026 Mr-Aurevo-X. All rights reserved.
# SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0
# Author: Mr-Aurevo-X | https://github.com/Mr-Aurevo-X

"""FileDates — read / set mtime / atime."""
from __future__ import annotations
import datetime as _dt
import os
from pathlib import Path
from typing import Any

def get_dates(path: str) -> dict[str, Any]:
    try:
        p = Path((path or "").strip())
        if not p.exists():
            return {"ok": False, "error": "Chemin introuvable"}
        st = p.stat()
        def iso(ts: float) -> str:
            return _dt.datetime.fromtimestamp(ts).strftime("%Y-%m-%d %H:%M:%S")
        return {
            "ok": True,
            "path": str(p),
            "created": iso(getattr(st, "st_ctime", st.st_mtime)),
            "modified": iso(st.st_mtime),
            "accessed": iso(st.st_atime),
            "size": st.st_size,
            "isDir": p.is_dir(),
        }
    except Exception as exc:
        return {"ok": False, "error": str(exc)}

def set_dates(path: str, modified: str = "", accessed: str = "") -> dict[str, Any]:
    try:
        p = Path((path or "").strip())
        if not p.exists():
            return {"ok": False, "error": "Chemin introuvable"}
        st = p.stat()
        mtime = st.st_mtime
        atime = st.st_atime
        if (modified or "").strip():
            mtime = _dt.datetime.strptime(modified.strip(), "%Y-%m-%d %H:%M:%S").timestamp()
        if (accessed or "").strip():
            atime = _dt.datetime.strptime(accessed.strip(), "%Y-%m-%d %H:%M:%S").timestamp()
        os.utime(p, (atime, mtime))
        return get_dates(str(p))
    except Exception as exc:
        return {"ok": False, "error": str(exc)}
