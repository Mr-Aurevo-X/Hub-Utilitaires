# Copyright (C) 2026 Mr-Aurevo-X
# SPDX-License-Identifier: GPL-3.0-or-later

"""Let the page call only the methods listed in PAGE_CALLS.

pywebview 5.4 publishes the public methods of ``js_api`` to the page, but its bridge
(``webview.util.js_bridge_call``) resolves any dotted name the page sends with ``getattr``:
private names and dunders included (``_window...``, ``x.__class__.__init__.__globals__...``).
The Hub runs as administrator, so a script in the page must not get that far.
``install_bridge_guard()`` wraps the bridge: a name outside PAGE_CALLS, other than pywebview's
own three internal calls, is refused and nothing runs.

The names are exact strings, compared whole. A dotted name such as ``utilkit.tradx.translate_text``
is one fixed path through public API namespaces, as pywebview itself publishes it; no part of a
name sent by the page is resolved on its own, so ``_x.y``, ``__class__`` or ``utilkit.__dict__`` never match.

tests/test_bridge_guard.py fails when the API publishes a method that is not listed here,
or a public attribute that is not an API namespace. Adding a method for the page means
adding its name here, on purpose.
"""
from __future__ import annotations

import inspect
import logging
import re
import sys
from typing import Any

PYWEBVIEW_CALLS = frozenset({"pywebviewMoveWindow", "pywebviewEventHandler", "pywebviewAsyncCallback"})

