# Copyright (C) 2026 Mr-Aurevo-X
# SPDX-License-Identifier: GPL-3.0-or-later
"""The "(Test)" variant installed next to the public Hub (backend/test_build.py).

Each case runs in its own Python: the names are chosen once, when the modules load.

Run: .venv\\Scripts\\python -m unittest discover -s tests
"""

from __future__ import annotations

import json
import os
import shutil
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]

PROBE = r"""
import json, sys
from pathlib import Path
root, exe, frozen = Path(sys.argv[1]), sys.argv[2], sys.argv[3] == "1"
sys.path[:0] = [str(root), str(root / "backend"), str(root / "tests")]
if frozen:
    sys.frozen, sys.executable = True, exe
import test_build, admin_folders, hub_data, hub_update
from backend import bridge

class Window:
    title = ""
    def set_title(self, title): self.title = title

copied = []
hub_data.elevated = lambda: True
hub_data.data_root = lambda: Path(exe).parent / "data"
hub_data.tradx_dir = lambda: Path(exe).parent / "data" / "Trad-X"
(Path(exe).parent / "data").mkdir(exist_ok=True)
admin_folders.read_file_no_link = lambda base, parts, limit: copied.append(parts) or b"{}"
hub_data.copy_old_files()
hub_update.read_user_settings = lambda: {}
api = bridge.Api()
api._window = Window()
answer = api.set_window_title("PC Command | Utilities [v9]")
print(json.dumps({
    "test": test_build.is_test_build(), "folder": admin_folders.APP_NAME, "title": bridge.HUB_TITLE,
    "copied": len(copied), "updates": hub_update.is_github_update_check_enabled(),
    "window": api._window.title, "answer": answer["title"],
}))
"""


class TestBuildVariant(unittest.TestCase):
    def setUp(self) -> None:
        self.dir = Path(tempfile.mkdtemp(prefix="hub-variant-")).resolve()
        self.addCleanup(shutil.rmtree, self.dir, True)
        self.exe = self.dir / "Launch-Hub-Utilitaires.exe"
        self.exe.write_bytes(b"")

    def probe(self, *, frozen: bool, marker: bool) -> dict:
        if marker:
            (self.dir / "test-build.json").write_text('{"app":"Hub-Utilitaires","version":"9"}', encoding="utf-8")
        # Never the real profile: every per-user folder points into the sandbox.
        env = {**os.environ, **{k: str(self.dir / k) for k in ("LOCALAPPDATA", "APPDATA", "TEMP", "TMP", "USERPROFILE")}}
        for k in ("LOCALAPPDATA", "APPDATA", "TEMP", "TMP", "USERPROFILE"):
            (self.dir / k).mkdir(exist_ok=True)
        r = subprocess.run([sys.executable, "-c", PROBE, str(ROOT), str(self.exe), "1" if frozen else "0"],
                           capture_output=True, text=True, check=False, cwd=self.dir, env=env, stdin=subprocess.DEVNULL)
        self.assertEqual(r.returncode, 0, r.stderr)
        return json.loads(r.stdout.strip().splitlines()[-1])

    def assert_public(self, got: dict) -> None:
        self.assertFalse(got["test"])
        self.assertEqual(got["folder"], "Hub-Utilitaires")
        self.assertEqual(got["title"], "PC Command | Utilities")
        self.assertEqual(got["window"], "PC Command | Utilities [v9]")
        self.assertGreater(got["copied"], 0)
        self.assertTrue(got["updates"])

    def test_public_app_is_unchanged(self) -> None:
        self.assert_public(self.probe(frozen=True, marker=False))

    def test_marker_only_counts_next_to_the_packaged_exe(self) -> None:
        self.assert_public(self.probe(frozen=False, marker=True))

    def test_variant_keeps_apart(self) -> None:
        got = self.probe(frozen=True, marker=True)
        self.assertTrue(got["test"])
        self.assertEqual(got["folder"], "Hub-Utilitaires (Test)")
        self.assertEqual(got["title"], "PC Command | Utilities (Test)")
        self.assertEqual(got["window"], "PC Command | Utilities [v9] (Test)")
        self.assertEqual(got["answer"], got["window"], "the page shows the title the Hub answers")
        self.assertEqual(got["copied"], 0, "settings of the public Hub are not taken over")
        self.assertFalse(got["updates"], "no update offered to a test version")

    def test_ids_differ_and_public_id_is_the_permanent_one(self) -> None:
        cfg = json.loads((ROOT / "installer" / "installer.json").read_text(encoding="utf-8-sig"))
        self.assertEqual(cfg["appId"], "178C4145-F2D5-475D-9686-88ECA30EE3E2")
        self.assertRegex(cfg["testAppId"], r"^[0-9A-F]{8}(-[0-9A-F]{4}){3}-[0-9A-F]{12}$")
        self.assertNotEqual(cfg["testAppId"], cfg["appId"])


if __name__ == "__main__":
    unittest.main()
