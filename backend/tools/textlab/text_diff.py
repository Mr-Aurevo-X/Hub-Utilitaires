# Copyright (c) 2026 Mr-Aurevo-X. All rights reserved.
# SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0
# Author: Mr-Aurevo-X | https://github.com/Mr-Aurevo-X

"""TextDiff logic — unified diff via difflib."""
from __future__ import annotations

import difflib
from typing import Any


def diff_texts(a: str, b: str, context: int = 3) -> dict[str, Any]:
    try:
        left = (a or "").splitlines()
        right = (b or "").splitlines()
        context = max(0, min(int(context or 3), 20))
        diff = list(
            difflib.unified_diff(left, right, fromfile="A", tofile="B", lineterm="", n=context)
        )
        ratio = difflib.SequenceMatcher(None, a or "", b or "").ratio()
        return {
            "ok": True,
            "diff": "\n".join(diff) if diff else "(identical)",
            "ratio": round(ratio, 4),
            "lines": len(diff),
        }
    except Exception as exc:
        return {"ok": False, "error": str(exc)}
