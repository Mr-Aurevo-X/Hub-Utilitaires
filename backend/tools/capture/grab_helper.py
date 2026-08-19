# Copyright (c) 2026 Mr-Aurevo-X. All rights reserved.
# SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0
# Author: Mr-Aurevo-X | https://github.com/Mr-Aurevo-X

"""Short-lived Capture grab helper — Tk overlay outside the hub WebView2 process.

Usage:
  python grab_helper.py full
  python grab_helper.py region

Writes one JSON object to stdout (UTF-8). No second chrome window for the user to keep.
"""
from __future__ import annotations

import json
import sys
from pathlib import Path

_HOST_DIR = Path(__file__).resolve().parent
if str(_HOST_DIR) not in sys.path:
    sys.path.insert(0, str(_HOST_DIR))

import annotate as mod_annotate  # noqa: E402


def _emit(payload: dict) -> int:
    sys.stdout.write(json.dumps(payload, ensure_ascii=False))
    sys.stdout.flush()
    return 0 if payload.get("ok") or payload.get("cancelled") else 1


def _result_lite(img) -> dict:
    """Path + size only — never emit multi-MB data_url on stdout (hub IPC)."""
    path = mod_annotate.save_png_temp(img)
    return {
        "ok": True,
        "path": str(path),
        "width": img.width,
        "height": img.height,
    }


def main(argv: list[str] | None = None) -> int:
    args = list(argv if argv is not None else sys.argv[1:])
    mode = (args[0] if args else "full").strip().lower()
    lang = (args[1] if len(args) > 1 else "fr").strip().lower()
    try:
        if mode in ("full", "screen", "desktop"):
            img = mod_annotate.grab_all_screens()
            return _emit(_result_lite(img))
        if mode in ("region", "area", "select"):
            full = mod_annotate.grab_all_screens()
            tip = (
                "Drag to select · Esc to cancel"
                if lang == "en"
                else "Glissez pour sélectionner · Esc pour annuler"
            )
            box = mod_annotate.pick_region_on_image(full, tip)
            if not box:
                return _emit({"ok": False, "cancelled": True, "error": "Annulé"})
            return _emit(_result_lite(full.crop(box)))
        return _emit({"ok": False, "error": f"mode inconnu: {mode}"})
    except Exception as exc:  # noqa: BLE001
        return _emit({"ok": False, "error": str(exc)})


if __name__ == "__main__":
    raise SystemExit(main())
