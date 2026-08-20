# Copyright (c) 2026 Mr-Aurevo-X. All rights reserved.
# SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0
# Author: Mr-Aurevo-X | https://github.com/Mr-Aurevo-X

"""InboxSort host API — adapted for Hub-Utilitaires in-process embed."""
from __future__ import annotations

import sys
from pathlib import Path
from typing import Any

_HOST_DIR = Path(__file__).resolve().parents[2]
if str(_HOST_DIR) not in sys.path:
    sys.path.insert(0, str(_HOST_DIR))

from tools._suite_api import ConfirmGateMixin, SuiteApiMixin, reject_system_path  # noqa: E402
from suite_launch import launch_suite_app, resolve_suite_accent, resolve_suite_language  # noqa: E402


import os
import subprocess

try:
    import webview
except ImportError:  # pragma: no cover
    webview = None  # type: ignore

from tools.inboxsort import engine  # noqa: E402
from tools.inboxsort import store  # noqa: E402


class InboxSortHostApi(ConfirmGateMixin, SuiteApiMixin):
    APP_NAME = "InboxSort"
    ACTIONS = ("apply_sort", "undo_last")

    def __init__(self, gate=None) -> None:
        self._window: Any = None
        self._preview_items: list[dict[str, Any]] = []
        self._confirm = gate

    def get_boot(self) -> dict:
        return {
            "ok": True,
            "accent": resolve_suite_accent(),
            "language": resolve_suite_language(),
            "appName": "InboxSort",
            "dataDir": str(store.data_dir()),
            "canUndo": store.can_undo(),
        }

    def get_config(self) -> dict:
        try:
            return {"ok": True, "config": store.load_config()}
        except Exception as exc:
            return {"ok": False, "error": str(exc)}

    def save_config(self, cfg: dict | None = None) -> dict:
        try:
            saved = store.save_config(cfg or {})
            self._preview_items = []
            return {"ok": True, "config": saved}
        except Exception as exc:
            return {"ok": False, "error": str(exc)}

    def list_sources_status(self) -> dict:
        try:
            return {"ok": True, "sources": engine.sources_status()}
        except Exception as exc:
            return {"ok": False, "error": str(exc)}

    def preview_sort(self, source_ids: list | str | None = None) -> dict:
        """Preview moves. Accepts configured source ids OR a folder path string (UI picker)."""
        try:
            folder_path = None
            ids = source_ids
            # Hub UI historically passed the picked folder path as the first arg.
            if isinstance(source_ids, str):
                raw = source_ids.strip()
                if raw and (":" in raw or "\\" in raw or "/" in raw or raw.startswith("%")):
                    folder_path = raw
                    ids = None
                else:
                    ids = [raw] if raw else None
            plan = engine.build_plan(source_ids=ids, folder_path=folder_path)
            self._preview_items = list(plan.get("items") or [])
            plan["canUndo"] = store.can_undo()
            if plan.get("ok") is None:
                plan["ok"] = True
            return plan
        except Exception as exc:
            return {"ok": False, "error": str(exc)}

    def sort_inbox(self, folder: str = "", token: str | None = None) -> dict:
        """UI alias: apply last preview (folder arg kept for API shape / re-plan if needed)."""
        if folder and str(folder).strip() and not self._preview_items:
            prev = self.preview_sort(str(folder).strip())
            if not prev.get("ok"):
                return prev
        return self.apply_sort(token=token)

    def undo_last_sort(self, token: str | None = None) -> dict:
        return self.undo_last(token=token)

    def apply_sort(
        self, items: list | None = None, dry_run: bool = False, token: str | None = None
    ) -> dict:
        try:
            ops = items if items is not None else self._preview_items
            if not ops:
                return {
                    "ok": False,
                    "error": "Aucun apercu a appliquer — lancez Apercu d'abord",
                    "canUndo": store.can_undo(),
                }
            for raw in ops:
                if not isinstance(raw, dict):
                    continue
                for key in ("src", "dst", "dest", "path"):
                    p = str(raw.get(key) or "").strip()
                    if not p:
                        continue
                    blocked = reject_system_path(Path(p))
                    if blocked:
                        return {"ok": False, "error": blocked, "canUndo": store.can_undo()}
            payload = {"count": len(ops), "dry_run": bool(dry_run)}
            if not dry_run:
                denied = self._consume("apply_sort", payload, token)
                if denied is not None:
                    return denied
            result = engine.execute_plan(ops, dry_run=bool(dry_run))
            if not dry_run and result.get("ok"):
                self._preview_items = []
            return result
        except Exception as exc:
            return {"ok": False, "error": str(exc), "canUndo": store.can_undo()}

    def undo_last(self, token: str | None = None) -> dict:
        try:
            denied = self._consume("undo_last", {}, token)
            if denied is not None:
                return denied
            return engine.undo_last()
        except Exception as exc:
            return {"ok": False, "error": str(exc), "canUndo": store.can_undo()}

    def can_undo(self) -> dict:
        return {"ok": True, "canUndo": store.can_undo()}

    def pick_folder(self) -> dict:
        try:
            if self._window is None or webview is None:
                return {"ok": False, "error": "Fenetre indisponible"}
            result = self._window.create_file_dialog(webview.FOLDER_DIALOG)
            if not result:
                return {"ok": False, "cancelled": True}
            path = result[0] if isinstance(result, (list, tuple)) else result
            return {"ok": True, "path": str(path)}
        except Exception as exc:
            return {"ok": False, "error": str(exc)}

    def open_path(self, path: str | None = None) -> dict:
        target = str(path or "").strip()
        if not target:
            return {"ok": False, "error": "Chemin vide"}
        p = Path(target)
        try:
            if p.is_file():
                subprocess.Popen(["explorer", "/select,", str(p)], shell=False)
            else:
                folder = p if p.is_dir() else p.parent
                if not folder.is_dir():
                    return {"ok": False, "error": "Dossier introuvable"}
                os.startfile(str(folder))
            return {"ok": True}
        except OSError as exc:
            return {"ok": False, "error": str(exc)}

    def launch_suite_app(self, name: str) -> dict:
        return launch_suite_app(name)

    def open_dedicated(self) -> dict:
        return launch_suite_app("InboxSort")
