# Copyright (C) 2026 Mr-Aurevo-X
# SPDX-License-Identifier: GPL-3.0-or-later

"""ImgBatch host API — adapted for Hub-Utilitaires in-process embed."""
from __future__ import annotations

import sys
from pathlib import Path
from typing import Any

_HOST_DIR = Path(__file__).resolve().parents[2]
if str(_HOST_DIR) not in sys.path:
    sys.path.insert(0, str(_HOST_DIR))

from tools._suite_api import SuiteApiMixin  # noqa: E402

import subprocess
import sys
from pathlib import Path

import unelevated
import webview
from security import explorer_exe

DEFAULT_ACCENT = "#e03545"
ENV_ACCENT = "MRAUREVOX_ACCENT"
ENV_LANG = "MRAUREVOX_LANG"

_IMG_EXTS = {".jpg", ".jpeg", ".png", ".webp", ".bmp", ".gif", ".tiff", ".tif"}
# The content decides the format, not the extension: without this list, an EPS file named .png
# would make Pillow start Ghostscript with the Hub's admin rights.
_IMG_FORMATS = ("JPEG", "PNG", "WEBP", "BMP", "GIF", "TIFF")


class ImgBatchHostApi(SuiteApiMixin):
    _APP_NAME = "ImgBatch"

    def __init__(self) -> None:
        self._window: Any = None
        self._maximized = False

    def pick_files(self) -> dict:
        try:
            result = self._window.create_file_dialog(
                webview.OPEN_DIALOG,
                allow_multiple=True,
                file_types=(
                    "Images (*.jpg;*.jpeg;*.png;*.webp;*.bmp;*.gif;*.tiff;*.tif)",
                ),
            )
            if result:
                return {"ok": True, "paths": list(result)}
            return {"ok": True, "paths": []}
        except Exception as exc:
            return {"ok": False, "error": str(exc), "paths": []}

    def pick_folder(self) -> dict:
        try:
            result = self._window.create_file_dialog(webview.FOLDER_DIALOG)
            if result:
                return {"ok": True, "path": str(result[0])}
            return {"ok": True, "path": ""}
        except Exception as exc:
            return {"ok": False, "error": str(exc), "path": ""}

    def process_batch(self, paths: list, out_dir: str, opts: dict) -> dict:
        """
        opts:
          format: "keep" | "png" | "jpg" | "webp"
          max_width: int (0 = no resize)
          quality: int 1-95
          strip_exif: bool
        """
        try:
            from PIL import Image
            from security import safe_resolve_under

            out = safe_resolve_under(str(out_dir))
            if out is None:
                return {"ok": False, "error": "invalid output folder", "results": []}
            with unelevated.as_user():
                out.mkdir(parents=True, exist_ok=True)

                fmt = str((opts or {}).get("format", "keep")).lower()
                max_width = int((opts or {}).get("max_width", 0) or 0)
                quality = max(1, min(95, int((opts or {}).get("quality", 85) or 85)))
                strip_exif = bool((opts or {}).get("strip_exif", False))

                results = []
                for p in (paths or [])[:500]:
                    src = safe_resolve_under(str(p))
                    if src is None or not src.is_file():
                        results.append({"path": str(p), "ok": False, "out": "", "error": "invalid source"})
                        continue
                    if src.suffix.lower() not in _IMG_EXTS:
                        results.append({"path": str(src), "ok": False, "out": "", "error": "unsupported type"})
                        continue
                    try:
                        img = Image.open(src, formats=_IMG_FORMATS)
                        img.load()  # reads the pixels now, so the original is not left open
                        # Convert palette/transparency modes for JPEG compatibility
                        if img.mode in ("P", "RGBA", "LA") and fmt == "jpg":
                            img = img.convert("RGBA")
                            bg = Image.new("RGB", img.size, (255, 255, 255))
                            bg.paste(img, mask=img.split()[3])
                            img = bg
                        elif img.mode not in ("RGB", "RGBA", "L"):
                            img = img.convert("RGB")

                        if max_width > 0 and img.width > max_width:
                            ratio = max_width / img.width
                            new_h = max(1, int(img.height * ratio))
                            img = img.resize((max_width, new_h), Image.LANCZOS)

                        if fmt == "keep":
                            ext = src.suffix.lower()
                            save_fmt = _ext_to_pillow_fmt(ext) or "PNG"
                        elif fmt == "jpg":
                            ext = ".jpg"
                            save_fmt = "JPEG"
                            if img.mode == "RGBA":
                                bg = Image.new("RGB", img.size, (255, 255, 255))
                                bg.paste(img, mask=img.split()[3])
                                img = bg
                            elif img.mode != "RGB":
                                img = img.convert("RGB")
                        elif fmt == "png":
                            ext = ".png"
                            save_fmt = "PNG"
                        elif fmt == "webp":
                            ext = ".webp"
                            save_fmt = "WEBP"
                        else:
                            ext = src.suffix.lower()
                            save_fmt = "PNG"

                        save_kwargs: dict = {}
                        if save_fmt == "JPEG":
                            save_kwargs["quality"] = quality
                            save_kwargs["optimize"] = True
                        elif save_fmt == "WEBP":
                            save_kwargs["quality"] = quality
                        elif save_fmt == "PNG":
                            save_kwargs["optimize"] = True

                        if not strip_exif:
                            exif_bytes = None
                            try:
                                exif_bytes = img.info.get("exif")
                            except Exception:
                                pass
                            if exif_bytes and save_fmt in ("JPEG", "WEBP"):
                                save_kwargs["exif"] = exif_bytes

                        out_file = _save_new(img, out, src.stem, ext, save_fmt, save_kwargs)
                        results.append({
                            "path": str(src), "out": str(out_file), "ok": True, "error": "",
                            "renamed": out_file.name != src.stem + ext,
                        })
                    except Exception as e:
                        results.append({"path": str(src), "out": "", "ok": False, "error": str(e)})

            ok_count = sum(1 for r in results if r["ok"])
            return {"ok": True, "results": results, "ok_count": ok_count, "total": len(results)}
        except Exception as exc:
            return {"ok": False, "error": str(exc), "results": []}

    def open_folder(self, path: str) -> dict:
        try:
            target = Path(str(path)).resolve(strict=True)
            if not target.is_dir():
                return {"ok": False, "error": "Dossier introuvable"}
            subprocess.Popen([explorer_exe(), str(target)], shell=False)
            return {"ok": True}
        except Exception as exc:
            return {"ok": False, "error": str(exc)}


def _save_new(img: Any, folder: Path, stem: str, ext: str, fmt: str, options: dict) -> Path:
    """Save under a name that is still free: "photo.jpg", then "photo (2).jpg"...

    The output folder may be the one of the originals: an existing file is never overwritten.
    """
    n = 1
    while True:
        target = folder / (f"{stem}{ext}" if n == 1 else f"{stem} ({n}){ext}")
        try:
            stream = open(target, "x+b")  # refuses an existing file
            break
        except FileExistsError:
            n += 1
    try:
        with stream:
            img.save(stream, format=fmt, **options)
    except Exception:
        target.unlink(missing_ok=True)  # the incomplete file created above
        raise
    return target


def _ext_to_pillow_fmt(ext: str) -> str:
    return {
        ".jpg": "JPEG",
        ".jpeg": "JPEG",
        ".png": "PNG",
        ".webp": "WEBP",
        ".bmp": "BMP",
        ".gif": "GIF",
        ".tiff": "TIFF",
        ".tif": "TIFF",
    }.get(ext.lower(), "PNG")