PAGE_CALLS = frozenset({
    # hub
    "check_latest_release", "copy_crypto_address", "get_about_local_paths", "get_app_version",
    "get_suite_accent", "get_suite_language", "get_suite_settings", "get_update_check_pref",
    "get_window_bounds", "is_admin", "list_crypto_donations", "module_catalog",
    "open_release_page", "open_support_url", "set_suite_language", "set_update_check_pref",
    "set_window_bounds", "set_window_title", "window_close", "window_minimize",
    "window_start_drag", "window_start_resize", "window_toggle_maximize",
    # dashboard
    "dashboard.get_kpis", "dashboard.list_modules",
    # mediakit
    "mediakit.list_apps",
    # mediakit.audiodevice
    "mediakit.audiodevice.get_suite_accent", "mediakit.audiodevice.get_suite_language",
    "mediakit.audiodevice.get_suite_settings", "mediakit.audiodevice.is_admin",
    "mediakit.audiodevice.list_devices", "mediakit.audiodevice.open_mmsys",
    # mediakit.capture
    "mediakit.capture.capture_region", "mediakit.capture.capture_screen",
    "mediakit.capture.copy_image", "mediakit.capture.copy_to_clipboard",
    "mediakit.capture.get_suite_accent", "mediakit.capture.get_suite_language",
    "mediakit.capture.get_suite_settings", "mediakit.capture.is_admin",
    "mediakit.capture.save_annotated", "mediakit.capture.save_png",
    # mediakit.colorpicker
    "mediakit.colorpicker.get_last_color", "mediakit.colorpicker.get_suite_accent",
    "mediakit.colorpicker.get_suite_language", "mediakit.colorpicker.get_suite_settings",
    "mediakit.colorpicker.is_admin", "mediakit.colorpicker.start_screen_pick",
    # mediakit.fontmanager
    "mediakit.fontmanager.get_suite_accent", "mediakit.fontmanager.get_suite_language",
    "mediakit.fontmanager.get_suite_settings", "mediakit.fontmanager.is_admin",
    "mediakit.fontmanager.list_fonts", "mediakit.fontmanager.open_folder",
    # mediakit.imgbatch
    "mediakit.imgbatch.get_suite_accent", "mediakit.imgbatch.get_suite_language",
    "mediakit.imgbatch.get_suite_settings", "mediakit.imgbatch.is_admin",
    "mediakit.imgbatch.open_folder", "mediakit.imgbatch.pick_files",
    "mediakit.imgbatch.pick_folder", "mediakit.imgbatch.process_batch",
    # mediakit.monitorinfo
    "mediakit.monitorinfo.get_suite_accent", "mediakit.monitorinfo.get_suite_language",
    "mediakit.monitorinfo.get_suite_settings", "mediakit.monitorinfo.is_admin",
    "mediakit.monitorinfo.list_monitors",
    # mediakit.wallpaperpick
    "mediakit.wallpaperpick.get_history", "mediakit.wallpaperpick.get_suite_accent",
    "mediakit.wallpaperpick.get_suite_language", "mediakit.wallpaperpick.get_suite_settings",
    "mediakit.wallpaperpick.is_admin", "mediakit.wallpaperpick.pick_file",
    "mediakit.wallpaperpick.prepare_action", "mediakit.wallpaperpick.set_wallpaper",
    "mediakit.wallpaperpick.status",
    # utilkit
    "utilkit.list_apps",
    # utilkit.clipboard
    "utilkit.clipboard.clear_history", "utilkit.clipboard.copy_text",
    "utilkit.clipboard.delete_snippet", "utilkit.clipboard.get_app_settings",
    "utilkit.clipboard.get_history", "utilkit.clipboard.get_live_expand",
    "utilkit.clipboard.get_suite_accent", "utilkit.clipboard.get_suite_language",
    "utilkit.clipboard.get_suite_settings", "utilkit.clipboard.is_admin",
    "utilkit.clipboard.list_snippets", "utilkit.clipboard.pin_item",
    "utilkit.clipboard.poll_clipboard", "utilkit.clipboard.save_snippet",
    "utilkit.clipboard.set_app_settings", "utilkit.clipboard.set_live_expand",
    # utilkit.focusblock
    "utilkit.focusblock.disable_block", "utilkit.focusblock.enable_block",
    "utilkit.focusblock.get_config", "utilkit.focusblock.get_suite_accent",
    "utilkit.focusblock.get_suite_language", "utilkit.focusblock.get_suite_settings",
    "utilkit.focusblock.is_admin", "utilkit.focusblock.prepare_action",
    "utilkit.focusblock.set_config", "utilkit.focusblock.status",
    # utilkit.hotkeylist
    "utilkit.hotkeylist.get_suite_accent", "utilkit.hotkeylist.get_suite_language",
    "utilkit.hotkeylist.get_suite_settings", "utilkit.hotkeylist.is_admin",
    "utilkit.hotkeylist.list_hotkeys",
    # utilkit.inboxsort
    "utilkit.inboxsort.apply_sort", "utilkit.inboxsort.can_undo", "utilkit.inboxsort.get_boot",
    "utilkit.inboxsort.get_config", "utilkit.inboxsort.get_suite_accent",
    "utilkit.inboxsort.get_suite_language", "utilkit.inboxsort.get_suite_settings",
    "utilkit.inboxsort.is_admin", "utilkit.inboxsort.pick_folder",
    "utilkit.inboxsort.prepare_action", "utilkit.inboxsort.preview_sort",
    "utilkit.inboxsort.save_config", "utilkit.inboxsort.sort_inbox", "utilkit.inboxsort.undo_last",
    "utilkit.inboxsort.undo_last_sort",
    # utilkit.linkkit
    "utilkit.linkkit.create_junction", "utilkit.linkkit.create_lnk",
    "utilkit.linkkit.create_symlink", "utilkit.linkkit.delete_shortcut",
    "utilkit.linkkit.get_suite_accent", "utilkit.linkkit.get_suite_language",
    "utilkit.linkkit.get_suite_settings", "utilkit.linkkit.is_admin",
    "utilkit.linkkit.path_exists", "utilkit.linkkit.prepare_action", "utilkit.linkkit.scan_broken",
    # utilkit.passgen
    "utilkit.passgen.analyze", "utilkit.passgen.copy_text", "utilkit.passgen.generate",
    "utilkit.passgen.get_suite_accent", "utilkit.passgen.get_suite_language",
    "utilkit.passgen.get_suite_settings", "utilkit.passgen.is_admin",
    # utilkit.pdfkit
    "utilkit.pdfkit.compress_pdf", "utilkit.pdfkit.get_suite_accent",
    "utilkit.pdfkit.get_suite_language", "utilkit.pdfkit.get_suite_settings",
    "utilkit.pdfkit.is_admin", "utilkit.pdfkit.merge_pdfs", "utilkit.pdfkit.open_folder",
    "utilkit.pdfkit.pick_files", "utilkit.pdfkit.pick_folder", "utilkit.pdfkit.pick_save",
    "utilkit.pdfkit.split_pdf",
    # utilkit.renamer
    "utilkit.renamer.apply_rename", "utilkit.renamer.can_undo", "utilkit.renamer.get_suite_accent",
    "utilkit.renamer.get_suite_language", "utilkit.renamer.get_suite_settings",
    "utilkit.renamer.is_admin", "utilkit.renamer.pick_folder", "utilkit.renamer.prepare_action",
    "utilkit.renamer.preview_rename", "utilkit.renamer.undo_last_rename",
    # utilkit.shellkit
    "utilkit.shellkit.get_suite_accent", "utilkit.shellkit.get_suite_language",
    "utilkit.shellkit.get_suite_settings", "utilkit.shellkit.is_admin",
    "utilkit.shellkit.list_tools", "utilkit.shellkit.open_tool",
    # utilkit.textlab
    "utilkit.textlab.b64_decode", "utilkit.textlab.b64_encode", "utilkit.textlab.diff_texts",
    "utilkit.textlab.format_json", "utilkit.textlab.get_suite_accent",
    "utilkit.textlab.get_suite_language", "utilkit.textlab.get_suite_settings",
    "utilkit.textlab.is_admin", "utilkit.textlab.minify", "utilkit.textlab.new_uuid",
    "utilkit.textlab.pretty", "utilkit.textlab.test_regex", "utilkit.textlab.validate",
    # utilkit.tradx
    "utilkit.tradx.clear_api_key", "utilkit.tradx.get_settings", "utilkit.tradx.get_suite_accent",
    "utilkit.tradx.get_suite_language", "utilkit.tradx.get_suite_settings",
    "utilkit.tradx.get_translation_setup", "utilkit.tradx.is_admin",
    "utilkit.tradx.list_languages", "utilkit.tradx.save_settings", "utilkit.tradx.set_api_key",
    "utilkit.tradx.translate_text",
    # utilkit.ziptools
    "utilkit.ziptools.create_archive", "utilkit.ziptools.extract_archive",
    "utilkit.ziptools.get_suite_accent", "utilkit.ziptools.get_suite_language",
    "utilkit.ziptools.get_suite_settings", "utilkit.ziptools.is_admin",
    "utilkit.ziptools.pick_file", "utilkit.ziptools.pick_folder",
    "utilkit.ziptools.pick_save_archive", "utilkit.ziptools.prepare_action",
    "utilkit.ziptools.seven_zip_available",
})

