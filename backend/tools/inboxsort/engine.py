# Copyright (C) 2026 Mr-Aurevo-X
# SPDX-License-Identifier: GPL-3.0-or-later

"""Scan sources, build move plan, execute + undo."""
from __future__ import annotations

import shutil
from pathlib import Path
from typing import Any

from . import rules as rules_mod
from . import store

import unelevated
from security import is_blocked_system_path


def _is_hidden_windows(path: Path) -> bool:
    try:
        import ctypes

        FILE_ATTRIBUTE_HIDDEN = 0x2
        attrs = ctypes.windll.kernel32.GetFileAttributesW(str(path))  # type: ignore[attr-defined]
        if attrs == -1:
            return False
        return bool(attrs & FILE_ATTRIBUTE_HIDDEN)
    except Exception:
        return path.name.startswith(".")


def list_source_files(
    source: dict[str, Any],
    *,
    skip_hidden: bool = True,
) -> list[Path]:
    folder = rules_mod.expand_path(str(source.get("path") or ""))
    if not folder.is_dir():
        return []
    include_sub = bool(source.get("includeSubfolders"))
    files: list[Path] = []
    try:
        iterator = folder.rglob("*") if include_sub else folder.iterdir()
        for entry in iterator:
            try:
                if not entry.is_file():
                    continue
                if skip_hidden and _is_hidden_windows(entry):
                    continue
                files.append(entry)
            except OSError:
                continue
    except OSError:
        return []
    files.sort(key=lambda p: p.name.lower())
    return files


def _protected(path: Path) -> bool:
    """Windows, Program Files and UNC paths are never moved (the hub runs as admin)."""
    return rules_mod.is_unc(path) or is_blocked_system_path(path)


def unique_dest(dest: Path) -> Path:
    if not dest.exists():
        return dest
    stem = dest.stem
    suffix = dest.suffix
    parent = dest.parent
    n = 1
    while True:
        candidate = parent / f"{stem} ({n}){suffix}"
        if not candidate.exists():
            return candidate
        n += 1
        if n > 9999:
            return parent / f"{stem} ({n}){suffix}"


def build_plan(
    config: dict[str, Any] | None = None,
    source_ids: list[str] | None = None,
    folder_path: str | None = None,
) -> dict[str, Any]:
    cfg = config or store.load_config()
    options = cfg.get("options") or {}
    skip_hidden = bool(options.get("skipHidden", True))
    on_collision = str(options.get("onCollision") or "rename").lower()
    enabled_rules = rules_mod.sorted_enabled_rules(cfg.get("rules"))

    id_filter = None
    if source_ids and not isinstance(source_ids, str):
        id_filter = {str(x) for x in source_ids}

    items: list[dict[str, Any]] = []
    skipped: list[dict[str, Any]] = []
    warnings: list[str] = []

    # One-shot folder picked from UI (not necessarily a configured source).
    sources: list[dict[str, Any]]
    if folder_path and str(folder_path).strip():
        sources = [
            {
                "id": "picked",
                "path": str(folder_path).strip(),
                "enabled": True,
                "includeSubfolders": False,
            }
        ]
        id_filter = None
    else:
        sources = list(cfg.get("sources") or [])

    for source in sources:
        if not isinstance(source, dict):
            continue
        if source.get("enabled") is False:
            continue
        sid = str(source.get("id") or "")
        if id_filter is not None and sid not in id_filter:
            continue

        src_root = rules_mod.expand_path(str(source.get("path") or ""))
        if rules_mod.is_unc(src_root):
            warnings.append(f"Source UNC ignoree: {src_root}")
            continue
        if not src_root.is_dir():
            warnings.append(f"Dossier introuvable: {src_root}")
            continue

        for path in list_source_files(source, skip_hidden=skip_hidden):
            matched = None
            for rule in enabled_rules:
                if rules_mod.rule_matches(path, rule.get("match")):
                    matched = rule
                    break
            if not matched:
                skipped.append(
                    {
                        "src": str(path),
                        "reason": "no_rule",
                        "sourceId": sid,
                    }
                )
                continue

            action = matched.get("action") or {}
            if str(action.get("type") or "move").lower() != "move":
                skipped.append(
                    {
                        "src": str(path),
                        "reason": "unsupported_action",
                        "sourceId": sid,
                        "ruleId": matched.get("id"),
                    }
                )
                continue

            dest_dir = rules_mod.expand_path(str(action.get("dest") or ""))
            if not dest_dir.parts:
                skipped.append(
                    {
                        "src": str(path),
                        "reason": "empty_dest",
                        "sourceId": sid,
                        "ruleId": matched.get("id"),
                    }
                )
                continue
            if rules_mod.is_unc(dest_dir):
                skipped.append(
                    {
                        "src": str(path),
                        "reason": "unc_dest",
                        "sourceId": sid,
                        "ruleId": matched.get("id"),
                    }
                )
                continue

            try:
                if path.parent.resolve() == dest_dir.resolve():
                    skipped.append(
                        {
                            "src": str(path),
                            "reason": "same_folder",
                            "sourceId": sid,
                            "ruleId": matched.get("id"),
                        }
                    )
                    continue
            except OSError:
                pass

            dest = dest_dir / path.name
            collision = False
            if dest.exists():
                collision = True
                if on_collision == "skip":
                    skipped.append(
                        {
                            "src": str(path),
                            "dest": str(dest),
                            "reason": "collision",
                            "sourceId": sid,
                            "ruleId": matched.get("id"),
                        }
                    )
                    continue
                dest = unique_dest(dest)

            items.append(
                {
                    "src": str(path),
                    "dest": str(dest),
                    "ruleId": str(matched.get("id") or ""),
                    "ruleName": str(matched.get("name") or ""),
                    "sourceId": sid,
                    "reason": "collision_renamed" if collision else "match",
                }
            )

    return {
        "ok": True,
        "items": items,
        "skipped": skipped,
        "warnings": warnings,
        "counts": {
            "move": len(items),
            "skipped": len(skipped),
        },
    }


