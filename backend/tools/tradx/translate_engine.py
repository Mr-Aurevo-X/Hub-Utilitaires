# Copyright (c) 2026 Mr-Aurevo-X. All rights reserved.
# SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0
# Author: Mr-Aurevo-X | https://github.com/Mr-Aurevo-X

"""Google Translate (no API key) + European language catalogue."""
from __future__ import annotations

from typing import Any

from deep_translator import GoogleTranslator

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

# EasyOCR language codes (subset that EasyOCR supports well)
EASYOCR_MAP: dict[str, str] = {
    "fr": "fr",
    "en": "en",
    "de": "de",
    "es": "es",
    "it": "it",
    "pt": "pt",
    "nl": "nl",
    "pl": "pl",
    "cs": "cs",
    "sk": "sk",
    "sl": "sl",
    "hr": "hr",
    "sr": "rs_latin",
    "bs": "bs",
    "mk": "mk",
    "bg": "bg",
    "uk": "uk",
    "ru": "ru",
    "be": "be",
    "sv": "sv",
    "no": "no",
    "da": "da",
    "fi": "fi",
    "is": "is",
    "lt": "lt",
    "lv": "lv",
    "et": "et",
    "el": "el",
    "hu": "hu",
    "sq": "sq",
    "mt": "mt",
    "ga": "ga",
    "cy": "cy",
    "eu": "eu",
    "tr": "tr",
    "ro": "ro",
    "ca": "ca",
}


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


def translate_text(text: str, source: str = "auto", target: str = "fr") -> dict[str, Any]:
    raw = (text or "").strip()
    if not raw:
        return {"ok": False, "error": "Texte vide."}
    src = (source or "auto").strip().lower()
    tgt = (target or "fr").strip().lower()
    if tgt == "auto":
        return {"ok": False, "error": "La langue cible ne peut pas être auto."}
    if src == tgt:
        return {"ok": True, "text": raw, "source": src, "target": tgt, "engine": "google"}

    try:
        parts = _chunk_text(raw)
        translated_parts: list[str] = []
        for part in parts:
            translator = GoogleTranslator(source=src, target=tgt)
            translated_parts.append(translator.translate(part) or "")
        result = "\n".join(translated_parts).strip()
        return {
            "ok": True,
            "text": result,
            "source": src,
            "target": tgt,
            "engine": "google",
            "chars": len(raw),
        }
    except Exception as exc:  # noqa: BLE001 — surface engine errors to UI
        return {"ok": False, "error": f"Traduction échouée: {exc}"}


def detect_language(text: str) -> dict[str, Any]:
    raw = (text or "").strip()
    if not raw:
        return {"ok": False, "error": "Texte vide."}
    try:
        # GoogleTranslator has no dedicated detect in all versions; translate via auto and use source
        sample = raw[:500]
        # deep-translator: use GoogleTranslator with source auto — detect via MyMemory or langdetect fallback
        from deep_translator.google import GoogleTranslator as GT

        # Attempt: google detect via unofficial endpoint used by library
        detected = GT(source="auto", target="en").translate(sample)
        _ = detected
        return {"ok": True, "language": "auto", "note": "Détection gérée à la traduction."}
    except Exception as exc:  # noqa: BLE001
        return {"ok": False, "error": str(exc)}


def easyocr_langs_for(source: str) -> list[str]:
    src = (source or "auto").strip().lower()
    if src == "auto":
        # Keep small for first-load speed; still covers most EU Latin text
        return ["en", "fr"]
    mapped = EASYOCR_MAP.get(src)
    if mapped:
        langs = [mapped]
        if mapped != "en":
            langs.append("en")
        return langs
    return ["en", "fr"]
