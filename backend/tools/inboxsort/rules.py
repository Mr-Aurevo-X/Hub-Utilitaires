# Copyright (c) 2026 Mr-Aurevo-X. All rights reserved.
# SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0
# Author: Mr-Aurevo-X | https://github.com/Mr-Aurevo-X

"""Path expansion + rule matching."""
from __future__ import annotations

import fnmatch
import os
import re
import time
from pathlib import Path
from typing import Any


_ENV_VAR = re.compile(r"%([^%]+)%")


def expand_path(raw: str | None) -> Path:
    text = str(raw or "").strip()
    if not text:
        return Path()

    def repl(m: re.Match[str]) -> str:
        key = m.group(1)
        upper = key.upper()
        if upper in ("USERPROFILE", "HOME"):
            return str(Path.home())
        if upper == "LOCALAPPDATA":
            return os.environ.get("LOCALAPPDATA") or str(
                Path.home() / "AppData" / "Local"
            )
        if upper == "APPDATA":
            return os.environ.get("APPDATA") or str(
                Path.home() / "AppData" / "Roaming"
            )
        if upper in ("DOWNLOADS", "DOWNLOAD"):
            return str(Path.home() / "Downloads")
        if upper == "DESKTOP":
            return str(Path.home() / "Desktop")
        if upper == "DOCUMENTS":
            return str(Path.home() / "Documents")
        if upper == "PICTURES":
            return str(Path.home() / "Pictures")
        if upper == "VIDEOS":
            return str(Path.home() / "Videos")
        return os.environ.get(key) or os.environ.get(upper) or m.group(0)

    expanded = _ENV_VAR.sub(repl, text)
    expanded = os.path.expandvars(expanded)
    expanded = os.path.expanduser(expanded)
    return Path(expanded).resolve()


def is_unc(path: Path) -> bool:
    s = str(path)
    return s.startswith("\\\\") or s.startswith("//")


def rule_matches(path: Path, match: dict[str, Any] | None) -> bool:
    """AND of all provided match fields."""
    if not isinstance(match, dict) or not match:
        return False

    name = path.name
    suffix = path.suffix.lower()

    exts = match.get("extensions")
    if isinstance(exts, list) and exts:
        normalized = []
        for e in exts:
            e = str(e or "").strip().lower()
            if not e:
                continue
            if not e.startswith("."):
                e = f".{e}"
            normalized.append(e)
        if normalized and suffix not in normalized:
            return False

    glob_pat = match.get("nameGlob")
    if glob_pat:
        pat = str(glob_pat).strip()
        if pat and not fnmatch.fnmatch(name.lower(), pat.lower()):
            return False

    older = match.get("olderThanDays")
    if older is not None:
        try:
            days = float(older)
        except (TypeError, ValueError):
            days = None
        if days is not None and days >= 0:
            try:
                mtime = path.stat().st_mtime
            except OSError:
                return False
            age_days = (time.time() - mtime) / 86400.0
            if age_days < days:
                return False

    newer = match.get("newerThanDays")
    if newer is not None:
        try:
            days = float(newer)
        except (TypeError, ValueError):
            days = None
        if days is not None and days >= 0:
            try:
                mtime = path.stat().st_mtime
            except OSError:
                return False
            age_days = (time.time() - mtime) / 86400.0
            if age_days > days:
                return False

    # At least one criterion should exist
    has_any = bool(exts) or bool(glob_pat) or older is not None or newer is not None
    return has_any


def sorted_enabled_rules(rules: list[dict[str, Any]] | None) -> list[dict[str, Any]]:
    out: list[dict[str, Any]] = []
    for rule in rules or []:
        if not isinstance(rule, dict):
            continue
        if rule.get("enabled") is False:
            continue
        out.append(rule)
    out.sort(key=lambda r: int(r.get("priority") or 100))
    return out