_log = logging.getLogger(__name__)


def _safe_name(func_name: Any) -> str:
    if not isinstance(func_name, str):
        return f"<{type(func_name).__name__}>"
    return re.sub(r"[^A-Za-z0-9_.]", "?", func_name[:80])


def is_allowed(func_name: Any) -> bool:
    return isinstance(func_name, str) and (func_name in PAGE_CALLS or func_name in PYWEBVIEW_CALLS)


def published_calls(api: Any) -> tuple[dict[str, list[str]], list[tuple[str, Any]]]:
    """Walk ``api`` like ``webview.util.inject_pywebview`` does.

    Returns the published methods (name -> parameters) and every other public attribute
    the walk reaches (name, value).
    """
    seen: list[Any] = []
    calls: dict[str, list[str]] = {}
    others: list[tuple[str, Any]] = []

    def walk(obj: Any, base: str) -> None:
        if any(o is obj for o in seen):
            return
        seen.append(obj)
        for name in dir(obj):
            if name.startswith("_"):
                continue
            full = f"{base}.{name}" if base else name
            attr = getattr(obj, name)
            if inspect.ismethod(attr):
                calls[full] = list(inspect.getfullargspec(attr).args)[1:]
                continue
            others.append((full, attr))
            if inspect.isclass(attr) or (not callable(attr) and hasattr(attr, "__module__")):
                walk(attr, full)

    walk(api, "")
    return calls, others


def install_bridge_guard() -> None:
    """Replace pywebview's bridge entry point by one that checks PAGE_CALLS first."""
    import webview.util as util

    original = getattr(util.js_bridge_call, "_hub_original", util.js_bridge_call)

    def guarded_js_bridge_call(window: Any, func_name: Any, *args: Any, **kwargs: Any) -> None:
        if not is_allowed(func_name):
            # Log a name only, cut and stripped of anything but name characters; never the parameters.
            _log.warning("bridge call refused: %s", _safe_name(func_name))
            return None
        return original(window, func_name, *args, **kwargs)

    guarded_js_bridge_call._hub_original = original  # type: ignore[attr-defined]
    util.js_bridge_call = guarded_js_bridge_call
    # Platform modules import the function by name: patch the ones already loaded;
    # the ones loaded later pick up the guarded function from webview.util.
    for name, mod in list(sys.modules.items()):
        if name.startswith("webview.platforms.") and getattr(mod, "js_bridge_call", None) is original:
            mod.js_bridge_call = guarded_js_bridge_call
