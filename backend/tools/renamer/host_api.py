# Copyright (c) 2026 Mr-Aurevo-X. All rights reserved.
# SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0
# Author: Mr-Aurevo-X | https://github.com/Mr-Aurevo-X

"""Renamer host API — adapted for Hub-Utilitaires in-process embed."""
from __future__ import annotations

import sys
from pathlib import Path
from typing import Any

_HOST_DIR = Path(__file__).resolve().parents[2]
if str(_HOST_DIR) not in sys.path:
    sys.path.insert(0, str(_HOST_DIR))

from tools._suite_api import (  # noqa: E402
    ConfirmGateMixin,
    SuiteApiMixin,
    paths_same_parent,
    reject_system_path,
)
from suite_launch import launch_suite_app, resolve_suite_accent, resolve_suite_language  # noqa: E402

import subprocess

import json
import os
import re
import sys
from datetime import datetime
from pathlib import Path
from typing import Any

import webview

_HOST_DIR = Path(__file__).resolve().parent
if str(_HOST_DIR) not in sys.path:
    sys.path.insert(0, str(_HOST_DIR))

from tools.renamer import filedates as mod_dates  # noqa: E402



DEFAULT_ACCENT = "#e03545"
ENV_ACCENT = "MRAUREVOX_ACCENT"
ENV_LANG = "MRAUREVOX_LANG"
_MODES = {"prefix_suffix", "replace", "regex", "date_prefix", "numbering"}
_N_TOKEN = re.compile(r"\{n(?::(\d+)d)?\}")











def _list_files(folder: Path) -> list[Path]:
    files: list[Path] = []
    try:
        for entry in folder.iterdir():
            try:
                if entry.is_file():
                    files.append(entry)
            except OSError:
                continue
    except OSError:
        return []
    files.sort(key=lambda p: p.name.lower())
    return files


def _apply_numbering(template: str, index: int) -> str:
    """Replace {n} / {n:03d} in template; if none present, append _{n:03d} before extension."""
    text = template or ""
    if not _N_TOKEN.search(text):
        # Insert before last extension if present
        p = Path(text)
        if p.suffix and text.endswith(p.suffix):
            text = f"{text[: -len(p.suffix)]}_{{n:03d}}{p.suffix}"
        else:
            text = f"{text}_{{n:03d}}" if text else "{n:03d}"

    def repl(m: re.Match[str]) -> str:
        width = m.group(1)
        if width:
            return f"{index:0{int(width)}d}"
        return str(index)

    return _N_TOKEN.sub(repl, text)


def _new_name(
    path: Path,
    mode: str,
    pattern: str,
    replacement: str,
    prefix: str,
    suffix: str,
    index: int = 1,
) -> str | None:
    name = path.name
    stem = path.stem
    ext = path.suffix
    if mode == "prefix_suffix":
        return f"{prefix}{stem}{suffix}{ext}"
    if mode == "replace":
        if not pattern:
            return name
        return name.replace(pattern, replacement)
    if mode == "regex":
        if not pattern:
            return name
        try:
            return re.sub(pattern, replacement, name)
        except re.error:
            return None
    if mode == "date_prefix":
        try:
            mtime = datetime.fromtimestamp(path.stat().st_mtime)
        except OSError:
            return None
        stamp = mtime.strftime("%Y-%m-%d_")
        if name.startswith(stamp):
            return name
        return f"{stamp}{name}"
    if mode == "numbering":
        # pattern is the template; default uses stem + {n}
        template = (pattern or "").strip() or f"{stem}_{{n:03d}}{ext}"
        # If template has no extension but original does, keep original ext when not in template
        result = _apply_numbering(template, index)
        if ext and not Path(result).suffix:
            result = f"{result}{ext}"
        return result
    return None


