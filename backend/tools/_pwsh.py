# SPDX-License-Identifier: GPL-3.0-or-later
# Copyright (C) 2026 Mr-Aurevo-X

"""Quoting for values placed inside PowerShell -Command scripts."""

from __future__ import annotations

# PowerShell ends a single-quoted string on the ASCII apostrophe AND on the typographic
# quotes U+2018..U+201B. Doubling only "'" lets a file name such as  a’;calc;’.zip  break
# out of the literal and run code. Doubling every one of them keeps the text verbatim.
_PS_QUOTES = ("'", "‘", "’", "‚", "‛")


def ps_escape(value: object) -> str:
    """Escape text for use between single quotes in a PowerShell script."""
    text = str(value if value is not None else "")
    for q in _PS_QUOTES:
        text = text.replace(q, q + q)
    return text
