# Copyright (c) 2026 Mr-Aurevo-X. All rights reserved.
# SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0
# Author: Mr-Aurevo-X | https://github.com/Mr-Aurevo-X

"""LinkKit host API — adapted for Hub-Utilitaires in-process embed."""
from __future__ import annotations

import sys
from pathlib import Path
from typing import Any

_HOST_DIR = Path(__file__).resolve().parents[2]
if str(_HOST_DIR) not in sys.path:
    sys.path.insert(0, str(_HOST_DIR))

from tools._suite_api import ConfirmGateMixin, SuiteApiMixin, reject_system_path  # noqa: E402
from suite_launch import launch_suite_app, resolve_suite_accent, resolve_suite_language  # noqa: E402


from tools.linkkit import link_maker as mod_link_maker  # noqa: E402
from tools.linkkit import shortcut_fix as mod_shortcut_fix  # noqa: E402


class LinkKitHostApi(ConfirmGateMixin, SuiteApiMixin):
    APP_NAME = "LinkKit"
    ACTIONS = ("delete_shortcut", "create_lnk", "create_junction", "create_symlink")

    def __init__(self, gate=None) -> None:
        self._window: Any = None
        self._confirm = gate

    def scan_broken(self) -> dict:
        return mod_shortcut_fix.scan_broken()

    def delete_shortcut(self, path: str, token: str | None = None) -> dict:
        raw = str(path or "").strip()
        p = Path(raw)
        blocked = reject_system_path(p) if raw else "Chemin vide"
        if blocked:
            return {"ok": False, "error": blocked}
        if p.suffix.lower() != ".lnk":
            return {"ok": False, "error": "Fichier .lnk invalide"}
        payload = {"path": raw}
        denied = self._consume("delete_shortcut", payload, token)
        if denied is not None:
            return denied
        return mod_shortcut_fix.delete_shortcut(path)

    def path_exists(self, path: str) -> dict:
        return mod_link_maker.path_exists(path)

    def create_lnk(
        self,
        link_path: str,
        target: str,
        arguments: str = "",
        workdir: str = "",
        token: str | None = None,
    ) -> dict:
        payload = {
            "link_path": str(link_path or ""),
            "target": str(target or ""),
            "arguments": str(arguments or ""),
            "workdir": str(workdir or ""),
        }
        denied = self._consume("create_lnk", payload, token)
        if denied is not None:
            return denied
        return mod_link_maker.create_lnk(link_path, target, arguments, workdir)

    def create_junction(self, link_path: str, target: str, token: str | None = None) -> dict:
        payload = {"link_path": str(link_path or ""), "target": str(target or "")}
        denied = self._consume("create_junction", payload, token)
        if denied is not None:
            return denied
        return mod_link_maker.create_junction(link_path, target)

    def create_symlink(
        self, link_path: str, target: str, is_dir: bool = False, token: str | None = None
    ) -> dict:
        payload = {
            "link_path": str(link_path or ""),
            "target": str(target or ""),
            "is_dir": bool(is_dir),
        }
        denied = self._consume("create_symlink", payload, token)
        if denied is not None:
            return denied
        return mod_link_maker.create_symlink(link_path, target, is_dir)

    def open_dedicated(self) -> dict:
        return launch_suite_app("LinkKit")
