# Copyright (C) 2026 Mr-Aurevo-X
# SPDX-License-Identifier: GPL-3.0-or-later

"""The page reaches only the methods listed in backend/bridge_guard.py:PAGE_CALLS.

Run: .venv\\Scripts\\python -m unittest discover -s tests
"""

from __future__ import annotations

import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
for p in (ROOT, ROOT / "backend", ROOT / "tests"):
    if str(p) not in sys.path:
        sys.path.insert(0, str(p))

from _isolation import isolate  # noqa: E402

import bridge_guard  # noqa: E402
from backend.bridge import Api  # noqa: E402

API_MODULES = ("backend.bridge", "bridge", "tools.")


class PublishedApiTest(unittest.TestCase):
    def setUp(self) -> None:
        isolate(self)  # Api() reads the clipboard history, snippets and settings
        self.calls, self.others = bridge_guard.published_calls(Api())

    def test_published_methods_are_exactly_the_allowlist(self) -> None:
        published = set(self.calls)
        self.assertEqual(
            published - bridge_guard.PAGE_CALLS, set(), "published but not in PAGE_CALLS"
        )
        self.assertEqual(
            bridge_guard.PAGE_CALLS - published, set(), "in PAGE_CALLS but no longer published"
        )

    def test_public_attributes_are_only_api_namespaces(self) -> None:
        for name, value in self.others:
            module = type(value).__module__
            self.assertTrue(
                not callable(value) and module.startswith(API_MODULES) and type(value).__name__.endswith("Api"),
                f"{name} is public and reachable from the page: {type(value).__module__}.{type(value).__qualname__}",
            )

    def test_no_window_or_closing_hook_for_the_page(self) -> None:
        for name in self.calls:
            last = name.rsplit(".", 1)[-1]
            self.assertNotIn(last, {"set_window", "on_closing"}, name)


class GuardTest(unittest.TestCase):
    def setUp(self) -> None:
        import webview.util as util

        isolate(self)

        self.util = util
        self.saved = util.js_bridge_call
        self.seen: list[str] = []
        util.js_bridge_call = lambda window, name, param, value_id: self.seen.append(name)
        bridge_guard.install_bridge_guard()

    def tearDown(self) -> None:
        self.util.js_bridge_call = self.saved

    def test_refuses_private_dunder_and_unknown_names(self) -> None:
        for name in (
            "_x.y",
            "__class__",
            "unknown_method",
            "_window.destroy",
            "_confirm.__class__.__name__.upper",
            "utilkit.__class__.__init__.__globals__.update",
            "utilkit._apps.clear",
            "utilkit.tradx._window",
            "utilkit.clipboard._on_closing",
            "dashboard.get_kpis.__self__",
            "not_a_method",
            None,
        ):
            self.util.js_bridge_call(None, name, [], "1")
        self.assertEqual(self.seen, [])

    def test_lets_allowed_and_pywebview_calls_through(self) -> None:
        for name in ("dashboard.get_kpis", "utilkit.tradx.translate_text", "pywebviewMoveWindow"):
            self.util.js_bridge_call(None, name, [], "1")
        self.assertEqual(self.seen, ["dashboard.get_kpis", "utilkit.tradx.translate_text", "pywebviewMoveWindow"])

    def test_every_allowed_method_still_goes_through_and_resolves(self) -> None:
        api = Api()
        for name in sorted(bridge_guard.PAGE_CALLS):
            self.assertFalse(any(part.startswith("_") for part in name.split(".")), name)
            obj = api
            for part in name.split("."):
                obj = getattr(obj, part)
            self.assertTrue(callable(obj), name)
            self.util.js_bridge_call(None, name, [], "1")
        self.assertEqual(self.seen, sorted(bridge_guard.PAGE_CALLS))

    def test_platform_backends_get_the_guard(self) -> None:
        import types

        # A backend imported before the guard (it holds the original by name) is patched...
        before = types.ModuleType("webview.platforms._guard_test_before")
        before.js_bridge_call = self.util.js_bridge_call._hub_original
        sys.modules[before.__name__] = before
        try:
            bridge_guard.install_bridge_guard()
            self.assertIs(before.js_bridge_call, self.util.js_bridge_call)
        finally:
            del sys.modules[before.__name__]
        # ...and one imported after it (edgechromium, at webview.start) binds the guarded function.
        after: dict = {}
        exec("from webview.util import js_bridge_call", after)
        self.assertIs(after["js_bridge_call"], self.util.js_bridge_call)
        after["js_bridge_call"](None, "_x.y", [], "1")
        self.assertEqual(self.seen, [])

    def test_refused_call_logs_no_raw_input(self) -> None:
        with self.assertLogs("bridge_guard", level="WARNING") as logs:
            self.util.js_bridge_call(None, "_x.y\nsecret=" + "k" * 200, ["param-value"], "1")
        text = "\n".join(logs.output)
        self.assertNotIn("\nsecret", text)
        self.assertNotIn("param-value", text)
        self.assertLess(len(text), 200)

    def test_installing_twice_keeps_one_check(self) -> None:
        bridge_guard.install_bridge_guard()
        self.util.js_bridge_call(None, "dashboard.get_kpis", [], "1")
        self.assertEqual(self.seen, ["dashboard.get_kpis"])


class HostInstallsGuardTest(unittest.TestCase):
    def test_guard_is_installed_before_the_window_is_created(self) -> None:
        text = (ROOT / "host.py").read_text(encoding="utf-8-sig")
        self.assertIn("install_bridge_guard()", text)
        self.assertLess(text.index("install_bridge_guard()"), text.index("create_tool_window("))


class TradXKeyNotInMemoryTest(unittest.TestCase):
    def test_saved_key_is_in_no_attribute(self) -> None:
        key = "test-key-not-real-0123456789:fx"
        isolate(self)
        api = Api()
        res = api.utilkit.tradx.set_api_key("deepl-free", key)
        self.assertTrue(res.get("ok"), res)
        self.assertNotIn(key, repr(api.utilkit.tradx.get_translation_setup()))
        self.assertFalse(_holds(api, key), "the API key is kept in an attribute")


def _holds(obj: object, needle: str, depth: int = 0, seen: set[int] | None = None) -> bool:
    seen = set() if seen is None else seen
    if id(obj) in seen or depth > 6:
        return False
    seen.add(id(obj))
    if isinstance(obj, (str, bytes)):
        return needle in (obj if isinstance(obj, str) else obj.decode("latin-1"))
    if isinstance(obj, dict):
        return any(_holds(k, needle, depth + 1, seen) or _holds(v, needle, depth + 1, seen) for k, v in obj.items())
    if isinstance(obj, (list, tuple, set, frozenset)):
        return any(_holds(v, needle, depth + 1, seen) for v in obj)
    attrs = getattr(obj, "__dict__", None)
    return bool(attrs) and any(_holds(v, needle, depth + 1, seen) for v in attrs.values())


if __name__ == "__main__":
    unittest.main()
