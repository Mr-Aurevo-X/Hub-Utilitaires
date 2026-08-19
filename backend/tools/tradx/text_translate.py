# Copyright (c) 2026 Mr-Aurevo-X. All rights reserved.
# SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0
# Author: Mr-Aurevo-X | https://github.com/Mr-Aurevo-X

"""Plain text translation wrapper."""
from __future__ import annotations

from typing import Any

from . import settings as mod_settings
from . import translate_engine as engine


def translate(text: str, source: str = "auto", target: str = "fr") -> dict[str, Any]:
    result = engine.translate_text(text, source=source, target=target)
    if result.get("ok"):
        if source and source != "auto":
            mod_settings.remember_lang(source)
        mod_settings.remember_lang(target)
        mod_settings.save_settings({"source_lang": source or "auto", "target_lang": target or "fr"})
    return result
