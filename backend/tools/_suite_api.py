# Copyright (c) 2026 Mr-Aurevo-X. All rights reserved.
# SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0
# Author: Mr-Aurevo-X | https://github.com/Mr-Aurevo-X

"""Shared suite helpers for Hub-Utilitaires nested host APIs."""
from __future__ import annotations

import ctypes
from typing import Any

from suite_launch import resolve_suite_accent, resolve_suite_language


def is_admin() -> bool:
    try:
        return bool(ctypes.windll.shell32.IsUserAnAdmin())
    except Exception:
        return False


class SuiteApiMixin:
    """get_suite_* / is_admin / set_window — expected by embedded UIs via HubApiShim."""

    _window: Any

    def set_window(self, window: Any) -> None:
        self._window = window

    def get_suite_accent(self) -> dict:
        return {"ok": True, "accent": resolve_suite_accent()}

    def get_suite_settings(self) -> dict:
        return {
            "ok": True,
            "accent": resolve_suite_accent(),
            "language": resolve_suite_language(),
        }

    def get_suite_language(self) -> dict:
        return {"ok": True, "language": resolve_suite_language()}

    def is_admin(self) -> dict:
        return {"ok": True, "admin": is_admin()}

    def status(self) -> dict:
        app = getattr(self, "APP_NAME", self.__class__.__name__)
        return {"ok": True, "app": app, "inProcess": True}
