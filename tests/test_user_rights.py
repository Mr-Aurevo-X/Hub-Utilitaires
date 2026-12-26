# Copyright (C) 2026 Mr-Aurevo-X
# SPDX-License-Identifier: GPL-3.0-or-later
"""Files the user picks are handled with the user's rights, and archives with links are refused."""

from __future__ import annotations

import contextlib
import ctypes
import io
import os
import subprocess
import sys
import tarfile
import tempfile
import unittest
import unittest.mock
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
for p in (ROOT, ROOT / "backend"):
    if str(p) not in sys.path:
        sys.path.insert(0, str(p))

import unelevated  # noqa: E402
from tools.imgbatch import host_api as imgbatch  # noqa: E402
from tools.inboxsort import engine  # noqa: E402
from tools.linkkit import link_maker  # noqa: E402
from tools.pdfkit import host_api as pdfkit  # noqa: E402
from tools.renamer import host_api as renamer  # noqa: E402
from tools.ziptools import host_api as zt  # noqa: E402

SEVEN = zt.find_7z()


def _impersonating() -> bool:
    k, a = ctypes.WinDLL("kernel32"), ctypes.WinDLL("advapi32")
    k.GetCurrentThread.restype = ctypes.c_void_p
    a.OpenThreadToken.argtypes = [ctypes.c_void_p, ctypes.c_uint32, ctypes.c_int, ctypes.POINTER(ctypes.c_void_p)]
    token = ctypes.c_void_p()
    if not a.OpenThreadToken(k.GetCurrentThread(), 8, True, ctypes.byref(token)):
        return False
    k.CloseHandle(token)
    return True


class _Gate:
    @staticmethod
    def consume(*_a) -> bool:
        return True


