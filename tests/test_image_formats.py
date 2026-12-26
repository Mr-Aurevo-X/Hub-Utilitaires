# Copyright (C) 2026 Mr-Aurevo-X
# SPDX-License-Identifier: GPL-3.0-or-later
"""A file is an image by its content: an EPS named .png must never start Ghostscript as admin."""

from __future__ import annotations

import sys
import tempfile
import unittest
import unittest.mock
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
for p in (ROOT, ROOT / "backend"):
    if str(p) not in sys.path:
        sys.path.insert(0, str(p))

from PIL import EpsImagePlugin, Image  # noqa: E402
from tools.capture import host_api as capture  # noqa: E402
from tools.imgbatch import host_api as imgbatch  # noqa: E402

EPS = b"%!PS-Adobe-3.0 EPSF-3.0\n%%BoundingBox: 0 0 10 10\n%%EndComments\nshowpage\n%%EOF\n"


class ImageFormats(unittest.TestCase):
    def test_disguised_eps_never_starts_a_program(self) -> None:
        with tempfile.TemporaryDirectory() as d, \
                unittest.mock.patch.object(EpsImagePlugin, "has_ghostscript", return_value=True), \
                unittest.mock.patch.object(EpsImagePlugin, "gs_binary", "gswin64c"), \
                unittest.mock.patch.object(EpsImagePlugin.subprocess, "check_call", side_effect=OSError) as run:
            src = Path(d) / "photo.png"
            src.write_bytes(EPS)
            with self.assertRaises(OSError):
                with Image.open(src) as img:
                    img.load()
            run.assert_called_once()  # the trap works
            run.reset_mock()
            res = imgbatch.ImgBatchHostApi().process_batch([str(src)], str(Path(d) / "out"), {"format": "png"})
            self.assertFalse(res["results"][0]["ok"])
            self.assertFalse(capture.CaptureHostApi()._publish_capture(src)["ok"])
            run.assert_not_called()

    def test_every_offered_format_still_opens(self) -> None:
        with tempfile.TemporaryDirectory() as d:
            files = []
            for ext, fmt in ((".jpg", "JPEG"), (".png", "PNG"), (".webp", "WEBP"), (".bmp", "BMP"), (".gif", "GIF"),
                             (".tiff", "TIFF")):
                files.append(str(Path(d) / f"a{ext}"))
                Image.new("RGB", (8, 8), "red").save(files[-1], format=fmt)
            res = imgbatch.ImgBatchHostApi().process_batch(files, str(Path(d) / "out"), {"format": "keep"})
            self.assertEqual([r["ok"] for r in res["results"]], [True] * 6, res)


if __name__ == "__main__":
    unittest.main()
