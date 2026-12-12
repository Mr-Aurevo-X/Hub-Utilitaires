# Copyright (C) 2026 Mr-Aurevo-X
# SPDX-License-Identifier: GPL-3.0-or-later

"""Translation through the user's own API key (DeepL or Google Cloud Translation) + language catalogue.

Without a key, translation is off. Requests go only to the official API hosts below, over HTTPS,
without following redirects; the key travels in a header, never in the URL.
"""
from __future__ import annotations

import json
import urllib.error
import urllib.parse
import urllib.request
from typing import Any

from . import api_key as mod_key

API_URLS = {
    "deepl-free": "https://api-free.deepl.com/v2/translate",
    "deepl-pro": "https://api.deepl.com/v2/translate",
    "google": "https://translation.googleapis.com/language/translate/v2",
}
ALLOWED_HOSTS = frozenset({"api-free.deepl.com", "api.deepl.com", "translation.googleapis.com"})
TIMEOUT_S = 20

# ISO code -> French label. European-first catalogue for Trad-X.
EUROPEAN_LANGS: list[tuple[str, str, str]] = [
    # code, label_fr, group
    ("auto", "Détection auto", "special"),
    ("fr", "Français", "romance"),
    ("en", "Anglais", "germanic"),
    ("de", "Allemand", "germanic"),
    ("es", "Espagnol", "romance"),
    ("it", "Italien", "romance"),
    ("pt", "Portugais", "romance"),
    ("nl", "Néerlandais", "germanic"),
    ("ca", "Catalan", "romance"),
    ("gl", "Galicien", "romance"),
    ("ro", "Roumain", "romance"),
    ("pl", "Polonais", "slavic"),
    ("cs", "Tchèque", "slavic"),
    ("sk", "Slovaque", "slavic"),
    ("sl", "Slovène", "slavic"),
    ("hr", "Croate", "slavic"),
    ("sr", "Serbe", "slavic"),
    ("bs", "Bosniaque", "slavic"),
    ("mk", "Macédonien", "slavic"),
    ("bg", "Bulgare", "slavic"),
    ("uk", "Ukrainien", "slavic"),
    ("ru", "Russe", "slavic"),
    ("be", "Biélorusse", "slavic"),
    ("sv", "Suédois", "nordic"),
    ("no", "Norvégien", "nordic"),
    ("da", "Danois", "nordic"),
    ("fi", "Finnois", "uralic"),
    ("is", "Islandais", "nordic"),
    ("lt", "Lituanien", "baltic"),
    ("lv", "Letton", "baltic"),
    ("et", "Estonien", "uralic"),
    ("el", "Grec", "hellenic"),
    ("hu", "Hongrois", "uralic"),
    ("sq", "Albanais", "other"),
    ("mt", "Maltais", "other"),
    ("ga", "Irlandais", "celtic"),
    ("cy", "Gallois", "celtic"),
    ("eu", "Basque", "other"),
    ("tr", "Turc", "other"),
]

GROUP_LABELS_FR = {
    "special": "Spécial",
    "romance": "Romance",
    "germanic": "Germaniques",
    "slavic": "Slaves",
    "nordic": "Nordiques",
    "baltic": "Baltiques",
    "uralic": "Finno-ougriennes",
    "hellenic": "Hellénique",
    "celtic": "Celtiques",
    "other": "Autres européennes",
}

FAVORITE_DEFAULT = ["fr", "en", "de", "es", "it", "pt", "nl", "pl"]

def list_languages(favorites: list[str] | None = None, recent: list[str] | None = None) -> dict[str, Any]:
    fav = favorites or FAVORITE_DEFAULT
    rec = recent or []
    by_code = {code: {"code": code, "label": label, "group": group} for code, label, group in EUROPEAN_LANGS}
    groups: dict[str, list[dict[str, str]]] = {}
    for code, label, group in EUROPEAN_LANGS:
        if code == "auto":
            continue
        groups.setdefault(group, []).append({"code": code, "label": label})
    ordered_groups = [
        {"id": gid, "label": GROUP_LABELS_FR.get(gid, gid), "languages": langs}
        for gid, langs in groups.items()
    ]
    return {
        "ok": True,
        "favorites": [by_code[c] for c in fav if c in by_code and c != "auto"],
        "recent": [by_code[c] for c in rec if c in by_code and c != "auto"],
        "auto": by_code["auto"],
        "groups": ordered_groups,
        "all": [{"code": c, "label": label, "group": g} for c, label, g in EUROPEAN_LANGS],
    }