@unittest.skipUnless(os.name == "nt", "Windows only")
class UserRights(unittest.TestCase):
    def setUp(self) -> None:
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.dir = Path(tmp.name).resolve()

    def test_as_user_drops_the_rights_then_takes_them_back(self) -> None:
        self.assertFalse(_impersonating())
        with contextlib.suppress(RuntimeError), unelevated.as_user(force=True):
            self.assertTrue(_impersonating())
            (self.dir / "a.txt").write_text("x")
            raise RuntimeError
        self.assertFalse(_impersonating())
        self.assertEqual((self.dir / "a.txt").read_text(), "x")

    def test_every_write_happens_without_admin_rights(self) -> None:
        """As if elevated: each tool works, and each changing call sees the reduced rights."""
        from PIL import Image
        from pypdf import PdfWriter

        d = self.dir
        Image.new("RGB", (4, 4)).save(d / "i.png")
        w = PdfWriter()
        w.add_blank_page(50, 50)
        w.write(d / "p.pdf")
        (d / "src").mkdir()
        for name in ("one.txt", "two.txt"):
            (d / "src" / name).write_text(name)
        seen: list[tuple[str, bool]] = []

        def spy(event: str, args: tuple) -> None:
            if not self._watch:
                return
            path = str(args[0]) if args else ""
            writes = event in ("os.mkdir", "os.rename", "os.remove", "os.rmdir", "_winapi.CreateJunction") or (
                event == "open" and isinstance(args[1], str) and set(args[1]) & set("wax+"))
            if writes and path.lower().startswith(str(d).lower()):
                seen.append((f"{event} {path}", _impersonating()))

        self._watch = False
        sys.addaudithook(spy)
        with unittest.mock.patch.object(unelevated, "is_elevated", return_value=True), \
                unittest.mock.patch.object(engine.store, "save_journal"):
            self._watch = True
            try:
                results = [
                    imgbatch.ImgBatchHostApi().process_batch([str(d / "i.png")], str(d / "img"), {}),
                    pdfkit.PdfKitHostApi().merge_pdfs([str(d / "p.pdf")], str(d / "m" / "m.pdf")),
                    pdfkit.PdfKitHostApi().split_pdf(str(d / "p.pdf"), str(d / "s")),
                    pdfkit.PdfKitHostApi().compress_pdf(str(d / "p.pdf"), str(d / "c" / "c.pdf")),
                    engine.execute_plan([{"src": str(d / "src/one.txt"), "dest": str(d / "in/one.txt")}], config={}),
                    renamer.RenamerHostApi(_Gate()).apply_rename(
                        [{"src": str(d / "src/two.txt"), "dst": str(d / "src/three.txt")}], False, "t"),
                    zt.ZipToolsHostApi(_Gate()).create_archive(str(d / "z" / "a.zip"), str(d / "src"), "t"),
                    zt.ZipToolsHostApi(_Gate()).extract_archive(str(d / "z" / "a.zip"), str(d / "x"), "t"),
                    link_maker.create_junction(str(d / "j"), str(d / "src")),
                ]
            finally:
                self._watch = False
        for res in results:
            self.assertTrue(res["ok"], res)
        self.assertEqual((d / "x" / "three.txt").read_text(), "two.txt")
        self.assertEqual((d / "in" / "one.txt").read_text(), "one.txt")
        self.assertGreaterEqual(len(seen), 10, seen)
        self.assertEqual([name for name, user in seen if not user], [])
        os.rmdir(d / "j")

    def _extract(self, archive: Path) -> dict:
        return zt.ZipToolsHostApi(_Gate()).extract_archive(str(archive), str(self.dir / "out"), "t")

    def test_zip_with_a_link_is_refused_before_extraction(self) -> None:
        for name, attr in (("unix", 0o120777 << 16), ("windows", 0x400)):
            with self.subTest(name):
                archive = self.dir / f"{name}.zip"
                with zipfile.ZipFile(archive, "w") as zf:
                    info = zipfile.ZipInfo("lnk")
                    info.create_system, info.external_attr = 3, attr
                    zf.writestr(info, "C:/Windows/Temp")
                res = self._extract(archive)
                self.assertEqual(res, {"ok": False, "error": "Unsafe archive member rejected: lnk"})
                self.assertEqual(list((self.dir / "out").iterdir()), [])

    @unittest.skipUnless(SEVEN, "7-Zip not installed")
    def test_7zip_archives(self) -> None:
        def tar(path: Path, kind: bytes | None) -> Path:
            with tarfile.open(path, "w") as tf:
                info = tarfile.TarInfo("plain name l.txt")
                info.size = 2
                tf.addfile(info, io.BytesIO(b"ok"))
                if kind:
                    info = tarfile.TarInfo("lnk")
                    info.type, info.linkname = kind, "plain name l.txt"
                    tf.addfile(info)
            return path

        for kind in (tarfile.SYMTYPE, tarfile.LNKTYPE):
            self.assertEqual(self._extract(tar(self.dir / "bad.tar", kind))["error"],
                             "Unsafe archive member rejected: lnk")
        src = self.dir / "tree"
        (src / "sub").mkdir(parents=True)
        (src / "sub" / "f.txt").write_text("f")
        import _winapi
        _winapi.CreateJunction(str(src / "sub"), str(src / "junction"))
        bad = self.dir / "bad.7z"
        subprocess.run([str(SEVEN), "a", "-snl", str(bad), str(src / "*")], capture_output=True, check=True)
        self.assertEqual(self._extract(bad)["error"], "Unsafe archive member rejected: junction")
        os.rmdir(src / "junction")
        self.assertEqual(list((self.dir / "out").iterdir()), [])
        good = self.dir / "good.7z"
        subprocess.run([str(SEVEN), "a", str(good), str(src / "*")], capture_output=True, check=True)
        (self.dir / "broken.7z").write_bytes(b"not an archive")
        self.assertFalse(self._extract(self.dir / "broken.7z")["ok"])
        # As if elevated: 7-Zip itself then runs with the user's rights.
        with unittest.mock.patch.object(unelevated, "is_elevated", return_value=True):
            for archive in (good, tar(self.dir / "good.tar", None)):
                res = self._extract(archive)
                self.assertTrue(res["ok"], res)
        self.assertEqual((self.dir / "out" / "sub" / "f.txt").read_text(), "f")

    def test_symlink_is_never_made_in_a_system_folder(self) -> None:
        from tools.linkkit.host_api import LinkKitHostApi

        with unittest.mock.patch.object(link_maker.os, "symlink") as made:
            res = LinkKitHostApi(_Gate()).create_symlink(r"C:\Windows\Temp\x", "C:\\", False, "t")
        self.assertFalse(res["ok"])
        made.assert_not_called()


if __name__ == "__main__":
    unittest.main()
