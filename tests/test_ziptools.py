# Copyright (C) 2026 Mr-Aurevo-X
# SPDX-License-Identifier: GPL-3.0-or-later
"""ZipTools: the archive already there stays until the new one is complete."""

from __future__ import annotations

import os
import unittest
import unittest.mock
import zipfile
from pathlib import Path

from _isolation import isolate

from tools.ziptools import host_api as zt

SEVEN = zt.find_7z()
OLD = b"the archive already there"


class _Gate:
    @staticmethod
    def consume(*_a) -> bool:
        return True


@unittest.skipUnless(os.name == "nt", "Windows only")
class CreateArchive(unittest.TestCase):
    def setUp(self) -> None:
        self.dir = isolate(self)
        self.src = self.dir / "src"
        (self.src / "sub").mkdir(parents=True)
        (self.src / "one.txt").write_text("one")
        (self.src / "sub" / "two.txt").write_text("two")
        self.out = self.dir / "out"
        self.out.mkdir()

    def old(self, path: Path) -> Path:
        path.write_bytes(OLD)
        return path

    def create(self, archive: Path) -> dict:
        return zt.ZipToolsHostApi(_Gate()).create_archive(str(archive), str(self.src), "t")

    def assert_kept(self, archive: Path, res: dict) -> None:
        self.assertFalse(res["ok"], res)
        self.assertTrue(archive.is_file(), "the old archive is gone")
        self.assertEqual(archive.read_bytes(), OLD)
        self.assertEqual(os.listdir(archive.parent), [archive.name], "a temporary file was left")

    def test_7z_missing_touches_nothing(self) -> None:
        archive = self.old(self.out / "a.7z")
        with unittest.mock.patch.object(zt, "find_7z", return_value=None):
            res = self.create(archive)
        self.assertTrue(res.get("needs7z"), res)
        self.assert_kept(archive, res)

    def test_7z_failing_halfway_keeps_the_old_archive(self) -> None:
        archive = self.old(self.out / "a.7z")

        def half(args, timeout=600):
            Path(next(a for a in args[1:] if not a.startswith("-"))).write_bytes(b"half an archive")
            return 2, "", "boom"

        with unittest.mock.patch.object(zt, "find_7z", return_value=Path("7z.exe")), \
                unittest.mock.patch.object(zt, "_run_7z", side_effect=half):
            self.assert_kept(archive, self.create(archive))

    def test_zip_failing_halfway_keeps_the_old_archive(self) -> None:
        archive = self.old(self.out / "a.zip")
        with unittest.mock.patch.object(zipfile.ZipFile, "write", side_effect=OSError(28, "No space left")):
            self.assert_kept(archive, self.create(archive))

    def test_old_archive_open_elsewhere(self) -> None:
        archive = self.old(self.out / "a.zip")
        with open(archive, "rb"):
            res = self.create(archive)
        self.assert_kept(archive, res)
        self.assertIn("a.zip", res["error"])
        self.assertNotIn(".tmp", res["error"])

    def test_zip_replaces_the_old_archive_and_leaves_itself_out(self) -> None:
        archive = self.old(self.src / "a.zip")
        res = self.create(archive)
        self.assertTrue(res["ok"], res)
        with zipfile.ZipFile(archive) as zf:
            self.assertEqual(sorted(zf.namelist()), ["one.txt", "sub/", "sub/two.txt"])
            self.assertEqual(zf.read("sub/two.txt"), b"two")
        self.assertEqual(res["bytes"], archive.stat().st_size)
        self.assertEqual(sorted(os.listdir(self.src)), ["a.zip", "one.txt", "sub"])

    @unittest.skipUnless(SEVEN, "7-Zip not installed")
    def test_7z_replaces_the_old_archive_and_leaves_itself_out(self) -> None:
        archive = self.old(self.src / "sub" / "a.7z")
        res = self.create(archive)
        self.assertTrue(res["ok"], res)
        names, _link, _size = zt._list_7z_members(archive)
        self.assertEqual(sorted(names), ["one.txt", "sub", "sub\\two.txt"])
        self.assertEqual(sorted(os.listdir(self.src / "sub")), ["a.7z", "two.txt"])

    def test_an_added_zip_extension_replaces_nothing(self) -> None:
        other = self.old(self.out / "backup.zip")
        res = self.create(self.out / "backup.v2")
        self.assertTrue(res["ok"], res)
        self.assertEqual(Path(res["archivePath"]), self.out / "backup.v2.zip")
        self.assertEqual(other.read_bytes(), OLD)
        taken = self.out / "backup.zip"
        res = self.create(self.out / "backup")
        self.assertFalse(res["ok"], res)
        self.assertIn("backup.zip", res["error"])
        self.assertEqual(taken.read_bytes(), OLD)


if __name__ == "__main__":
    unittest.main()
