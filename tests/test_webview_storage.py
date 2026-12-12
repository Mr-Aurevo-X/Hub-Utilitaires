# Copyright (C) 2026 Mr-Aurevo-X
# SPDX-License-Identifier: GPL-3.0-or-later

"""WebView2 data: next to the exe when elevated, under %LOCALAPPDATA% otherwise, never in %TEMP%.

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
for p in (ROOT, ROOT / "backend"):
    if str(p) not in sys.path:
        sys.path.insert(0, str(p))

import webview_storage  # noqa: E402


def _junction(link: Path, target: Path) -> None:
    subprocess.run(["cmd", "/c", "mklink", "/J", str(link), str(target)], check=True, capture_output=True)


class WebViewStorageTest(unittest.TestCase):
    def setUp(self) -> None:
        self.tmp = tempfile.TemporaryDirectory()
        base = Path(self.tmp.name)
        self.local = base / "Local"
        self.local.mkdir()
        self.app = base / "Program Files" / "Hub-Utilitaires"
        self.app.mkdir(parents=True)
        exe = self.app / "Launch-Hub-Utilitaires.exe"
        exe.write_bytes(b"")
        self.patches = [
            mock.patch.dict(os.environ, {"LOCALAPPDATA": str(self.local)}),
            mock.patch.object(sys, "frozen", True, create=True),
            mock.patch.object(sys, "executable", str(exe)),
        ]
        for p in self.patches:
            p.start()

    def tearDown(self) -> None:
        for p in reversed(self.patches):
            p.stop()
        self.tmp.cleanup()

    def test_elevated_uses_the_app_folder(self) -> None:
        path = webview_storage.prepare_webview_data_dir(elevated=True)
        self.assertEqual(path, self.app / "WebView2")
        self.assertTrue(path.is_dir())
        self.assertFalse(any(self.local.iterdir()), "an elevated run wrote under %LOCALAPPDATA%")

    def test_not_elevated_uses_localappdata(self) -> None:
        path = webview_storage.prepare_webview_data_dir(elevated=False)
        self.assertEqual(path, self.local / "Mr-Aurevo-X" / "Hub-Utilitaires" / "WebView2")
        self.assertTrue(path.is_dir())
        self.assertFalse((self.app / "WebView2").exists())

    def test_never_in_temp(self) -> None:
        temp = Path(tempfile.gettempdir()).resolve()
        with mock.patch.object(sys, "frozen", False):
            for elevated in (True, False):
                with mock.patch.dict(os.environ, {"LOCALAPPDATA": str(ROOT / "nonexistent-local")}):
                    path = webview_storage.webview_data_dir(elevated).resolve()
                self.assertNotIn(temp, path.parents, path)

    def test_leftovers_are_removed(self) -> None:
        for elevated in (True, False):
            path = webview_storage.webview_data_dir(elevated)
            (path / "EBWebView").mkdir(parents=True)
            (path / "EBWebView" / "Local State").write_text("planted", encoding="utf-8")
            webview_storage.prepare_webview_data_dir(elevated)
            self.assertEqual(list(path.iterdir()), [])

    def test_junction_on_the_path_is_refused(self) -> None:
        target = Path(self.tmp.name) / "elsewhere"
        (target / "WebView2").mkdir(parents=True)
        keep = target / "WebView2" / "keep.txt"
        keep.write_text("x", encoding="utf-8")
        (self.local / "Mr-Aurevo-X").mkdir()
        _junction(self.local / "Mr-Aurevo-X" / "Hub-Utilitaires", target)
        _junction(self.app / "WebView2", target / "WebView2")
        for elevated in (True, False):
            with self.assertRaises(OSError):
                webview_storage.prepare_webview_data_dir(elevated)
        self.assertTrue(keep.is_file(), "a folder behind the junction was deleted")


class HostUsesStorageTest(unittest.TestCase):
    def test_host_picks_the_folder_from_elevation(self) -> None:
        text = (ROOT / "host.py").read_text(encoding="utf-8-sig")
        self.assertIn("elevated = is_admin()", text)
        self.assertIn("prepare_webview_data_dir(elevated=elevated)", text)
        self.assertIn("use_webview_data_dir(storage)", text)
        self.assertLess(text.index("use_webview_data_dir(storage)"), text.index("webview.start("))
        # storage_path drops WebView2's creation properties in pywebview 5.4 (file:// modules break).
        self.assertNotIn("storage_path", text)

    def test_uninstaller_removes_the_folder(self) -> None:
        iss = (ROOT / "installer" / "program-files-only.iss").read_text(encoding="utf-8-sig")
        self.assertIn('Type: filesandordirs; Name: "{app}\\WebView2"', iss)

    def test_host_keeps_webview2_elevated_only_when_elevated(self) -> None:
        text = (ROOT / "host.py").read_text(encoding="utf-8-sig")
        block = text[text.index("if elevated:"): text.index("webview.start(")]
        self.assertIn("drop_webview2_env()", block)
        self.assertIn("keep_webview2_elevated()", block)

    def test_winforms_gives_the_folder_to_webview2(self) -> None:
        import webview.platforms.winforms as winforms

        saved = winforms.init_storage, winforms.cache_dir
        try:
            path = Path(tempfile.gettempdir()) / "hub-webview-test"
            webview_storage.use_webview_data_dir(path)
            winforms.init_storage()
            self.assertEqual(winforms.cache_dir, str(path))
        finally:
            winforms.init_storage, winforms.cache_dir = saved



class NoDeElevateTest(unittest.TestCase):
    def test_flag_added_once(self) -> None:
        f = webview_storage.with_no_de_elevate
        self.assertEqual(f(None), "--do-not-de-elevate")
        self.assertEqual(f("--a --do-not-de-elevate --b"), "--a --b --do-not-de-elevate")
        self.assertEqual(f(f("--a")), "--a --do-not-de-elevate")

    def test_creation_properties_carry_the_flag(self) -> None:
        import webview.platforms.edgechromium as edgechromium

        saved = edgechromium.CoreWebView2CreationProperties
        try:
            webview_storage.keep_webview2_elevated()
            webview_storage.keep_webview2_elevated()
            # The same steps as pywebview 5.4's EdgeChrome.__init__:
            props = edgechromium.CoreWebView2CreationProperties()
            props.AdditionalBrowserArguments = "--disable-features=ElasticOverscroll"
            props.AdditionalBrowserArguments += " --allow-file-access-from-files"
            self.assertIsInstance(props, saved)
            self.assertEqual(
                props.AdditionalBrowserArguments,
                "--disable-features=ElasticOverscroll --allow-file-access-from-files --do-not-de-elevate",
            )
        finally:
            edgechromium.CoreWebView2CreationProperties = saved

    def test_webview2_env_removed(self) -> None:
        env = {"WEBVIEW2_BROWSER_EXECUTABLE_FOLDER": "x", "webview2_user_data_folder": "y", "KEEP": "1"}
        with mock.patch.dict(os.environ, env, clear=True):
            removed = webview_storage.drop_webview2_env()
            self.assertEqual(sorted(k.upper() for k in removed), ["WEBVIEW2_BROWSER_EXECUTABLE_FOLDER", "WEBVIEW2_USER_DATA_FOLDER"])
            self.assertEqual(dict(os.environ), {"KEEP": "1"})


if __name__ == "__main__":
    unittest.main()