def sources_status(config: dict[str, Any] | None = None) -> list[dict[str, Any]]:
    cfg = config or store.load_config()
    options = cfg.get("options") or {}
    skip_hidden = bool(options.get("skipHidden", True))
    out: list[dict[str, Any]] = []
    for source in cfg.get("sources") or []:
        if not isinstance(source, dict):
            continue
        folder = rules_mod.expand_path(str(source.get("path") or ""))
        count = 0
        exists = folder.is_dir()
        if exists:
            count = len(list_source_files(source, skip_hidden=skip_hidden))
        out.append(
            {
                "id": str(source.get("id") or ""),
                "path": str(folder),
                "rawPath": str(source.get("path") or ""),
                "enabled": source.get("enabled") is not False,
                "exists": exists,
                "fileCount": count,
                "includeSubfolders": bool(source.get("includeSubfolders")),
            }
        )
    return out


def _file_locked(path: Path) -> bool:
    try:
        with open(path, "a", encoding="utf-8"):
            return False
    except OSError:
        return True


def execute_plan(
    items: list[dict[str, Any]] | None,
    *,
    dry_run: bool = False,
    config: dict[str, Any] | None = None,
) -> dict[str, Any]:
    cfg = config or store.load_config()
    options = cfg.get("options") or {}
    create_dest = bool(options.get("createDest", True))
    skip_in_use = bool(options.get("skipInUse", True))

    moved = 0
    skipped = 0
    errors: list[str] = []
    results: list[dict[str, Any]] = []
    batch: list[dict[str, str]] = []

    with unelevated.as_user():
        for item in items or []:
            src_s = str(item.get("src") or "")
            dest_s = str(item.get("dest") or "")
            src = Path(src_s)
            dest = Path(dest_s)
            if not src_s or not dest_s:
                skipped += 1
                results.append({"src": src_s, "dest": dest_s, "ok": False, "reason": "invalid"})
                continue
            if not src.is_file():
                skipped += 1
                results.append({"src": src_s, "dest": dest_s, "ok": False, "reason": "missing"})
                continue
            if rules_mod.is_unc(src) or rules_mod.is_unc(dest):
                skipped += 1
                results.append({"src": src_s, "dest": dest_s, "ok": False, "reason": "unc"})
                continue
            if _protected(src) or _protected(dest):
                skipped += 1
                results.append({"src": src_s, "dest": dest_s, "ok": False, "reason": "system"})
                continue
            if skip_in_use and _file_locked(src):
                # Opening for append may not detect all locks; try exclusive rename later
                pass

            if dry_run:
                results.append({"src": src_s, "dest": dest_s, "ok": True, "reason": "dry_run"})
                moved += 1
                continue

            try:
                if create_dest:
                    dest.parent.mkdir(parents=True, exist_ok=True)
                if dest.exists():
                    dest = unique_dest(dest)
                    dest_s = str(dest)
                shutil.move(str(src), str(dest))
                batch.append({"from": src_s, "to": dest_s})
                moved += 1
                results.append({"src": src_s, "dest": dest_s, "ok": True, "reason": "moved"})
            except OSError as exc:
                errors.append(f"{src.name}: {exc}")
                results.append({"src": src_s, "dest": dest_s, "ok": False, "reason": str(exc)})
                skipped += 1

    if not dry_run and batch:
        store.save_journal(batch)

    return {
        "ok": True,
        "dryRun": bool(dry_run),
        "moved": moved,
        "skipped": skipped,
        "errors": errors,
        "results": results,
        "canUndo": store.can_undo() if not dry_run else store.can_undo(),
    }


def undo_last() -> dict[str, Any]:
    journal = store.load_journal()
    if not journal or not journal.get("ops"):
        return {"ok": False, "error": "Aucun lot a annuler", "canUndo": False}

    restored = 0
    errors: list[str] = []
    ops = list(journal["ops"])
    with unelevated.as_user():
        for pair in reversed(ops):
            current = Path(str(pair.get("to") or ""))
            original = Path(str(pair.get("from") or ""))
            if _protected(current) or _protected(original):
                # The journal is a user-writable file replayed by an elevated process.
                errors.append(f"Chemin systeme refuse: {current.name}")
                continue
            if not current.is_file():
                errors.append(f"Introuvable: {current.name}")
                continue
            if original.exists() and original.resolve() != current.resolve():
                # collision at original — rename beside
                original = unique_dest(original)
            try:
                original.parent.mkdir(parents=True, exist_ok=True)
                shutil.move(str(current), str(original))
                restored += 1
            except OSError as exc:
                errors.append(f"{current.name}: {exc}")

    store.clear_journal()
    return {
        "ok": True,
        "restored": restored,
        "errors": errors,
        "canUndo": False,
    }
