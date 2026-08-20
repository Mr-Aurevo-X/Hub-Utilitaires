# Copyright (c) 2026 Mr-Aurevo-X. All rights reserved.
# SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0
# Author: Mr-Aurevo-X | https://github.com/Mr-Aurevo-X

"""Shared suite helpers for Hub-Utilitaires nested host APIs."""
from __future__ import annotations

import ctypes
from pathlib import Path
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


class ConfirmGateMixin:
    """prepare_action / consume for nested UtilKit host APIs."""

    ACTIONS: tuple[str, ...] = ()
    _confirm: Any = None

    def prepare_action(self, action: str, payload: dict | None = None) -> dict:
        if self._confirm is None:
            return {"ok": False, "error": "ConfirmGate indisponible", "token": None}
        act = str(action or "").strip()
        if act not in self.ACTIONS:
            return {"ok": False, "error": f"action inconnue: {act}", "token": None}
        try:
            return {"ok": True, "token": self._confirm.prepare(act, payload or {})}
        except ValueError as exc:
            return {"ok": False, "error": str(exc), "token": None}

    def _consume(self, action: str, payload: dict | None, token: str | None) -> dict | None:
        if self._confirm is None:
            return {"ok": False, "error": "ConfirmGate indisponible", "need_confirm": True}
        if not token:
            return {
                "ok": False,
                "error": "Confirmation requise",
                "need_confirm": True,
            }
        if not self._confirm.consume(str(token or ""), action, payload or {}):
            return {"ok": False, "error": "Jeton de confirmation invalide ou expire"}
        return None


def paths_same_parent(src: Path, dst: Path) -> bool:
    """True when rename stays in the same directory (basename change only)."""
    try:
        return src.resolve().parent == dst.resolve().parent
    except (OSError, RuntimeError):
        return False


def reject_system_path(path: Path) -> str | None:
    """Return error string if path is under Windows / Program Files."""
    try:
        from security import is_blocked_system_path
    except ImportError:
        return None
    try:
        if is_blocked_system_path(path):
            return "Chemin systeme bloque"
    except Exception:
        return "Chemin invalide"
    return None
