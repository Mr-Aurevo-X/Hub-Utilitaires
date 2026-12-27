# Copyright (C) 2026 Mr-Aurevo-X
# SPDX-License-Identifier: GPL-3.0-or-later
"""Paths from the page never reach a command parser; open_folder takes existing directories only."""

from __future__ import annotations

import sys
import tempfile
import unittest
import unittest.mock
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
for p in (ROOT, ROOT / "backend", ROOT / "tests"):
    if str(p) not in sys.path:
        sys.path.insert(0, str(p))

from tools.capture import annotate  # noqa: E402
from tools.linkkit import link_maker  # noqa: E402

NASTY = "a’b;calc & x^y%PATH%.png"


class ClipboardTests(unittest.TestCase):
    def test_path_goes_by_environment_not_script_text(self) -> None:
        with unittest.mock.patch.object(annotate.subprocess, "run") as run:
            run.return_value.returncode = 0
            self.assertTrue(annotate.copy_file_clipboard(Path(NASTY)))
        args = run.call_args.args[0]
        self.assertNotIn("calc", args[-1])
        self.assertNotIn("’", args[-1])
        self.assertEqual(run.call_args.kwargs["env"]["MRX_CLIP_PATH"], str(Path(NASTY)))


class LinkMakerTests(unittest.TestCase):
    def test_symlink_uses_os_symlink(self) -> None:
        with tempfile.TemporaryDirectory() as d, \
                unittest.mock.patch.object(link_maker.os, "symlink") as sym, \
                unittest.mock.patch.object(link_maker.unelevated, "run") as run:
            link = str(Path(d) / "l&k|^%x")
            res = link_maker.create_symlink(link, "C:\\t&arget", True)
            left = list(Path(d).iterdir())
            real = Path(d).resolve()
        self.assertEqual(res, {"ok": True, "path": link, "kind": "symlink"})
        (target, made), options = sym.call_args
        self.assertEqual((target, options), ("C:\\t&arget", {"target_is_directory": True}))
        self.assertEqual(made.removeprefix("\\\\?\\"), str(real / "l&k|^%x"))
        self.assertEqual(left, [])  # the file that held the folder is gone
        run.assert_not_called()

    def test_symlink_error_dict(self) -> None:
        with tempfile.TemporaryDirectory() as d, \
                unittest.mock.patch.object(link_maker.os, "symlink", side_effect=OSError("privilege")):
            res = link_maker.create_symlink(str(Path(d) / "x"), "t")
        self.assertEqual(res, {"ok": False, "error": "privilege"})

    def test_junction_uses_winapi(self) -> None:
        winapi = unittest.mock.MagicMock()
        with tempfile.TemporaryDirectory() as d, \
                unittest.mock.patch.dict(sys.modules, {"_winapi": winapi}), \
                unittest.mock.patch.object(link_maker.unelevated, "run") as run:
            link = str(Path(d) / "j&1")
            res = link_maker.create_junction(link, d)
        self.assertEqual(res, {"ok": True, "path": link, "kind": "junction"})
        winapi.CreateJunction.assert_called_once_with(d, link)
        run.assert_not_called()

    def test_junction_requires_dir_target(self) -> None:
        res = link_maker.create_junction("x", str(ROOT / "no-such-dir"))
        self.assertEqual(res, {"ok": False, "error": "Cible dossier requise"})


class OpenFolderTests(unittest.TestCase):
    def test_imgbatch_only_existing_directory(self) -> None:
        from tools.imgbatch import host_api

        api = host_api.ImgBatchHostApi() if hasattr(host_api, "ImgBatchHostApi") else None
        if api is None:
            self.skipTest("no ImgBatchHostApi")
        with tempfile.TemporaryDirectory() as d, \
                unittest.mock.patch.object(host_api.subprocess, "Popen") as popen:
            self.assertTrue(api.open_folder(d)["ok"])
            f = Path(d) / "a.txt"
            f.write_text("x")
            self.assertFalse(api.open_folder(str(f))["ok"])
            self.assertFalse(api.open_folder(str(Path(d) / "nope"))["ok"])
        self.assertEqual(popen.call_count, 1)


if __name__ == "__main__":
    unittest.main()
