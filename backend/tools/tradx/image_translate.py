# Copyright (c) 2026 Mr-Aurevo-X. All rights reserved.
# SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0
# Author: Mr-Aurevo-X | https://github.com/Mr-Aurevo-X

"""Image OCR + translation."""
from __future__ import annotations

import base64
import io
import threading
from typing import Any

from PIL import Image

from . import text_translate
from . import translate_engine as engine

_reader_lock = threading.Lock()
_readers: dict[tuple[str, ...], Any] = {}


def _get_reader(langs: list[str]):
    key = tuple(sorted(langs))
    with _reader_lock:
        if key in _readers:
            return _readers[key]
        try:
            import easyocr  # lazy — heavy; excluded from hub onefile
        except ImportError as exc:
            raise RuntimeError(
                "OCR image indisponible dans le hub packagé "
                "(EasyOCR/torch non embarqués). Utilise la traduction texte, "
                "ou lance Trad-X standalone pour l'OCR."
            ) from exc

        try:
            reader = easyocr.Reader(list(langs), gpu=False, verbose=False)
        except Exception:
            # Fallback if a language pack is unsupported / missing
            reader = easyocr.Reader(["en", "fr"], gpu=False, verbose=False)
            key = ("en", "fr")
        _readers[key] = reader
        return reader


def _load_image(image_b64: str) -> Image.Image:
    raw = image_b64.strip()
    if "," in raw and raw.lower().startswith("data:"):
        raw = raw.split(",", 1)[1]
    data = base64.b64decode(raw)
    return Image.open(io.BytesIO(data)).convert("RGB")


def ocr_image(image_b64: str, source_lang: str = "auto") -> dict[str, Any]:
    try:
        img = _load_image(image_b64)
    except Exception as exc:  # noqa: BLE001
        return {"ok": False, "error": f"Image invalide: {exc}"}

    langs = engine.easyocr_langs_for(source_lang)
    try:
        reader = _get_reader(langs)
        # EasyOCR expects ndarray or path
        import numpy as np

        arr = np.array(img)
        blocks = reader.readtext(arr, detail=1, paragraph=False)
        lines: list[str] = []
        for item in blocks:
            if len(item) >= 2 and item[1]:
                lines.append(str(item[1]).strip())
        text = "\n".join(line for line in lines if line).strip()
        return {
            "ok": True,
            "text": text,
            "ocr_langs": langs,
            "blocks": len(lines),
        }
    except Exception as exc:  # noqa: BLE001
        return {"ok": False, "error": f"OCR échoué: {exc}"}


def translate_image(
    image_b64: str,
    source: str = "auto",
    target: str = "fr",
) -> dict[str, Any]:
    ocr = ocr_image(image_b64, source_lang=source)
    if not ocr.get("ok"):
        return ocr
    text = (ocr.get("text") or "").strip()
    if not text:
        return {"ok": False, "error": "Aucun texte détecté dans l'image.", "ocr_text": ""}
    tr = text_translate.translate(text, source=source, target=target)
    if not tr.get("ok"):
        return {**tr, "ocr_text": text}
    return {
        "ok": True,
        "ocr_text": text,
        "text": tr.get("text") or "",
        "source": tr.get("source"),
        "target": tr.get("target"),
        "engine": tr.get("engine"),
        "blocks": ocr.get("blocks"),
        "ocr_langs": ocr.get("ocr_langs"),
    }
