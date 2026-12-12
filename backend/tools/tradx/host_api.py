# Copyright (C) 2026 Mr-Aurevo-X
# SPDX-License-Identifier: GPL-3.0-or-later

"""Trad-X host API — adapted for Hub-Utilitaires in-process embed."""
from __future__ import annotations

import sys
from pathlib import Path
from typing import Any

_HOST_DIR = Path(__file__).resolve().parents[2]
if str(_HOST_DIR) not in sys.path:
    sys.path.insert(0, str(_HOST_DIR))

from tools._suite_api import SuiteApiMixin  # noqa: E402
from tools.tradx import api_key as mod_key  # noqa: E402
from tools.tradx import settings as mod_settings  # noqa: E402
from tools.tradx import text_translate as mod_text  # noqa: E402
from tools.tradx import translate_engine as mod_engine  # noqa: E402


class TradXHostApi(SuiteApiMixin):
    _APP_NAME = "Trad-X"

    def __init__(self) -> None:
        self._window: Any = None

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

    def get_translation_setup(self) -> dict:
        return {"ok": True, **mod_key.status()}

    def set_api_key(self, provider: str = "", key: str = "") -> dict:
        try:
            mod_key.save_key(provider, key)
        except ValueError as exc:
            msg = "Service de traduction inconnu." if str(exc) == "provider" else "Clé API invalide."
            return {"ok": False, "error": msg}
        except OSError:
            return {"ok": False, "error": "Impossible d'enregistrer la clé."}
        return {"ok": True, **mod_key.status()}

    def clear_api_key(self) -> dict:
        mod_key.clear_key()
        return {"ok": True, **mod_key.status()}
