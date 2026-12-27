# Copyright (C) 2026 Mr-Aurevo-X
# SPDX-License-Identifier: GPL-3.0-or-later

"""ScreenshotAnnotate helpers — ImageGrab, region pick, data-URL, clipboard."""
from __future__ import annotations

import base64
import os
import re
import subprocess
import sys
import tempfile
import time
from pathlib import Path

from PIL import Image, ImageGrab, ImageTk
import hub_data
from security import powershell_exe

_DATA_URL_RE = re.compile(
    r"^data:image/(?:png|jpeg|jpg);base64,(.+)$",
    re.IGNORECASE | re.DOTALL,
)


def virtual_screen_origin() -> tuple[int, int]:
    if sys.platform != "win32":
        return 0, 0
    try:
        import ctypes

        user32 = ctypes.windll.user32
        return int(user32.GetSystemMetrics(76)), int(user32.GetSystemMetrics(77))
    except Exception:
        return 0, 0


def grab_all_screens() -> Image.Image:
    return ImageGrab.grab(all_screens=True)


def pick_region_on_image(full: Image.Image, tip_text: str) -> tuple[int, int, int, int] | None:
    """Fullscreen selection overlay. Returns crop box in image coordinates, or None."""
    import tkinter as tk

    vx, vy = virtual_screen_origin()
    result: dict[str, tuple[int, int, int, int] | None] = {"box": None}

    root = tk.Tk()
    root.overrideredirect(True)
    root.attributes("-topmost", True)
    root.geometry(f"{full.width}x{full.height}+{vx}+{vy}")
    root.configure(bg="#000000")

    canvas = tk.Canvas(
        root,
        width=full.width,
        height=full.height,
        cursor="crosshair",
        highlightthickness=0,
        bg="#000000",
    )
    canvas.pack(fill="both", expand=True)

    photo = ImageTk.PhotoImage(full)
    canvas.create_image(0, 0, anchor="nw", image=photo)
    shade_ids: list[int] = []
    rect_id: list[int | None] = [None]
    tip_id = canvas.create_text(
        max(24, full.width // 2),
        36,
        text=tip_text,
        fill="#ffffff",
        font=("Segoe UI", 14, "bold"),
    )

    def _clamp(v: int, lo: int, hi: int) -> int:
        return max(lo, min(hi, v))

    def _redraw_shade(left: int, top: int, right: int, bottom: int) -> None:
        for item in shade_ids:
            canvas.delete(item)
        shade_ids.clear()
        if top > 0:
            shade_ids.append(
                canvas.create_rectangle(0, 0, full.width, top, fill="#000000", stipple="gray50", outline="")
            )
        if bottom < full.height:
            shade_ids.append(
                canvas.create_rectangle(
                    0, bottom, full.width, full.height, fill="#000000", stipple="gray50", outline=""
                )
            )
        if left > 0:
            shade_ids.append(
                canvas.create_rectangle(0, top, left, bottom, fill="#000000", stipple="gray50", outline="")
            )
        if right < full.width:
            shade_ids.append(
                canvas.create_rectangle(
                    right, top, full.width, bottom, fill="#000000", stipple="gray50", outline=""
                )
            )
        if rect_id[0]:
            canvas.tag_raise(rect_id[0])

    shade_ids.append(
        canvas.create_rectangle(
            0, 0, full.width, full.height, fill="#000000", stipple="gray50", outline=""
        )
    )
    state = {"x0": 0, "y0": 0}

    def on_press(event: tk.Event) -> None:
        state["x0"] = _clamp(int(event.x), 0, full.width)
        state["y0"] = _clamp(int(event.y), 0, full.height)
        if rect_id[0]:
            canvas.delete(rect_id[0])
        rect_id[0] = canvas.create_rectangle(
            state["x0"], state["y0"], state["x0"], state["y0"], outline="#e03545", width=2
        )
        try:
            canvas.itemconfigure(tip_id, state="hidden")
        except tk.TclError:
            pass

    def on_drag(event: tk.Event) -> None:
        if not rect_id[0]:
            return
        x1 = _clamp(int(event.x), 0, full.width)
        y1 = _clamp(int(event.y), 0, full.height)
        left, top = min(state["x0"], x1), min(state["y0"], y1)
        right, bottom = max(state["x0"], x1), max(state["y0"], y1)
        canvas.coords(rect_id[0], left, top, right, bottom)
        _redraw_shade(left, top, right, bottom)

    def finish(box: tuple[int, int, int, int] | None) -> None:
        result["box"] = box
        root.destroy()

    def on_release(event: tk.Event) -> None:
        x1 = _clamp(int(event.x), 0, full.width)
        y1 = _clamp(int(event.y), 0, full.height)
        left, top = min(state["x0"], x1), min(state["y0"], y1)
        right, bottom = max(state["x0"], x1), max(state["y0"], y1)
        if right - left < 4 or bottom - top < 4:
            finish(None)
        else:
            finish((left, top, right, bottom))

    def on_escape(_event: tk.Event | None = None) -> None:
        finish(None)

    canvas.bind("<ButtonPress-1>", on_press)
    canvas.bind("<B1-Motion>", on_drag)
    canvas.bind("<ButtonRelease-1>", on_release)
    root.bind("<Escape>", on_escape)
    root.focus_force()
    root._photo = photo  # type: ignore[attr-defined]
    root.mainloop()
    return result["box"]


def decode_data_url(data_url: str) -> bytes:
    raw = (data_url or "").strip()
    m = _DATA_URL_RE.match(raw)
    if m:
        return base64.b64decode(m.group(1))
    return base64.b64decode(raw)


def png_to_data_url(path: Path) -> str:
    b64 = base64.b64encode(path.read_bytes()).decode("ascii")
    return f"data:image/png;base64,{b64}"


def delete_old_captures(max_age: float = 24 * 3600) -> None:
    """Forget our temporary captures. A recent one stays: a copied image is pasted from its file."""
    folder = Path(hub_data.temp_dir() or tempfile.gettempdir())
    limit = time.time() - max_age
    for prefix in ("screenshot-annotate-", "screenshot-annotated-"):
        for path in folder.glob(f"{prefix}*.png"):
            try:
                if path.lstat().st_mtime < limit:
                    path.unlink()
            except OSError:
                continue


def save_png_temp(img: Image.Image, prefix: str = "screenshot-annotate-") -> Path:
    # Elevated: in the protected data folder, never in %TEMP% (see hub_data).
    fd, tmp = tempfile.mkstemp(prefix=prefix, suffix=".png", dir=hub_data.temp_dir())
    os.close(fd)
    path = Path(tmp)
    img.save(path, format="PNG")
    return path


def write_data_url_temp(data_url: str, prefix: str = "screenshot-annotated-") -> Path:
    data = decode_data_url(data_url)
    fd, tmp = tempfile.mkstemp(prefix=prefix, suffix=".png", dir=hub_data.temp_dir())
    os.close(fd)
    path = Path(tmp)
    path.write_bytes(data)
    return path


def copy_file_clipboard(path: Path) -> bool:
    """Copy an image file to the Windows clipboard via PowerShell Set-Clipboard."""
    try:
        creationflags = 0
        if sys.platform == "win32":
            creationflags = subprocess.CREATE_NO_WINDOW  # type: ignore[attr-defined]
        # The path travels in an environment variable, never inside the script text, so no
        # quote character (ASCII or typographic) in it can end a PowerShell literal.
        cmd = "Set-Clipboard -LiteralPath $env:MRX_CLIP_PATH"
        env = dict(os.environ)
        env["MRX_CLIP_PATH"] = str(path)
        proc = subprocess.run(
            [
                powershell_exe(),
                "-NoProfile",
                "-ExecutionPolicy",
                "Bypass",
                "-Command",
                cmd,
            ],
            capture_output=True,
            text=True,
            encoding="utf-8",
            errors="replace",
            creationflags=creationflags,
            timeout=30,
            env=env,
        )
        return proc.returncode == 0
    except Exception:
        return False


def capture_result(img: Image.Image) -> dict:
    path = save_png_temp(img)
    return {
        "ok": True,
        "path": str(path),
        "data_url": png_to_data_url(path),
        "width": img.width,
        "height": img.height,
    }
