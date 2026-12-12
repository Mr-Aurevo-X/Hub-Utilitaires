# Copyright (C) 2026 Mr-Aurevo-X
# SPDX-License-Identifier: GPL-3.0-or-later

"""WebView2 data: %ProgramData%\\...\\<SID> when elevated, %LOCALAPPDATA% otherwise.

Never %TEMP%, never the program folder; the elevated Hub never empties or deletes the profile.

Run: .venv\\Scripts\\python -m unittest discover -s tests
"""

from __future__ import annotations

import os
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path
from unittest import mock

ROOT = Path(__file__).resolve().parents[1]
for p in (ROOT, ROOT / "backend", ROOT / "tests"):
    if str(p) not in sys.path:
        sys.path.insert(0, str(p))

from _isolation import isolate  # noqa: E402

import admin_folders  # noqa: E402
import webview_storage  # noqa: E402


def _junction(link: Path, target: Path) -> None:
    subprocess.run(["cmd", "/c", "mklink", "/J", str(link), str(target)], check=True, capture_output=True)


class UserProfileTest(unittest.TestCase):
    """Not elevated (HUB_CAPTURE test mode): %LOCALAPPDATA%, fresh at each start."""

    def setUp(self) -> None:
        self.root = isolate(self)
        self.local = self.root / "Local"

    def test_uses_localappdata(self) -> None:
        path = webview_storage.prepare_webview_data_dir(elevated=False)
        self.assertEqual(path, self.local / "Mr-Aurevo-X" / "Hub-Utilitaires" / "WebView2")
        self.assertTrue(path.is_dir())

    def test_never_in_temp(self) -> None:
        temp = Path(tempfile.gettempdir()).resolve()
        # No LOCALAPPDATA: the fallback is under the home folder, here the sandbox's.
        with mock.patch.dict(os.environ, {"LOCALAPPDATA": ""}):
            path = webview_storage.user_profile_dir().resolve()
        self.assertEqual(path, self.root / "Home" / "AppData" / "Local" / "Mr-Aurevo-X" / "Hub-Utilitaires" / "WebView2")
        self.assertNotEqual(path.parts[: len(temp.parts)], temp.parts)

    def test_leftovers_removed(self) -> None:
        path = webview_storage.prepare_webview_data_dir(elevated=False)
        (path / "EBWebView").mkdir()
        (path / "EBWebView" / "old.txt").write_text("x", encoding="utf-8")
        again = webview_storage.prepare_webview_data_dir(elevated=False)
        self.assertEqual(list(again.iterdir()), [])

    def test_junction_refused_and_target_kept(self) -> None:
        target = self.root / "elsewhere"
        target.mkdir()
        keep = target / "keep.txt"
        keep.write_text("keep", encoding="utf-8")
        (self.local / "Mr-Aurevo-X").mkdir()
        _junction(self.local / "Mr-Aurevo-X" / "Hub-Utilitaires", target)
        self.addCleanup(lambda: (self.local / "Mr-Aurevo-X" / "Hub-Utilitaires").rmdir())
        with self.assertRaises(OSError):
            webview_storage.prepare_webview_data_dir(elevated=False)
        self.assertEqual(keep.read_text(encoding="utf-8"), "keep")


class ElevatedProfileTest(unittest.TestCase):
    def test_elevated_uses_the_protected_profile_and_touches_nothing_in_it(self) -> None:
        isolate(self)
        with tempfile.TemporaryDirectory() as t:
            leaf = Path(t) / "leaf"
            leaf.mkdir()
            (leaf / "EBWebView").mkdir()
            local = Path(t) / "Local"
            local.mkdir()
            with mock.patch.object(admin_folders, "elevated_profile_dir", return_value=leaf) as made, \
                 mock.patch.dict(os.environ, {"LOCALAPPDATA": str(local)}):
                self.assertEqual(webview_storage.prepare_webview_data_dir(elevated=True), leaf)
            made.assert_called_once_with()
            self.assertTrue((leaf / "EBWebView").is_dir(), "the elevated Hub emptied the profile")
            self.assertEqual(list(local.iterdir()), [], "an elevated run wrote under %LOCALAPPDATA%")

    def test_profile_kept_at_close(self) -> None:
        import webview.platforms.edgechromium as edgechromium

        saved = edgechromium.EdgeChrome.clear_user_data
        self.addCleanup(setattr, edgechromium.EdgeChrome, "clear_user_data", saved)
        with tempfile.TemporaryDirectory() as t:
            fake = mock.Mock(user_data_folder=t)
            (Path(t) / "EBWebView").mkdir()
            with mock.patch.object(edgechromium, "_state", {"private_mode": True}), \
                 mock.patch.object(edgechromium.shutil, "rmtree") as rmtree:
                webview_storage.keep_profile_on_close()
                edgechromium.EdgeChrome.clear_user_data(fake)
            rmtree.assert_not_called()
            self.assertTrue((Path(t) / "EBWebView").is_dir())

    def test_webview2_env_removed(self) -> None:
        env = {"WEBVIEW2_BROWSER_EXECUTABLE_FOLDER": "x", "webview2_user_data_folder": "y", "KEEP": "1"}
        with mock.patch.dict(os.environ, env, clear=True):
            removed = webview_storage.drop_webview2_env()
            self.assertEqual(sorted(k.upper() for k in removed),
                             ["WEBVIEW2_BROWSER_EXECUTABLE_FOLDER", "WEBVIEW2_USER_DATA_FOLDER"])
            self.assertEqual(dict(os.environ), {"KEEP": "1"})


class HostUsesStorageTest(unittest.TestCase):
    def setUp(self) -> None:
        self.host = (ROOT / "host.py").read_text(encoding="utf-8-sig")

    def test_host_picks_the_folder_from_elevation(self) -> None:
        text = self.host
        self.assertIn("elevated = is_admin()", text)
        self.assertIn("prepare_webview_data_dir(elevated=elevated)", text)
        self.assertLess(text.index("use_webview_data_dir(storage)"), text.index("webview.start("))
        # storage_path drops WebView2's creation properties in pywebview 5.4 (file:// modules break).
        self.assertNotIn("storage_path", text)

    def test_host_keeps_the_profile_only_when_elevated(self) -> None:
        block = self.host[self.host.index("if elevated:"): self.host.index("webview.start(")]
        self.assertIn("drop_webview2_env()", block)
        self.assertIn("keep_profile_on_close()", block)

    def test_no_program_folder_profile_and_no_de_elevate_flag(self) -> None:
        iss = (ROOT / "installer" / "program-files-only.iss").read_text(encoding="utf-8-sig")
        self.assertNotIn("WebView2", iss)
        for path in [ROOT / "host.py", *(ROOT / "backend").rglob("*.py")]:
            code = "\n".join(line for line in path.read_text(encoding="utf-8-sig").splitlines()
                             if not line.lstrip().startswith(("#", "-", "``", "on launch")))
            self.assertNotIn('"--do-not-de-elevate"', code, path)

    def test_winforms_gives_the_folder_to_webview2(self) -> None:
        import webview.platforms.winforms as winforms

        saved_init, saved_dir = winforms.init_storage, winforms.cache_dir
        try:
            path = isolate(self) / "hub-test-folder"
            webview_storage.use_webview_data_dir(path)
            winforms.init_storage()
            self.assertEqual(winforms.cache_dir, str(path))
        finally:
            winforms.init_storage, winforms.cache_dir = saved_init, saved_dir


if __name__ == "__main__":
    unittest.main()
