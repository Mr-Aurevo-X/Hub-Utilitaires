# Copyright (c) 2026 Mr-Aurevo-X. All rights reserved.
# SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0
# Author: Mr-Aurevo-X | https://github.com/Mr-Aurevo-X

"""Trad-X host API — adapted for Hub-Utilitaires in-process embed."""
from __future__ import annotations

import sys
from pathlib import Path
from typing import Any

_HOST_DIR = Path(__file__).resolve().parents[2]
if str(_HOST_DIR) not in sys.path:
    sys.path.insert(0, str(_HOST_DIR))

from tools._suite_api import SuiteApiMixin  # noqa: E402
from suite_launch import launch_suite_app, resolve_suite_accent, resolve_suite_language  # noqa: E402


from tools.tradx import image_translate as mod_image  # noqa: E402
from tools.tradx import screen_capture as mod_screen  # noqa: E402
from tools.tradx import settings as mod_settings  # noqa: E402
from tools.tradx import text_translate as mod_text  # noqa: E402
from tools.tradx import translate_engine as mod_engine  # noqa: E402
from tools.tradx import url_translate as mod_url  # noqa: E402


class TradXHostApi(SuiteApiMixin):
    APP_NAME = "Trad-X"

    def __init__(self) -> None:
        self._window: Any = None
        mod_screen.set_window_visibility_hooks(self._hide_window, self._show_window)

    def _hide_window(self) -> None:
        if self._window is not None:
            try:
                self._window.hide()
            except Exception:
                pass

    def _show_window(self) -> None:
        if self._window is not None:
            try:
                self._window.show()
                try:
                    self._window.restore()
                except Exception:
                    pass
            except Exception:
                pass

    def get_settings(self) -> dict:
        return {"ok": True, "settings": mod_settings.load_settings()}

    def save_settings(self, partial: dict | None = None) -> dict:
        return {"ok": True, "settings": mod_settings.save_settings(partial or {})}

    def list_languages(self) -> dict:
        s = mod_settings.load_settings()
        return mod_engine.list_languages(
            favorites=s.get("favorites"), recent=s.get("recent_langs")
        )

    def translate_text(self, text: str, source: str = "auto", target: str = "fr") -> dict:
        return mod_text.translate(text, source=source, target=target)

    def translate_image(self, image_b64: str, source: str = "auto", target: str = "fr") -> dict:
        return mod_image.translate_image(image_b64, source=source, target=target)

    def ocr_image(self, image_b64: str, source: str = "auto") -> dict:
        return mod_image.ocr_image(image_b64, source_lang=source)

    def extract_url(self, url: str) -> dict:
        return mod_url.extract_page(url)

    def translate_url(self, url: str, source: str = "auto", target: str = "fr") -> dict:
        return mod_url.translate_url(url, source=source, target=target)

    def capture_fullscreen(self) -> dict:
        return mod_screen.capture_primary_monitor()

    def translate_screen_crop(
        self,
        image_b64: str,
        left: float,
        top: float,
        width: float,
        height: float,
        source: str = "auto",
        target: str = "fr",
    ) -> dict:
        return mod_screen.capture_crop_and_translate(
            left, top, width, height, image_b64, source=source, target=target
        )

    def capture_screen(self, source: str = "auto", target: str = "fr") -> dict:
        return mod_screen.capture_and_translate(source=source, target=target)

    def capture_region_only(self) -> dict:
        return mod_screen.capture_primary_monitor()

    def warmup_ocr(self) -> dict:
        try:
            import base64
            import io

            from PIL import Image

            img = Image.new("RGB", (32, 32), "white")
            buf = io.BytesIO()
            img.save(buf, format="PNG")
            b64 = base64.b64encode(buf.getvalue()).decode("ascii")
            mod_image.ocr_image(b64, source_lang="en")
            return {"ok": True}
        except Exception as exc:
            return {"ok": False, "error": str(exc)}

    def get_about(self) -> dict:
        return {"ok": True, "app": "Trad-X", "version": "1.0.0", "author": "Mr-Aurevo-X"}

    def open_dedicated(self) -> dict:
        return launch_suite_app("Trad-X")