class RenamerHostApi(ConfirmGateMixin, SuiteApiMixin):
    ACTIONS = ("apply_rename", "undo_last_rename")

    def __init__(self, gate=None) -> None:
        self._window: Any = None
        # Last successful batch: list of {src, dst} where src=original, dst=new path
        self._last_batch: list[dict[str, str]] = []
        self._confirm = gate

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

    def get_file_dates(self, path: str) -> dict:
        return mod_dates.get_dates(path)

    def set_file_dates(self, path: str, modified: str = "", accessed: str = "") -> dict:
        return mod_dates.set_dates(path, modified, accessed)

    def hub_module_status(self) -> dict:
        return {"ok": True, "modules": {"filedates": True}}



    def open_suite_app(self, name: str) -> dict:
        return launch_suite_app(name)



    def pick_folder(self) -> dict:
        if self._window is None or not hasattr(self._window, "create_file_dialog"):
            return {"ok": False, "error": "Dialogue dossier indisponible"}
        try:
            result = self._window.create_file_dialog(
                webview.FOLDER_DIALOG,
                allow_multiple=False,
            )
            if not result:
                return {"ok": True, "path": None}
            path = result[0] if isinstance(result, (list, tuple)) else result
            return {"ok": True, "path": str(path)}
        except Exception as exc:
            return {"ok": False, "error": str(exc)}

    def preview_rename(
        self,
        folder: str,
        mode: str,
        pattern: str = "",
        replacement: str = "",
        prefix: str = "",
        suffix: str = "",
        start_index: int = 1,
    ) -> dict:
        try:
            mode_n = (mode or "").strip().lower()
            if mode_n not in _MODES:
                return {"ok": False, "error": f"Mode inconnu: {mode}"}
            root = Path(folder or "")
            if not root.is_dir():
                return {"ok": False, "error": "Dossier introuvable"}
            pattern = pattern or ""
            replacement = replacement or ""
            prefix = prefix or ""
            suffix = suffix or ""
            try:
                start = int(start_index)
            except (TypeError, ValueError):
                start = 1
            if start < 0:
                start = 0
            if mode_n == "regex" and pattern:
                try:
                    re.compile(pattern)
                except re.error as exc:
                    return {"ok": False, "error": f"Regex invalide: {exc}"}

            ops: list[dict[str, Any]] = []
            planned: set[str] = set()
            files = _list_files(root)
            for i, src in enumerate(files, start=start):
                new_name = _new_name(
                    src, mode_n, pattern, replacement, prefix, suffix, index=i
                )
                if new_name is None:
                    return {"ok": False, "error": "Échec du calcul du nom"}
                if not new_name or new_name in (".", "..") or "/" in new_name or "\\" in new_name:
                    ops.append(
                        {
                            "src": str(src),
                            "dst": str(src),
                            "oldName": src.name,
                            "newName": src.name,
                            "changed": False,
                            "skip": True,
                            "reason": "Nom invalide",
                        }
                    )
                    continue
                dst = src.with_name(new_name)
                changed = dst.resolve() != src.resolve() and new_name != src.name
                reason = ""
                skip = False
                if not changed:
                    reason = "Inchangé"
                elif new_name.lower() in planned:
                    skip = True
                    reason = "Collision (aperçu)"
                elif dst.exists() and dst.resolve() != src.resolve():
                    skip = True
                    reason = "Cible existe"
                else:
                    planned.add(new_name.lower())
                ops.append(
                    {
                        "src": str(src),
                        "dst": str(dst),
                        "oldName": src.name,
                        "newName": new_name,
                        "changed": changed,
                        "skip": skip,
                        "reason": reason,
                    }
                )
            applicable = [o for o in ops if o["changed"] and not o["skip"]]
            return {
                "ok": True,
                "folder": str(root),
                "mode": mode_n,
                "ops": ops,
                "count": len(ops),
                "applicable": len(applicable),
            }
        except Exception as exc:
            return {"ok": False, "error": str(exc)}

    def apply_rename(
        self, ops: list | None = None, dry_run: bool = False, token: str | None = None
    ) -> dict:
        try:
            items = ops or []
            if not isinstance(items, list):
                return {"ok": False, "error": "ops doit être une liste"}
            payload = {
                "count": len(items),
                "dry_run": bool(dry_run),
                "ops": [
                    {"src": str(o.get("src") or ""), "dst": str(o.get("dst") or "")}
                    for o in items
                    if isinstance(o, dict)
                ][:200],
            }
            if not dry_run:
                denied = self._consume("apply_rename", payload, token)
                if denied is not None:
                    return denied
            renamed = 0
            skipped = 0
            errors: list[str] = []
            results: list[dict[str, Any]] = []
            batch: list[dict[str, str]] = []
            for raw in items:
                if not isinstance(raw, dict):
                    skipped += 1
                    continue
                src_s = str(raw.get("src") or "")
                dst_s = str(raw.get("dst") or "")
                src = Path(src_s)
                dst = Path(dst_s)
                if not src_s or not dst_s:
                    skipped += 1
                    results.append({"src": src_s, "dst": dst_s, "ok": False, "reason": "Chemin vide"})
                    continue
                if not src.is_file():
                    skipped += 1
                    results.append(
                        {
                            "src": src_s,
                            "dst": dst_s,
                            "ok": False,
                            "reason": "Pas un fichier (dossier ignoré)",
                        }
                    )
                    continue
                blocked = reject_system_path(src) or reject_system_path(dst)
                if blocked:
                    skipped += 1
                    results.append({"src": src_s, "dst": dst_s, "ok": False, "reason": blocked})
                    continue
                if not paths_same_parent(src, dst):
                    skipped += 1
                    results.append(
                        {
                            "src": src_s,
                            "dst": dst_s,
                            "ok": False,
                            "reason": "Rename hors dossier source refuse",
                        }
                    )
                    continue
                if src.resolve() == dst.resolve() or src.name == dst.name:
                    skipped += 1
                    results.append({"src": src_s, "dst": dst_s, "ok": False, "reason": "Inchangé"})
                    continue
                if dst.exists():
                    skipped += 1
                    results.append({"src": src_s, "dst": dst_s, "ok": False, "reason": "Collision"})
                    continue
                if dry_run:
                    renamed += 1
                    results.append({"src": src_s, "dst": dst_s, "ok": True, "reason": "dry-run"})
                    continue
                try:
                    src.rename(dst)
                    renamed += 1
                    batch.append({"src": dst_s, "dst": src_s, "from": src_s, "to": dst_s})
                    results.append({"src": src_s, "dst": dst_s, "ok": True, "reason": "renamed"})
                except OSError as exc:
                    errors.append(f"{src.name}: {exc}")
                    results.append({"src": src_s, "dst": dst_s, "ok": False, "reason": str(exc)})
            if not dry_run and batch:
                self._last_batch = batch
            return {
                "ok": True,
                "dryRun": bool(dry_run),
                "renamed": renamed,
                "skipped": skipped,
                "errors": errors,
                "results": results,
                "canUndo": bool(self._last_batch),
            }
        except Exception as exc:
            return {"ok": False, "error": str(exc)}

    def undo_last_rename(self, token: str | None = None) -> dict:
        """Undo last apply_rename batch (rename new → original)."""
        batch = list(self._last_batch or [])
        if not batch:
            return {"ok": False, "error": "Aucun lot a annuler"}
        denied = self._consume("undo_last_rename", {}, token)
        if denied is not None:
            return denied
        restored = 0
        errors: list[str] = []
        for pair in reversed(batch):
            current = Path(str(pair.get("to") or pair.get("src") or ""))
            original = Path(str(pair.get("from") or pair.get("dst") or ""))
            if not current.is_file():
                errors.append(f"Introuvable: {current.name}")
                continue
            if original.exists() and original.resolve() != current.resolve():
                errors.append(f"Collision: {original.name}")
                continue
            if not paths_same_parent(current, original):
                errors.append(f"Hors dossier: {current.name}")
                continue
            try:
                current.rename(original)
                restored += 1
            except OSError as exc:
                errors.append(f"{current.name}: {exc}")
        self._last_batch = []
        return {
            "ok": True,
            "restored": restored,
            "errors": errors,
            "canUndo": False,
        }

    def can_undo(self) -> dict:
        return {"ok": True, "canUndo": bool(self._last_batch)}

    def open_dedicated(self) -> dict:
        return launch_suite_app("Renamer")
