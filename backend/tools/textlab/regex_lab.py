# Copyright (C) 2026 Mr-Aurevo-X
# SPDX-License-Identifier: GPL-3.0-or-later

"""RegexLab logic — Python re.finditer tester."""
from __future__ import annotations

import re
from typing import Any


def test_regex(pattern: str, text: str, flags: str = "") -> dict[str, Any]:
    try:
        flags_val = 0
        fl = (flags or "").lower()
        if "i" in fl:
            flags_val |= re.IGNORECASE
        if "m" in fl:
            flags_val |= re.MULTILINE
        if "s" in fl:
            flags_val |= re.DOTALL
        rx = re.compile(pattern or "", flags_val)
        matches: list[dict[str, Any]] = []
        for m in rx.finditer(text or ""):
            matches.append(
                {
                    "start": m.start(),
                    "end": m.end(),
                    "match": m.group(0),
                    "groups": list(m.groups()),
                }
            )
            if len(matches) >= 200:
                break
        return {"ok": True, "matches": matches, "count": len(matches)}
    except Exception as exc:
        return {"ok": False, "error": str(exc)}
