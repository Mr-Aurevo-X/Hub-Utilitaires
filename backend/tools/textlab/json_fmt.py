# Copyright (c) 2026 Mr-Aurevo-X. All rights reserved.
# SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0
# Author: Mr-Aurevo-X | https://github.com/Mr-Aurevo-X

"""JsonFmt logic — pretty / minify / validate."""
from __future__ import annotations

import json
from typing import Any


def pretty(text: str, indent: int = 2) -> dict[str, Any]:
    try:
        obj = json.loads(text or "")
        indent = max(0, min(int(indent or 2), 8))
        return {
            "ok": True,
            "text": json.dumps(obj, ensure_ascii=False, indent=indent),
            "valid": True,
        }
    except Exception as exc:
        return {"ok": False, "error": str(exc), "valid": False}


def minify(text: str) -> dict[str, Any]:
    try:
        obj = json.loads(text or "")
        return {
            "ok": True,
            "text": json.dumps(obj, ensure_ascii=False, separators=(",", ":")),
            "valid": True,
        }
    except Exception as exc:
        return {"ok": False, "error": str(exc), "valid": False}


def validate(text: str) -> dict[str, Any]:
    try:
        json.loads(text or "")
        return {"ok": True, "valid": True}
    except Exception as exc:
        return {"ok": False, "valid": False, "error": str(exc)}


def format_json(text: str, mode: str = "pretty", indent: int = 2) -> dict[str, Any]:
    kind = (mode or "pretty").strip().lower()
    if kind == "minify":
        return minify(text)
    if kind == "validate":
        return validate(text)
    return pretty(text, indent=indent)