def _chunk_text(text: str, max_len: int = 4500) -> list[str]:
    text = text.strip()
    if not text:
        return []
    if len(text) <= max_len:
        return [text]
    chunks: list[str] = []
    buf: list[str] = []
    size = 0
    for para in text.split("\n"):
        piece = para if para else ""
        add = len(piece) + (1 if buf else 0)
        if size + add > max_len and buf:
            chunks.append("\n".join(buf))
            buf = [piece]
            size = len(piece)
        else:
            buf.append(piece)
            size += add
    if buf:
        chunks.append("\n".join(buf))
    # Hard-split oversized pieces
    out: list[str] = []
    for ch in chunks:
        if len(ch) <= max_len:
            out.append(ch)
            continue
        for i in range(0, len(ch), max_len):
            out.append(ch[i : i + max_len])
    return out


class _NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *args: Any, **kwargs: Any) -> None:
        return None


_OPENER = urllib.request.build_opener(_NoRedirect)


class ApiError(Exception):
    def __init__(self, status: int) -> None:
        super().__init__(f"HTTP {status}")
        self.status = status


def _post_json(url: str, headers: dict[str, str], payload: dict[str, Any]) -> dict[str, Any]:
    parsed = urllib.parse.urlparse(url)
    if parsed.scheme != "https" or (parsed.hostname or "").lower() not in ALLOWED_HOSTS:
        raise ValueError("host not allowed")
    req = urllib.request.Request(
        url,
        data=json.dumps(payload).encode("utf-8"),
        headers={**headers, "Content-Type": "application/json; charset=utf-8"},
        method="POST",
    )
    try:
        with _OPENER.open(req, timeout=TIMEOUT_S) as resp:
            if resp.status != 200:
                raise ApiError(resp.status)
            return json.loads(resp.read().decode("utf-8"))
    except urllib.error.HTTPError as exc:
        raise ApiError(exc.code) from None


# DeepL asks for a regional variant of a few target languages and calls Norwegian "NB".
_DEEPL_TARGET = {"en": "EN-GB", "pt": "PT-PT", "no": "NB"}


def _deepl(provider: str, key: str, parts: list[str], src: str, tgt: str) -> str:
    payload: dict[str, Any] = {"text": parts, "target_lang": _DEEPL_TARGET.get(tgt, tgt.upper())}
    if src != "auto":
        payload["source_lang"] = "NB" if src == "no" else src.upper()
    data = _post_json(API_URLS[provider], {"Authorization": f"DeepL-Auth-Key {key}"}, payload)
    return "\n".join(str(item.get("text") or "") for item in data.get("translations") or [])


def _google(key: str, parts: list[str], src: str, tgt: str) -> str:
    payload: dict[str, Any] = {"q": parts, "target": tgt, "format": "text"}
    if src != "auto":
        payload["source"] = src
    data = _post_json(API_URLS["google"], {"X-Goog-Api-Key": key}, payload)
    items = (data.get("data") or {}).get("translations") or []
    return "\n".join(str(item.get("translatedText") or "") for item in items)


_HTTP_ERRORS = {
    400: "Requête refusée par le service (langue non prise en charge ?).",
    401: "Clé API refusée par le service.",
    403: "Clé API refusée par le service.",
    429: "Trop de requêtes, réessayez plus tard.",
    456: "Quota du service atteint.",
}


def translate_text(
    text: str, source: str = "auto", target: str = "fr", credentials: tuple[str, str] | None = None
) -> dict[str, Any]:
    raw = (text or "").strip()
    if not raw:
        return {"ok": False, "error": "Texte vide."}
    src = (source or "auto").strip().lower()
    tgt = (target or "fr").strip().lower()
    if tgt == "auto":
        return {"ok": False, "error": "La langue cible ne peut pas être auto."}
    creds = credentials or mod_key.load_key()
    if creds is None:
        return {"ok": False, "code": "no_key", "error": "Traduction désactivée : aucune clé API."}
    provider, key = creds
    if src == tgt:
        return {"ok": True, "text": raw, "source": src, "target": tgt, "engine": provider}
    try:
        parts = _chunk_text(raw)
        if provider == "google":
            result = _google(key, parts, src, tgt)
        else:
            result = _deepl(provider, key, parts, src, tgt)
    except ApiError as exc:
        return {"ok": False, "error": _HTTP_ERRORS.get(exc.status, f"Traduction échouée: HTTP {exc.status}")}
    except urllib.error.URLError as exc:
        return {"ok": False, "error": f"Traduction échouée: {exc.reason}"}
    except (OSError, ValueError, AttributeError, TypeError) as exc:
        return {"ok": False, "error": f"Traduction échouée: {type(exc).__name__}"}
    return {"ok": True, "text": result.strip(), "source": src, "target": tgt, "engine": provider, "chars": len(raw)}
