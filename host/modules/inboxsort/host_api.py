"""InboxSort host API — adapted for Hub-Utilitaires in-process embed."""
from __future__ import annotations

import sys
from pathlib import Path
from typing import Any

_HOST_DIR = Path(__file__).resolve().parents[2]
if str(_HOST_DIR) not in sys.path:
    sys.path.insert(0, str(_HOST_DIR))

from modules._suite_api import SuiteApiMixin  # noqa: E402
from suite_launch import launch_suite_app, resolve_suite_accent, resolve_suite_language  # noqa: E402


import os
import subprocess

try:
    import webview
except ImportError:  # pragma: no cover
    webview = None  # type: ignore

from modules.inboxsort import engine  # noqa: E402
from modules.inboxsort import store  # noqa: E402


class InboxSortHostApi(SuiteApiMixin):
    APP_NAME = "InboxSort"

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

    def preview_sort(self, source_ids: list | None = None) -> dict:
        try:
            plan = engine.build_plan(source_ids=source_ids)
            self._preview_items = list(plan.get("items") or [])
            plan["canUndo"] = store.can_undo()
            return plan
        except Exception as exc:
            return {"ok": False, "error": str(exc)}

    def apply_sort(self, items: list | None = None, dry_run: bool = False) -> dict:
        try:
            ops = items if items is not None else self._preview_items
            if not ops:
                return {
                    "ok": False,
                    "error": "Aucun apercu a appliquer — lancez Apercu d'abord",
                    "canUndo": store.can_undo(),
                }
            result = engine.execute_plan(ops, dry_run=bool(dry_run))
            if not dry_run and result.get("ok"):
                self._preview_items = []
            return result
        except Exception as exc:
            return {"ok": False, "error": str(exc), "canUndo": store.can_undo()}

    def undo_last(self) -> dict:
        try:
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
