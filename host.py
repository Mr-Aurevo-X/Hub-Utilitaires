# Copyright (C) 2026 Mr-Aurevo-X
# SPDX-License-Identifier: GPL-3.0-or-later

"""Hub-Utilitaires — entry WebView2 (flatten: host.py + backend/)."""

from __future__ import annotations

__author__ = "Mr-Aurevo-X"

import argparse
import ctypes
import os
import sys
from pathlib import Path

import webview

_HUB_ROOT = Path(__file__).resolve().parent
_BACKEND = _HUB_ROOT / "backend"
for _p in (_HUB_ROOT, _BACKEND):
    if str(_p) not in sys.path:
        sys.path.insert(0, str(_p))

from backend.bridge import HUB_TITLE, Api  # noqa: E402
import hub_data  # noqa: E402
from bridge_guard import install_bridge_guard  # noqa: E402
from security import windows_dir  # noqa: E402
from webview_storage import (  # noqa: E402
    drop_webview2_env,
    keep_profile_on_close,
    prepare_webview_data_dir,
    use_webview_data_dir,
)
from window_chrome import create_tool_window  # noqa: E402

DEFAULT_WIDTH = 1120
DEFAULT_HEIGHT = 740


def app_dir() -> Path:
    if getattr(sys, "frozen", False):
        return Path(sys.executable).resolve().parent
    return _HUB_ROOT


def ui_dir() -> Path:
    # The packaged exe runs elevated: only serve the UI bundled inside it, never a
    # ui\ folder that someone dropped next to the exe.
    if getattr(sys, "frozen", False):
        base = Path(getattr(sys, "_MEIPASS", app_dir()))
        nested = base / "ui"
        return nested if nested.is_dir() else base
    return app_dir() / "ui"


def is_admin() -> bool:
    try:
        return bool(ctypes.windll.shell32.IsUserAnAdmin())
    except Exception:
        return False


def _relaunch_as_admin() -> bool:
    """Relaunch elevated via UAC. True if elevated process started."""
    try:
        frozen = bool(getattr(sys, "frozen", False))
        executable = sys.executable
        if frozen:
            params = " ".join(f'"{a}"' for a in sys.argv[1:])
        else:
            script = str(Path(sys.argv[0]).resolve())
            rest = " ".join(f'"{a}"' for a in sys.argv[1:])
            params = f'"{script}"' + (f" {rest}" if rest else "")
        rc = ctypes.windll.shell32.ShellExecuteW(None, "runas", executable, params, None, 1)
        return int(rc) > 32
    except Exception:
        return False



# Short-lived helpers run by the frozen exe itself (see tools/capture and tools/colorpicker):
# the elevated hub never looks up an interpreter on PATH.
_HELPERS = {
    "capture-grab": "tools.capture.grab_helper",
    "colorpicker-pick": "tools.colorpicker.pick_helper",
}


def _run_helper(argv: list[str]) -> int | None:
    if len(argv) < 3 or argv[1] != "--helper" or argv[2] not in _HELPERS:
        return None
    import importlib

    if sys.stdout is None:
        # Windowed build: bind stdout to the pipe the hub passed in.
        import msvcrt

        handle = ctypes.windll.kernel32.GetStdHandle(-11)
        sys.stdout = open(msvcrt.open_osfhandle(handle, os.O_WRONLY), "w", encoding="utf-8")
    module = importlib.import_module(_HELPERS[argv[2]])
    sys.argv = [argv[0], *argv[3:]]
    return int(module.main() or 0)


def _trust_windows_tools() -> None:
    """Make the programs the admin hub starts come from Windows, not from folders the user can write.

    Windows PowerShell 5.1 loads modules from the user's Documents folder first; with
    PSModulePath set for the process it keeps only $PSHOME and Program Files. Windows folders
    go first on PATH, so a program started by its bare name is the system one.
    """
    windir = windows_dir()
    os.environ["SystemRoot"] = os.environ["windir"] = windir
    sys32 = os.path.join(windir, "System32")
    os.environ["PSModulePath"] = os.path.join(sys32, "WindowsPowerShell", "v1.0", "Modules")
    first = [sys32, windir, os.path.join(sys32, "Wbem"), os.path.join(sys32, "WindowsPowerShell", "v1.0")]
    rest = [p for p in os.environ.get("PATH", "").split(os.pathsep) if p and p not in first]
    os.environ["PATH"] = os.pathsep.join(first + rest)


def _startup_error(text: str) -> None:
    # The packaged exe has no console: show why it stops.
    try:
        ctypes.windll.user32.MessageBoxW(None, text, HUB_TITLE, 0x10)
    except (AttributeError, OSError):
        pass


def _parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(add_help=False)
    parser.add_argument("--view", default="", help="Boot module view id (hash deep-link)")
    return parser.parse_args()


def main() -> None:
    _trust_windows_tools()
    helper_rc = _run_helper(sys.argv)
    if helper_rc is not None:
        raise SystemExit(helper_rc)
    args = _parse_args()
    capture_mode = os.environ.get("HUB_CAPTURE", "").strip() == "1"
    if not capture_mode and not is_admin():
        if _relaunch_as_admin():
            raise SystemExit(0)
        _startup_error(
            f"{HUB_TITLE} nécessite les droits administrateur.\n{HUB_TITLE} requires administrator rights."
        )
        raise SystemExit(1)
    index = ui_dir() / "index.html"
    if not index.is_file():
        raise SystemExit(f"UI introuvable: {index}")
    url = index.as_uri()
    view = (args.view or "").strip().lstrip("#")
    if view:
        url = f"{url}#{view}"
    try:
        # Elevated: %ProgramData%\Mr-Aurevo-X\Hub-Utilitaires\WebView2\<SID> (see
        # backend/admin_folders.py). Not elevated (HUB_CAPTURE): %LOCALAPPDATA%.
        elevated = is_admin()
        storage = prepare_webview_data_dir(elevated=elevated)
    except OSError as exc:
        _startup_error(f"WebView2 data folder refused: {exc}")
        raise SystemExit(f"{HUB_TITLE}: {exc}") from exc
    try:
        # Elevated: the Hub's own files go to %ProgramData%\...\Data\<SID>; files an older
        # version left under %LOCALAPPDATA% are copied there once (see backend/hub_data.py).
        hub_data.copy_old_files()
    except OSError as exc:
        _startup_error(f"Hub data folder refused: {exc}")
        raise SystemExit(f"{HUB_TITLE}: {exc}") from exc
    api = Api()
    install_bridge_guard()
    create_tool_window(
        title=HUB_TITLE,
        url=url,
        js_api=api,
        width=DEFAULT_WIDTH,
        height=DEFAULT_HEIGHT,
        background_color="#030304",
    )
    # WebView2 data never in %TEMP% (see backend/webview_storage.py).
    use_webview_data_dir(storage)
    if elevated:
        # The elevated Hub never deletes in the profile folder, which the user can write.
        drop_webview2_env()
        keep_profile_on_close()
    webview.start(private_mode=True)
    # Honour the Clip "clear history on exit" setting (on by default).
    api.utilkit.clipboard._on_closing()


if __name__ == "__main__":
    main()
