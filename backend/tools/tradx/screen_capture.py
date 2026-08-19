# Copyright (c) 2026 Mr-Aurevo-X. All rights reserved.
# SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0
# Author: Mr-Aurevo-X | https://github.com/Mr-Aurevo-X

"""Screen capture via mss (no tkinter) — crop is done in the UI."""
from __future__ import annotations

import base64
import io
import time
from typing import Any, Callable

from PIL import Image

from . import image_translate

_hide_cb: Callable[[], None] | None = None
_show_cb: Callable[[], None] | None = None


def set_window_visibility_hooks(
    hide: Callable[[], None] | None,
    show: Callable[[], None] | None,
) -> None:
    global _hide_cb, _show_cb
    _hide_cb = hide
    _show_cb = show


def _image_to_b64(img: Image.Image) -> str:
    buf = io.BytesIO()
    img.save(buf, format="PNG")
    return base64.b64encode(buf.getvalue()).decode("ascii")


def capture_primary_monitor(delay_s: float = 0.35) -> dict[str, Any]:
    """Hide app briefly, grab primary monitor, restore. Returns PNG base64."""
    import mss

    try:
        if _hide_cb:
            _hide_cb()
        time.sleep(max(0.15, float(delay_s)))

        with mss.mss() as sct:
            # monitors[0] = virtual all; [1] = primary
            mon = sct.monitors[1] if len(sct.monitors) > 1 else sct.monitors[0]
            shot = sct.grab(mon)
            img = Image.frombytes("RGB", shot.size, shot.bgra, "raw", "BGRX")

        b64 = _image_to_b64(img)
        return {
            "ok": True,
            "image_b64": b64,
            "width": img.width,
            "height": img.height,
            "mime": "image/png",
            "left": int(mon.get("left", 0)),
            "top": int(mon.get("top", 0)),
        }
    except Exception as exc:  # noqa: BLE001
        return {"ok": False, "error": f"Capture échouée: {exc}"}
    finally:
        if _show_cb:
            try:
                _show_cb()
            except Exception:  # noqa: BLE001
                pass


def crop_image_b64(
    image_b64: str,
    left: float,
    top: float,
    width: float,
    height: float,
    img_w: int | None = None,
    img_h: int | None = None,
) -> dict[str, Any]:
    """Crop using normalized (0-1) or pixel coords. If img_w/h given and coords <= 1, treat as normalized."""
    try:
        raw = image_b64.strip()
        if "," in raw and raw.lower().startswith("data:"):
            raw = raw.split(",", 1)[1]
        data = base64.b64decode(raw)
        img = Image.open(io.BytesIO(data)).convert("RGB")
        w, h = img.size

        # Detect normalized vs pixel
        if (
            0 <= left <= 1
            and 0 <= top <= 1
            and 0 < width <= 1
            and 0 < height <= 1
        ):
            x0 = int(left * w)
            y0 = int(top * h)
            x1 = int((left + width) * w)
            y1 = int((top + height) * h)
        else:
            x0 = int(left)
            y0 = int(top)
            x1 = int(left + width)
            y1 = int(top + height)

        x0, y0 = max(0, x0), max(0, y0)
        x1, y1 = min(w, x1), min(h, y1)
        if x1 - x0 < 4 or y1 - y0 < 4:
            return {"ok": False, "error": "Zone trop petite."}

        cropped = img.crop((x0, y0, x1, y1))
        b64 = _image_to_b64(cropped)
        return {
            "ok": True,
            "image_b64": b64,
            "width": cropped.width,
            "height": cropped.height,
            "mime": "image/png",
        }
    except Exception as exc:  # noqa: BLE001
        return {"ok": False, "error": f"Recadrage échoué: {exc}"}


def capture_crop_and_translate(
    left: float,
    top: float,
    width: float,
    height: float,
    full_image_b64: str,
    source: str = "auto",
    target: str = "fr",
) -> dict[str, Any]:
    crop = crop_image_b64(full_image_b64, left, top, width, height)
    if not crop.get("ok"):
        return crop
    image_b64 = crop["image_b64"]
    tr = image_translate.translate_image(image_b64, source=source, target=target)
    if not tr.get("ok"):
        return {
            **tr,
            "image_b64": image_b64,
            "width": crop.get("width"),
            "height": crop.get("height"),
        }
    return {
        **tr,
        "image_b64": image_b64,
        "width": crop.get("width"),
        "height": crop.get("height"),
    }


# Back-compat name used by older API
def capture_region_to_b64(region: dict[str, int] | None = None) -> dict[str, Any]:
    if region:
        # Unexpected path — just primary for now
        return capture_primary_monitor()
    return capture_primary_monitor()


def capture_and_translate(source: str = "auto", target: str = "fr") -> dict[str, Any]:
    """Legacy: full primary → OCR whole screen (heavy). Prefer crop flow."""
    cap = capture_primary_monitor()
    if not cap.get("ok"):
        return cap
    image_b64 = cap["image_b64"]
    tr = image_translate.translate_image(image_b64, source=source, target=target)
    if not tr.get("ok"):
        return {**tr, "image_b64": image_b64, "width": cap.get("width"), "height": cap.get("height")}
    return {
        **tr,
        "image_b64": image_b64,
        "width": cap.get("width"),
        "height": cap.get("height"),
    }
