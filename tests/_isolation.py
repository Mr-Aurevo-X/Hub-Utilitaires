# Copyright (C) 2026 Mr-Aurevo-X
# SPDX-License-Identifier: GPL-3.0-or-later
"""Keep a test away from the user's real data (REGLES-COMMUNES: tests never touch real data).

``isolate(case)`` gives the test a throw-away folder and, until the test ends:
- points %LOCALAPPDATA%, %APPDATA%, %TEMP%, %TMP% and %USERPROFILE% (so ``Path.home()``) into it;
- makes the Hub see itself as not elevated, so nothing goes to the real
  %ProgramData%\\Mr-Aurevo-X (asking for the real ProgramData folder fails the test);
- refuses to turn on SnipExpand's live expansion (a real, system-wide keyboard hook).

Paths that come from a Windows API (ProgramData, System32, hosts) are replaced or refused here,
never used for a write. Tests that need the elevated layout patch ``elevated_data_dir`` /
``elevated_profile_dir`` themselves, with a folder from this sandbox.
"""

from __future__ import annotations

import os
import shutil
import sys
import tempfile
import unittest
from pathlib import Path
from unittest import mock

ROOT = Path(__file__).resolve().parents[1]
for p in (ROOT, ROOT / "backend"):
    if str(p) not in sys.path:
        sys.path.insert(0, str(p))

import admin_folders  # noqa: E402
import hub_data  # noqa: E402
from tools.clipboard import live_expand  # noqa: E402


def _refuse_program_data() -> Path:
    raise AssertionError("a test asked for the real %ProgramData% folder")


def _refuse_hook(self, enabled: bool) -> None:  # noqa: ANN001
    if enabled:
        raise AssertionError("a test turned on the real keyboard hook (SnipExpand)")
    self._enabled = False


def isolate(case: unittest.TestCase) -> Path:
    tmp = Path(tempfile.mkdtemp(prefix="hub-test-")).resolve()
    case.addCleanup(shutil.rmtree, tmp, True)
    names = ("Local", "Roaming", "Temp", "Home")
    for name in names:
        (tmp / name).mkdir()
    env = {
        "LOCALAPPDATA": str(tmp / "Local"),
        "APPDATA": str(tmp / "Roaming"),
        "TEMP": str(tmp / "Temp"),
        "TMP": str(tmp / "Temp"),
        "USERPROFILE": str(tmp / "Home"),
    }
    hub_data._elevated_root = None
    case.addCleanup(setattr, hub_data, "_elevated_root", None)
    for patcher in (
        mock.patch.dict(os.environ, env),
        mock.patch.object(tempfile, "tempdir", str(tmp / "Temp")),
        mock.patch.object(admin_folders, "is_elevated", lambda: False),
        mock.patch.object(admin_folders, "program_data", _refuse_program_data),
        mock.patch.object(live_expand, "_expander", None),
        mock.patch.object(live_expand.LiveExpander, "set_enabled", _refuse_hook),
    ):
        patcher.start()
        case.addCleanup(patcher.stop)
    if Path.home().resolve() != tmp / "Home":
        raise AssertionError(f"home folder not redirected: {Path.home()}")
    return tmp
