# Copyright (c) 2026 Mr-Aurevo-X. All rights reserved.
# SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0
# Author: Mr-Aurevo-X | https://github.com/Mr-Aurevo-X

"""Short-lived ColorPicker eyedropper — outside the hub WebView2 process.

Usage:
  python pick_helper.py

Writes one JSON object to stdout (UTF-8). Esc cancels. Left-click samples a pixel.
"""
from __future__ import annotations

import json
import sys
import time


def _emit(payload: dict) -> int:
    sys.stdout.write(json.dumps(payload, ensure_ascii=False))
    sys.stdout.flush()
    return 0 if payload.get("ok") or payload.get("cancelled") else 1


def _sample_pixel(x: int, y: int) -> tuple[int, int, int] | None:
    if sys.platform != "win32":
        return None
    try:
        import ctypes

        user32 = ctypes.windll.user32
        gdi32 = ctypes.windll.gdi32
        hdc = user32.GetDC(0)
        if not hdc:
            return None
        try:
            color = gdi32.GetPixel(hdc, int(x), int(y))
        finally:
            user32.ReleaseDC(0, hdc)
        if color == -1 or color == 0xFFFFFFFF:
            return None
        r = color & 0xFF
        g = (color >> 8) & 0xFF
        b = (color >> 16) & 0xFF
        return int(r), int(g), int(b)
    except Exception:
        return None


def _cursor_pos() -> tuple[int, int] | None:
    if sys.platform != "win32":
        return None
    try:
        import ctypes
        from ctypes import wintypes

        class POINT(ctypes.Structure):
            _fields_ = [("x", wintypes.LONG), ("y", wintypes.LONG)]

        pt = POINT()
        if not ctypes.windll.user32.GetCursorPos(ctypes.byref(pt)):
            return None
        return int(pt.x), int(pt.y)
    except Exception:
        return None


def _key_down(vk: int) -> bool:
    if sys.platform != "win32":
        return False
    try:
        import ctypes

        return bool(ctypes.windll.user32.GetAsyncKeyState(vk) & 0x8000)
    except Exception:
        return False


def main() -> int:
    if sys.platform != "win32":
        return _emit({"ok": False, "error": "Windows uniquement"})
    VK_ESCAPE = 0x1B
    VK_LBUTTON = 0x01
    try:
        # Wait for button release from the click that started the pick.
        while _key_down(VK_LBUTTON):
            time.sleep(0.016)
        time.sleep(0.04)
        while True:
            if _key_down(VK_ESCAPE):
                return _emit({"ok": False, "cancelled": True, "error": "Annulé"})
            if _key_down(VK_LBUTTON):
                pos = _cursor_pos()
                rgb = _sample_pixel(*(pos or (0, 0))) if pos else None
                while _key_down(VK_LBUTTON):
                    time.sleep(0.016)
                if not rgb:
                    return _emit({"ok": False, "cancelled": True, "error": "Pixel invalide"})
                r, g, b = rgb
                return _emit(
                    {
                        "ok": True,
                        "cancelled": False,
                        "r": r,
                        "g": g,
                        "b": b,
                        "hex": f"#{r:02X}{g:02X}{b:02X}",
                    }
                )
            time.sleep(0.016)
    except Exception as exc:  # noqa: BLE001
        return _emit({"ok": False, "error": str(exc)})


if __name__ == "__main__":
    raise SystemExit(main())
