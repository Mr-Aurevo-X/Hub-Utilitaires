# Copyright (c) 2026 Mr-Aurevo-X. All rights reserved.
# SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0
# Author: Mr-Aurevo-X | https://github.com/Mr-Aurevo-X

"""PdfKit host API — adapted for Hub-Utilitaires in-process embed."""
from __future__ import annotations

import sys
from pathlib import Path
from typing import Any

_HOST_DIR = Path(__file__).resolve().parents[2]
if str(_HOST_DIR) not in sys.path:
    sys.path.insert(0, str(_HOST_DIR))

from tools._suite_api import SuiteApiMixin  # noqa: E402
from suite_launch import launch_suite_app  # noqa: E402

import os
import sys
from pathlib import Path
import webview

DEFAULT_ACCENT = "#e03545"
ENV_ACCENT = "MRAUREVOX_ACCENT"
ENV_LANG = "MRAUREVOX_LANG"



def _local_appdata() -> Path:
    local = os.environ.get("LOCALAPPDATA") or str(Path.home() / "AppData" / "Local")
    return Path(local) / "Mr-Aurevo-X"



class PdfKitHostApi(SuiteApiMixin):
    APP_NAME = "PdfKit"

    def __init__(self) -> None:
        self._window: Any = None
        self._maximized = False

    def open_folder(self, path: str) -> dict:
        import os

        from security import safe_open_path

        p, err = safe_open_path(path, deny_exec=True)
        if p is None:
            return {"ok": False, "error": "missing" if err == "path not found" else err}
        try:
            os.startfile(str(p))
            return {"ok": True}
        except OSError as exc:
            return {"ok": False, "error": str(exc)}

    def pick_files(self) -> dict:
        if self._window is None:
            return {"ok": False, "error": "no window"}
        result = self._window.create_file_dialog(webview.OPEN_DIALOG, allow_multiple=True, file_types=("PDF (*.pdf)",))
        return {"ok": True, "paths": [str(p) for p in (result or [])]}
    def pick_save(self, default_name: str = "merged.pdf") -> dict:
        if self._window is None:
            return {"ok": False, "error": "no window"}
        result = self._window.create_file_dialog(webview.SAVE_DIALOG, save_filename=default_name or "out.pdf", file_types=("PDF (*.pdf)",))
        if not result:
            return {"ok": False, "error": "cancelled"}
        path = result if isinstance(result, str) else result[0]
        return {"ok": True, "path": str(path)}
    def pick_folder(self) -> dict:
        if self._window is None:
            return {"ok": False, "error": "no window"}
        result = self._window.create_file_dialog(webview.FOLDER_DIALOG)
        if not result:
            return {"ok": False, "error": "cancelled"}
        path = result if isinstance(result, str) else result[0]
        return {"ok": True, "path": str(path)}
    def merge_pdfs(self, paths: list, out_path: str) -> dict:
        try:
            from pypdf import PdfWriter, PdfReader
            from security import safe_resolve_under
            writer = PdfWriter()
            for p in paths or []:
                src = safe_resolve_under(p)
                if src is None or not src.is_file() or src.suffix.lower() != ".pdf":
                    return {"ok": False, "error": f"invalid pdf: {p}"}
                reader = PdfReader(str(src))
                for page in reader.pages:
                    writer.add_page(page)
            out = safe_resolve_under(out_path)
            if out is None:
                return {"ok": False, "error": "invalid output path"}
            if out.suffix.lower() != ".pdf":
                out = out.with_suffix(".pdf")
            out.parent.mkdir(parents=True, exist_ok=True)
            with out.open("wb") as f:
                writer.write(f)
            return {"ok": True, "path": str(out)}
        except Exception as exc:
            return {"ok": False, "error": str(exc)}
    def split_pdf(self, path: str, out_dir: str) -> dict:
        try:
            from pypdf import PdfReader, PdfWriter
            from security import safe_resolve_under
            src = safe_resolve_under(path)
            if src is None or not src.is_file() or src.suffix.lower() != ".pdf":
                return {"ok": False, "error": "invalid pdf"}
            dest = safe_resolve_under(out_dir)
            if dest is None:
                return {"ok": False, "error": "invalid output folder"}
            dest.mkdir(parents=True, exist_ok=True)
            reader = PdfReader(str(src))
            if len(reader.pages) > 500:
                return {"ok": False, "error": "too many pages (max 500)"}
            stem = src.stem
            outs = []
            for i, page in enumerate(reader.pages, start=1):
                wtr = PdfWriter()
                wtr.add_page(page)
                op = dest / f"{stem}_p{i:03d}.pdf"
                with op.open("wb") as f:
                    wtr.write(f)
                outs.append(str(op))
            return {"ok": True, "files": outs, "count": len(outs)}
        except Exception as exc:
            return {"ok": False, "error": str(exc)}
    def compress_pdf(self, path: str, out_path: str) -> dict:
        try:
            from pypdf import PdfReader, PdfWriter
            from security import safe_resolve_under
            src = safe_resolve_under(path)
            if src is None or not src.is_file() or src.suffix.lower() != ".pdf":
                return {"ok": False, "error": "invalid pdf"}
            out = safe_resolve_under(out_path)
            if out is None:
                return {"ok": False, "error": "invalid output path"}
            if out.suffix.lower() != ".pdf":
                out = out.with_suffix(".pdf")
            reader = PdfReader(str(src))
            writer = PdfWriter()
            for page in reader.pages:
                writer.add_page(page)
            try:
                writer.compress_identical_objects(remove_identicals=True, remove_orphans=True)
            except Exception:
                pass
            out.parent.mkdir(parents=True, exist_ok=True)
            with out.open("wb") as f:
                writer.write(f)
            return {"ok": True, "path": str(out), "srcSize": src.stat().st_size, "dstSize": out.stat().st_size}
        except Exception as exc:
            return {"ok": False, "error": str(exc)}
    def rotate_pdf(self, path: str, degrees: int, out_path: str) -> dict:
        try:
            from pypdf import PdfReader, PdfWriter
            from security import safe_resolve_under
            src = safe_resolve_under(path)
            if src is None or not src.is_file() or src.suffix.lower() != ".pdf":
                return {"ok": False, "error": "invalid pdf"}
            out = safe_resolve_under(out_path)
            if out is None:
                return {"ok": False, "error": "invalid output path"}
            if out.suffix.lower() != ".pdf":
                out = out.with_suffix(".pdf")
            deg = int(degrees) % 360
            if deg not in (0, 90, 180, 270):
                return {"ok": False, "error": "degrees must be 0/90/180/270"}
            reader = PdfReader(str(src))
            writer = PdfWriter()
            for page in reader.pages:
                page.rotate(deg)
                writer.add_page(page)
            out.parent.mkdir(parents=True, exist_ok=True)
            with out.open("wb") as f:
                writer.write(f)
            return {"ok": True, "path": str(out)}
        except Exception as exc:
            return {"ok": False, "error": str(exc)}

    def open_dedicated(self) -> dict:
        return launch_suite_app("PdfKit")
