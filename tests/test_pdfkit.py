# Copyright (C) 2026 Mr-Aurevo-X
# SPDX-License-Identifier: GPL-3.0-or-later
"""PdfKit merges, splits and compresses real PDF files with the pinned pypdf."""

from __future__ import annotations

import random
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
for p in (ROOT, ROOT / "backend", ROOT / "tests"):
    if str(p) not in sys.path:
        sys.path.insert(0, str(p))

from pypdf import PdfReader, PdfWriter  # noqa: E402
from pypdf.generic import DecodedStreamObject, DictionaryObject, NameObject  # noqa: E402

from _isolation import isolate  # noqa: E402
from tools.pdfkit.host_api import PdfKitHostApi  # noqa: E402

BLOB_SIZE = 20_000


def make_pdf(path: Path, widths: list[int], password: str = "") -> Path:
    """One page per width; every page carries its own copy of the same 20 KB object."""
    blob = random.Random(0).randbytes(BLOB_SIZE)
    writer = PdfWriter()
    for width in widths:
        page = writer.add_blank_page(width=width, height=200)
        stream = DecodedStreamObject()
        stream.set_data(blob)
        stream[NameObject("/Type")] = NameObject("/XObject")
        shared = DictionaryObject({NameObject("/Blob"): writer._add_object(stream)})
        page[NameObject("/Resources")] = DictionaryObject({NameObject("/XObject"): shared})
    if password:
        writer.encrypt(password, algorithm="RC4-128")
    with path.open("wb") as f:
        writer.write(f)
    return path


def widths_of(path: str | Path) -> list[int]:
    return [int(page.mediabox.width) for page in PdfReader(str(path)).pages]


def blobs_of(path: str | Path) -> list[bytes]:
    return [page["/Resources"]["/XObject"]["/Blob"].get_data() for page in PdfReader(str(path)).pages]


class PdfKitTests(unittest.TestCase):
    def setUp(self) -> None:
        self.tmp = isolate(self)
        self.api = PdfKitHostApi()

    def test_merge_keeps_every_page_in_order(self) -> None:
        a = make_pdf(self.tmp / "a.pdf", [101, 102])
        b = make_pdf(self.tmp / "b.pdf", [103])
        res = self.api.merge_pdfs([str(b), str(a)], str(self.tmp / "out" / "merged"))
        self.assertTrue(res["ok"], res)
        self.assertEqual(Path(res["path"]).name, "merged.pdf")
        self.assertEqual(widths_of(res["path"]), [103, 101, 102])

    def test_split_writes_one_file_per_page(self) -> None:
        src = make_pdf(self.tmp / "doc.pdf", [101, 102, 103])
        res = self.api.split_pdf(str(src), str(self.tmp / "pages"))
        self.assertTrue(res["ok"], res)
        self.assertEqual([Path(f).name for f in res["files"]], ["doc_p001.pdf", "doc_p002.pdf", "doc_p003.pdf"])
        self.assertEqual([widths_of(f) for f in res["files"]], [[101], [102], [103]])

    def test_compress_shares_identical_objects(self) -> None:
        """compress_pdf hides pypdf errors: a refused option would leave the file at full size."""
        src = make_pdf(self.tmp / "doc.pdf", [101, 102, 103])
        res = self.api.compress_pdf(str(src), str(self.tmp / "small.pdf"))
        self.assertTrue(res["ok"], res)
        self.assertGreater(res["srcSize"], 3 * BLOB_SIZE)
        self.assertLess(res["dstSize"], 2 * BLOB_SIZE)
        self.assertEqual(widths_of(res["path"]), [101, 102, 103])
        self.assertEqual(blobs_of(res["path"]), blobs_of(src))

    def test_unreadable_files_are_refused(self) -> None:
        broken = self.tmp / "broken.pdf"
        broken.write_bytes(b"not a pdf")
        locked = make_pdf(self.tmp / "locked.pdf", [101], password="test")
        for src in (broken, locked):
            with self.subTest(src=src.name):
                out = self.tmp / f"{src.stem}-out.pdf"
                res = self.api.compress_pdf(str(src), str(out))
                self.assertFalse(res["ok"], res)
                self.assertTrue(res["error"])
                self.assertFalse(out.exists())


if __name__ == "__main__":
    unittest.main()
