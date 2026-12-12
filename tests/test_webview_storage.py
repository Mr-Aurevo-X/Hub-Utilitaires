# Copyright (C) 2026 Mr-Aurevo-X
# SPDX-License-Identifier: GPL-3.0-or-later

"""WebView2 data stays per user under %LOCALAPPDATA%, never next to the exe or in %TEMP%.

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


class WebViewStorageTest(unittest.TestCase):
    def setUp(self) -> None:
        self.tmp = tempfile.TemporaryDirectory()
        self.local = Path(self.tmp.name) / "Local"
        self.local.mkdir()
        self.env = mock.patch.dict(os.environ, {"LOCALAPPDATA": str(self.local)})
        self.env.start()

    def tearDown(self) -> None:
        self.env.stop()
        self.tmp.cleanup()

    def test_folder_is_under_localappdata(self) -> None:
        path = webview_storage.prepare_webview_data_dir()
        self.assertEqual(path, self.local / "Mr-Aurevo-X" / "Hub-Utilitaires" / "WebView2")
        self.assertTrue(path.is_dir())
        self.assertNotIn(ROOT, path.parents)

    def test_leftovers_are_removed(self) -> None:
        path = webview_storage.webview_data_dir()
        (path / "EBWebView").mkdir(parents=True)
        (path / "EBWebView" / "Local State").write_text("planted", encoding="utf-8")
        webview_storage.prepare_webview_data_dir()
        self.assertEqual(list(path.iterdir()), [])

    def test_junction_on_the_path_is_refused(self) -> None:
        target = Path(self.tmp.name) / "elsewhere"
        (target / "WebView2").mkdir(parents=True)
        keep = target / "WebView2" / "keep.txt"
        keep.write_text("x", encoding="utf-8")
        (self.local / "Mr-Aurevo-X").mkdir()
        link = self.local / "Mr-Aurevo-X" / "Hub-Utilitaires"
        subprocess.run(["cmd", "/c", "mklink", "/J", str(link), str(target)], check=True, capture_output=True)
        with self.assertRaises(OSError):
            webview_storage.prepare_webview_data_dir()
        self.assertTrue(keep.is_file(), "a folder behind the junction was deleted")


class HostUsesStorageTest(unittest.TestCase):
    def test_host_passes_the_folder_to_pywebview(self) -> None:
        text = (ROOT / "host.py").read_text(encoding="utf-8-sig")
        self.assertIn("prepare_webview_data_dir()", text)
        self.assertIn("use_webview_data_dir(storage)", text)
        self.assertLess(text.index("use_webview_data_dir(storage)"), text.index("webview.start("))
        # storage_path drops WebView2's creation properties in pywebview 5.4 (file:// modules break).
        self.assertNotIn("storage_path", text)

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


if __name__ == "__main__":
    unittest.main()
