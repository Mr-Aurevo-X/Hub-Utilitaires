# SPDX-License-Identifier: GPL-3.0-or-later
# Copyright (C) 2026 Mr-Aurevo-X

"""Serious actions of this Hub: each one also needs a Yes in a Windows box (native_confirm.py).

Only the actions of ``DESCRIBERS`` show the box; the others keep the page's question alone.
"""
from __future__ import annotations

from typing import Any

import test_build
from native_confirm import NativeConfirmGate, Request
from security import sanitize_domains
from suite_launch import resolve_suite_language
from tools.focusblock import service as focusblock
from window_chrome import window_hwnd


def _say(fr: str, en: str) -> str:
    return en if resolve_suite_language() == "en" else fr


def _enable_block(_payload: Any) -> Request | None:
    domains, _rejected = sanitize_domains(list(focusblock.load_cfg().get("domains") or []), max_count=50)
    if not domains:  # refused by enable_block: nothing to confirm
        return None
    return Request(
        _say(
            "Bloquer ces sites dans le fichier hosts de Windows ?",
            "Block these sites in the Windows hosts file?",
        ),
        tuple(domains),
    )


def _disable_block(_payload: Any) -> Request:
    return Request(_say(
        "Débloquer les sites dans le fichier hosts de Windows ?",
        "Unblock the sites in the Windows hosts file?",
    ))


def _delete_shortcut(payload: Any) -> Request:
    return Request(_say("Supprimer ce raccourci ?", "Delete this shortcut?"), (payload["path"],))


DESCRIBERS = {
    "enable_block": _enable_block,
    "disable_block": _disable_block,
    "delete_shortcut": _delete_shortcut,
}


def gate(api: Any) -> NativeConfirmGate:
    """``api`` holds the pywebview window (``_window``) that owns the box."""
    return NativeConfirmGate(
        DESCRIBERS,
        title=test_build.label("PC Command | Utilities"),
        language=resolve_suite_language,
        owner=lambda: window_hwnd(getattr(api, "_window", None)),
        ttl_seconds=90.0,
    )
