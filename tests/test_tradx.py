# Copyright (C) 2026 Mr-Aurevo-X
# SPDX-License-Identifier: GPL-3.0-or-later

"""Trad-X with the user's own API key. No real network call: the HTTP opener is replaced.

Run: .venv\\Scripts\\python -m unittest discover -s tests
"""

from __future__ import annotations

import io
import json
import sys
import unittest
import urllib.error
from pathlib import Path
from unittest import mock

ROOT = Path(__file__).resolve().parents[1]
for p in (ROOT, ROOT / "backend", ROOT / "tests"):
    if str(p) not in sys.path:
        sys.path.insert(0, str(p))

from _isolation import isolate  # noqa: E402

from tools.tradx import api_key as mod_key  # noqa: E402
from tools.tradx import translate_engine as engine  # noqa: E402

KEY = "test-key-0123456789abcdef:fx"


class _Resp(io.BytesIO):
    status = 200

    def __enter__(self) -> _Resp:
        return self

    def __exit__(self, *exc: object) -> None:
        self.close()


class FakeOpener:
    def __init__(self, reply: dict | None = None, status: int = 200) -> None:
        self.reply = reply or {}
        self.status = status
        self.requests: list = []

    def open(self, req, timeout=None):  # noqa: ANN001
        self.requests.append(req)
        if self.status != 200:
            raise urllib.error.HTTPError(req.full_url, self.status, "error", {}, None)
        return _Resp(json.dumps(self.reply).encode("utf-8"))


class IsolatedAppData(unittest.TestCase):
    """Never the real key: throw-away folders, and the Hub sees itself as not elevated."""

    def setUp(self) -> None:
        self.tmp = isolate(self)

    def test_key_is_in_the_sandbox(self) -> None:
        self.assertTrue(mod_key.key_path().is_relative_to(self.tmp))


class NoKeyTest(IsolatedAppData):
    def test_translation_is_off_without_a_key(self) -> None:
        fake = FakeOpener()
        with mock.patch.object(engine, "_OPENER", fake):
            res = engine.translate_text("Hello", "en", "fr")
        self.assertFalse(res["ok"])
        self.assertEqual(res["code"], "no_key")
        self.assertEqual(fake.requests, [])


class KeyStorageTest(IsolatedAppData):
    def test_round_trip_is_encrypted_and_never_exposed(self) -> None:
        mod_key.save_key("deepl-free", KEY)
        stored = mod_key.key_path().read_bytes()
        self.assertNotIn(KEY.encode(), stored)
        self.assertEqual(mod_key.load_key(), ("deepl-free", KEY))
        status = mod_key.status()
        self.assertEqual(status, {"configured": True, "provider": "deepl-free"})
        self.assertNotIn(KEY, json.dumps(status))

    def test_clear_removes_the_key(self) -> None:
        mod_key.save_key("google", KEY)
        mod_key.clear_key()
        self.assertFalse(mod_key.key_path().exists())
        self.assertEqual(mod_key.status(), {"configured": False, "provider": None})

    def test_bad_input_is_refused(self) -> None:
        with self.assertRaises(ValueError):
            mod_key.save_key("other", KEY)
        with self.assertRaises(ValueError):
            mod_key.save_key("google", "short")
        with self.assertRaises(ValueError):
            mod_key.save_key("google", "has space inside")

    def test_host_api_never_returns_the_key(self) -> None:
        from tools.tradx.host_api import TradXHostApi

        api = TradXHostApi()
        res = api.set_api_key("deepl-pro", KEY)
        self.assertTrue(res["ok"])
        self.assertNotIn(KEY, json.dumps(res))
        self.assertNotIn(KEY, json.dumps(api.get_translation_setup()))
        self.assertFalse(api.clear_api_key()["configured"])


class ProviderTest(IsolatedAppData):
    def test_deepl_free_request(self) -> None:
        fake = FakeOpener({"translations": [{"text": "Bonjour"}]})
        with mock.patch.object(engine, "_OPENER", fake):
            res = engine.translate_text("Hello", "en", "fr", credentials=("deepl-free", KEY))
        self.assertTrue(res["ok"])
        self.assertEqual(res["text"], "Bonjour")
        req = fake.requests[0]
        self.assertEqual(req.full_url, "https://api-free.deepl.com/v2/translate")
        self.assertEqual(req.get_header("Authorization"), f"DeepL-Auth-Key {KEY}")
        body = json.loads(req.data)
        self.assertEqual(body, {"text": ["Hello"], "target_lang": "FR", "source_lang": "EN"})

    def test_deepl_target_variants(self) -> None:
        fake = FakeOpener({"translations": [{"text": "x"}]})
        with mock.patch.object(engine, "_OPENER", fake):
            engine.translate_text("Bonjour", "auto", "en", credentials=("deepl-pro", KEY))
        req = fake.requests[0]
        self.assertEqual(req.full_url, "https://api.deepl.com/v2/translate")
        body = json.loads(req.data)
        self.assertEqual(body, {"text": ["Bonjour"], "target_lang": "EN-GB"})

    def test_google_key_in_header_not_url(self) -> None:
        fake = FakeOpener({"data": {"translations": [{"translatedText": "Hallo"}]}})
        with mock.patch.object(engine, "_OPENER", fake):
            res = engine.translate_text("Hello", "auto", "de", credentials=("google", KEY))
        self.assertEqual(res["text"], "Hallo")
        req = fake.requests[0]
        self.assertNotIn(KEY, req.full_url)
        self.assertEqual(req.get_header("X-goog-api-key"), KEY)
        self.assertEqual(json.loads(req.data), {"q": ["Hello"], "target": "de", "format": "text"})

    def test_errors_never_carry_the_key(self) -> None:
        for status in (400, 403, 429, 456, 500):
            fake = FakeOpener(status=status)
            with mock.patch.object(engine, "_OPENER", fake):
                res = engine.translate_text("Hello", "en", "fr", credentials=("deepl-free", KEY))
            self.assertFalse(res["ok"])
            self.assertNotIn(KEY, res["error"])

    def test_only_official_hosts(self) -> None:
        for url in ("https://example.com/v2/translate", "http://api.deepl.com/v2/translate",
                    "https://api.deepl.com.evil.test/v2/translate"):
            with self.assertRaises(ValueError):
                engine._post_json(url, {}, {})


if __name__ == "__main__":
    unittest.main()
