# Copyright (C) 2026 Mr-Aurevo-X
# SPDX-License-Identifier: GPL-3.0-or-later

"""What the user copies or captures does not stay behind."""
from __future__ import annotations

import ctypes
import os
import sys
import tempfile
import time
import unittest
import unittest.mock
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path[:0] = [str(ROOT), str(ROOT / "backend")]

from tools.capture import annotate  # noqa: E402
from tools.capture import host_api as capture  # noqa: E402
from tools.clipboard import host_api as clip  # noqa: E402


class Clipboard(unittest.TestCase):
    """The Windows calls are replaced: the real clipboard is never read or changed."""

    def _private(self, formats: dict[str, int]) -> bool:
        ids = {name: 50000 + i for i, name in enumerate(formats)}
        cells = {ids[n]: ctypes.c_uint32(v) for n, v in formats.items()}
        dll = unittest.mock.MagicMock()
        dll.RegisterClipboardFormatW.side_effect = lambda n: ids.get(n, 1)
        dll.IsClipboardFormatAvailable.side_effect = lambda i: i in cells
        dll.GetClipboardData.side_effect = lambda i: ctypes.addressof(cells[i]) if i in cells else None
        dll.GlobalLock.side_effect = lambda h: h
        with unittest.mock.patch.object(ctypes, "WinDLL", return_value=dll):
            return clip._clipboard_is_private()

    def test_password_managers_are_obeyed(self) -> None:
        self.assertTrue(self._private({"ExcludeClipboardContentFromMonitorProcessing": 0}))
        self.assertTrue(self._private({"Clipboard Viewer Ignore": 0}))
        self.assertTrue(self._private({"CanIncludeInClipboardHistory": 0}))

    def test_ordinary_text_is_kept(self) -> None:
        self.assertFalse(self._private({}))
        self.assertFalse(self._private({"CanIncludeInClipboardHistory": 1}))


class Captures(unittest.TestCase):
    def setUp(self) -> None:
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.dir = Path(tmp.name)
        patch = unittest.mock.patch.object(annotate.hub_data, "temp_dir", return_value=str(self.dir))
        patch.start()
        self.addCleanup(patch.stop)

    def test_only_our_old_captures_are_deleted(self) -> None:
        old, recent, other = (self.dir / n for n in
                              ("screenshot-annotate-a.png", "screenshot-annotated-b.png", "holiday.png"))
        for path in (old, recent, other):
            path.write_bytes(b"x")
        for path in (old, other):
            os.utime(path, (time.time() - 90000,) * 2)
        annotate.delete_old_captures()
        self.assertEqual({p.name for p in self.dir.iterdir()}, {recent.name, other.name})

    def test_the_raw_capture_goes_when_the_hub_closes(self) -> None:
        raw = self.dir / "screenshot-annotate-a.png"
        raw.write_bytes(b"x")
        api = capture.CaptureHostApi.__new__(capture.CaptureHostApi)
        api._last_capture = raw
        api._on_closing()
        self.assertFalse(raw.exists())
        api._on_closing()  # nothing left: no error


if __name__ == "__main__":
    unittest.main()
