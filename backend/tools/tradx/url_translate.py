# Copyright (c) 2026 Mr-Aurevo-X. All rights reserved.
# SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0
# Author: Mr-Aurevo-X | https://github.com/Mr-Aurevo-X

"""Fetch URL content and translate main text."""
from __future__ import annotations

import re
from typing import Any
from urllib.parse import urlparse

import httpx
from bs4 import BeautifulSoup

from . import text_translate

_UA = (
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
    "(KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36 Trad-X/1.0"
)


def _is_blocked_fetch_host(host: str) -> bool:
    """Deny loopback / private / link-local targets (SSRF)."""
    h = (host or "").strip().lower().rstrip(".")
    if not h:
        return True
    if h == "localhost" or h.endswith(".localhost") or h.endswith(".local"):
        return True
    # Bare IPv4
    m = re.match(r"^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$", h)
    if m:
        a, b, c, d = (int(m.group(i)) for i in range(1, 5))
        if a == 127 or a == 0 or a == 10:
            return True
        if a == 169 and b == 254:
            return True
        if a == 172 and 16 <= b <= 31:
            return True
        if a == 192 and b == 168:
            return True
        if a >= 224:
            return True
    if h.startswith("[") or ":" in h:
        # IPv6 — block common local forms
        bare = h.strip("[]").lower()
        if bare in ("::1", "0:0:0:0:0:0:0:1") or bare.startswith("fe80:") or bare.startswith("fc") or bare.startswith("fd"):
            return True
    return False


def _normalize_url(url: str) -> str:
    u = (url or "").strip()
    if not u:
        return ""
    if not re.match(r"^https?://", u, re.I):
        u = "https://" + u
    return u


def extract_page(url: str) -> dict[str, Any]:
    u = _normalize_url(url)
    if not u:
        return {"ok": False, "error": "URL vide."}
    parsed = urlparse(u)
    if parsed.scheme not in ("http", "https") or not parsed.netloc:
        return {"ok": False, "error": "URL invalide."}
    host = parsed.hostname or ""
    if _is_blocked_fetch_host(host):
        return {"ok": False, "error": "Hote local / prive refuse (SSRF)."}

    try:
        with httpx.Client(follow_redirects=True, timeout=25.0, headers={"User-Agent": _UA}) as client:
            resp = client.get(u)
            resp.raise_for_status()
            # Re-check final URL after redirects
            final = urlparse(str(resp.url))
            if _is_blocked_fetch_host(final.hostname or ""):
                return {"ok": False, "error": "Redirection vers hote local / prive refusee."}
            html = resp.text
            final_url = str(resp.url)
    except Exception as exc:  # noqa: BLE001
        return {"ok": False, "error": f"Téléchargement échoué: {exc}"}

    soup = BeautifulSoup(html, "lxml")
    for tag in soup(["script", "style", "noscript", "nav", "footer", "header", "aside", "iframe", "svg"]):
        tag.decompose()

    title = ""
    if soup.title and soup.title.string:
        title = soup.title.string.strip()
    h1 = soup.find("h1")
    if h1 and h1.get_text(strip=True):
        title = title or h1.get_text(strip=True)

    main = soup.find("article") or soup.find("main") or soup.find("body")
    if main is None:
        return {"ok": False, "error": "Contenu introuvable.", "url": final_url}

    paragraphs: list[str] = []
    for el in main.find_all(["p", "h1", "h2", "h3", "li", "blockquote"]):
        t = el.get_text(" ", strip=True)
        if t and len(t) > 25:
            paragraphs.append(t)
    if not paragraphs:
        raw = main.get_text("\n", strip=True)
        paragraphs = [ln.strip() for ln in raw.splitlines() if len(ln.strip()) > 40][:80]

    # Cap volume for translation
    text = "\n\n".join(paragraphs)
    if len(text) > 12000:
        text = text[:12000] + "\n\n[…]"

    return {
        "ok": True,
        "url": final_url,
        "title": title,
        "text": text,
        "chars": len(text),
    }


def translate_url(url: str, source: str = "auto", target: str = "fr") -> dict[str, Any]:
    page = extract_page(url)
    if not page.get("ok"):
        return page
    text = page.get("text") or ""
    if not text.strip():
        return {"ok": False, "error": "Page sans texte extractible.", "url": page.get("url")}
    tr = text_translate.translate(text, source=source, target=target)
    if not tr.get("ok"):
        return {**tr, "url": page.get("url"), "title": page.get("title"), "source_text": text}
    title_tr = ""
    if page.get("title"):
        t2 = text_translate.translate(page["title"], source=source, target=target)
        if t2.get("ok"):
            title_tr = t2.get("text") or ""
    return {
        "ok": True,
        "url": page.get("url"),
        "title": page.get("title"),
        "title_translated": title_tr,
        "source_text": text,
        "text": tr.get("text") or "",
        "source": tr.get("source"),
        "target": tr.get("target"),
        "engine": tr.get("engine"),
        "chars": page.get("chars"),
    }
