# Copyright (c) 2026 Mr-Aurevo-X. All rights reserved.
# SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0
# Author: Mr-Aurevo-X | https://github.com/Mr-Aurevo-X

"""PassGen in-process helpers (Hub-Utilitaires Couche B)."""
from __future__ import annotations

import math
import secrets
import string
from typing import Any

WORDLIST: tuple[str, ...] = (
    "able", "acid", "acre", "act", "actor", "adapt", "adept", "adventure", "aerial", "afford",
    "agent", "agile", "aglow", "agree", "ahead", "aim", "air", "aisle", "alarm", "album",
    "alert", "alien", "alike", "alive", "alloy", "almost", "alone", "alpha", "alpine", "also",
    "altar", "alter", "amber", "amble", "amend", "amino", "amiss", "among", "amount", "ample",
    "amuse", "anchor", "angel", "anger", "angle", "angry", "ankle", "annex", "annoy", "annual",
    "answer", "anthem", "any", "apart", "apex", "apple", "apply", "apron", "aqua", "arbor",
    "arch", "arena", "argue", "arise", "armor", "army", "aroma", "array", "arrow", "art",
    "artist", "ascend", "ashen", "aside", "ask", "aspen", "asset", "atlas", "atom", "attic",
    "audio", "audit", "augur", "aunt", "aura", "autumn", "avatar", "avenue", "avid", "avoid",
    "awake", "award", "aware", "awesome", "awful", "axis", "azure", "baby", "bacon", "badge",
    "bagel", "baggy", "baker", "balance", "ball", "bamboo", "banana", "band", "bang", "bank",
    "banner", "bar", "bare", "bark", "barn", "barrel", "base", "basic", "basin", "basis",
    "basket", "batch", "bath", "baton", "battle", "beach", "bead", "beam", "bean", "bear",
    "beast", "beat", "beauty", "beaver", "become", "bed", "bee", "beef", "been", "before",
    "begin", "beige", "being", "belief", "bell", "belly", "belong", "below", "belt", "bench",
    "bend", "benefit", "berry", "best", "beta", "better", "between", "beyond", "bias", "bike",
    "bind", "biology", "bird", "birth", "bison", "bit", "bite", "bitter", "black", "blade",
    "blame", "blank", "blast", "blaze", "bleach", "bleak", "blend", "bless", "blimp", "blind",
    "blink", "bliss", "blitz", "bloat", "block", "blond", "blood", "bloom", "blossom", "blow",
    "blue", "bluff", "blunt", "blur", "blush", "board", "boast", "boat", "body", "boil",
    "bold", "bolt", "bomb", "bond", "bone", "bonus", "book", "boost", "boot", "border",
    "bore", "born", "borrow", "boss", "both", "bottle", "bottom", "bounce", "bound", "bounty",
    "bow", "bowl", "box", "boy", "brace", "brain", "brake", "branch", "brand", "brass",
    "brave", "bravo", "bread", "break", "breed", "breeze", "brew", "bribe", "brick", "bride",
    "bridge", "brief", "bright", "bring", "brisk", "broad", "broil", "broke", "bronze", "broom",
    "brother", "brown", "browse", "bruise", "brush", "bubble", "buck", "buddy", "budget", "buff",
    "bug", "build", "bulb", "bulk", "bull", "bullet", "bump", "bunch", "bundle", "bunker",
    "bunny", "burden", "bureau", "burn", "burst", "bus", "bush", "business", "busy", "butter",
    "button", "buyer", "buzz", "cabin", "cable", "cacao", "cache", "cactus", "cage", "cake",
    "calf", "call", "calm", "camel", "camera", "camp", "can", "canal", "candy", "cane",
    "cannon", "canoe", "canvas", "canyon", "capable", "cape", "capital", "captain", "car", "carbon",
    "card", "care", "cargo", "carpet", "carry", "cart", "case", "cash", "casino", "cast",
    "casual", "cat", "catalog", "catch", "category", "cattle", "caught", "cause", "caution", "cave",
    "cedar", "ceiling", "celery", "cell", "cement", "census", "century", "cereal", "certain", "chair",
    "chalk", "champion", "change", "chaos", "chapter", "charge", "charm", "chart", "chase", "cheap",
    "check", "cheese", "chef", "cherry", "chest", "chew", "chicken", "chief", "child", "chili",
    "chill", "chimney", "choice", "choose", "chop", "chorus", "chosen", "chrome", "chunk", "cinema",
    "circle", "circuit", "city", "civic", "civil", "claim", "clamp", "clap", "clarify", "claw",
    "clay", "clean", "clerk", "clever", "click", "client", "cliff", "climb", "cling", "clinic",
    "clip", "clock", "clog", "close", "cloth", "cloud", "clown", "club", "clump", "clutch",
    "coach", "coast", "coat", "cobra", "cocoa", "code", "coffee", "coil", "coin", "cold",
    "color", "column", "combat", "combine", "come", "comfort", "comic", "comma", "command", "common",
    "company", "concert", "conduct", "confirm", "congress", "connect", "consider", "control", "cook", "cool",
    "copper", "copy", "coral", "core", "corn", "correct", "cost", "cotton", "couch", "country",
    "couple", "course", "cousin", "cover", "coyote", "crack", "craft", "crane", "crash", "crater",
    "crawl", "crazy", "cream", "credit", "creek", "crew", "cricket", "crime", "crisp", "critic",
    "crop", "cross", "crowd", "crucial", "cruel", "cruise", "crumble", "crunch", "crush", "cry",
    "crystal", "cube", "culture", "cup", "cure", "curious", "current", "curtain", "curve", "cushion",
    "custom", "cute", "cycle", "dad", "daily", "damage", "damp", "dance", "danger", "daring",
    "dash", "daughter", "dawn", "day", "deal", "debate", "debris", "decade", "december", "decide",
    "decline", "decorate", "decrease", "deer", "defense", "define", "defy", "degree", "delay", "deliver",
    "demand", "demise", "denial", "dentist", "deny", "depart", "depend", "deposit", "depth", "deputy",
    "derive", "describe", "desert", "design", "desk", "despair", "destroy", "detail", "detect", "develop",
    "device", "devote", "diagram", "dial", "diamond", "diary", "dice", "diesel", "diet", "differ",
    "digital", "dignity", "dilemma", "dinner", "dinosaur", "direct", "dirt", "disagree", "discover", "disease",
    "dish", "dismiss", "disorder", "display", "distance", "divert", "divide", "divorce", "dizzy", "doctor",
    "document", "dog", "doll", "dolphin", "domain", "donate", "donkey", "donor", "door", "dose",
    "double", "dove", "draft", "dragon", "drama", "drastic", "draw", "dream", "dress", "drift",
    "drill", "drink", "drip", "drive", "drop", "drum", "dry", "duck", "dumb", "dune",
    "during", "dust", "dutch", "duty", "dwarf", "dynamic", "eager", "eagle", "early", "earn",
    "earth", "easily", "east", "easy", "echo", "ecology", "economy", "edge", "edit", "educate",
    "effort", "egg", "eight", "either", "elbow", "elder", "electric", "elegant", "element", "elephant",
    "elevator", "elite", "else", "embark", "embody", "embrace", "emerge", "emotion", "employ", "empower",
    "empty", "enable", "enact", "end", "endless", "endorse", "enemy", "energy", "enforce", "engage",
    "engine", "enhance", "enjoy", "enlist", "enough", "enrich", "enroll", "ensure", "enter", "entire",
    "entry", "envelope", "episode", "equal", "equip", "era", "erase", "erode", "erosion", "error",
    "erupt", "escape", "essay", "essence", "estate", "eternal", "ethics", "evidence", "evil", "evoke",
    "evolve", "exact", "example", "excess", "exchange", "excite", "exclude", "excuse", "execute", "exercise",
    "exhaust", "exhibit", "exile", "exist", "exit", "exotic", "expand", "expect", "expire", "explain",
    "expose", "express", "extend", "extra", "eye", "eyebrow", "fabric", "face", "faculty", "fade",
    "faint", "faith", "fall", "false", "fame", "family", "famous", "fan", "fancy", "fantasy",
    "farm", "fashion", "fat", "fatal", "father", "fatigue", "fault", "favorite", "feature", "february",
    "federal", "fee", "feed", "feel", "female", "fence", "festival", "fetch", "fever", "few",
    "fiber", "fiction", "field", "figure", "file", "film", "filter", "final", "find", "fine",
    "finger", "finish", "fire", "firm", "first", "fiscal", "fish", "fit", "fitness", "fix",
    "flag", "flame", "flash", "flat", "flavor", "flee", "flight", "flip", "float", "flock",
    "floor", "flower", "fluid", "flush", "fly", "foam", "focus", "fog", "foil", "fold",
    "follow", "food", "foot", "force", "forest", "forget", "fork", "fortune", "forum", "forward",
    "fossil", "foster", "found", "fox", "fragile", "frame", "frequent", "fresh", "friend", "fringe",
    "frog", "front", "frost", "frown", "frozen", "fruit", "fuel", "fun", "funny", "furnace",
    "fury", "future", "gadget", "gain", "galaxy", "gallery", "game", "gap", "garage", "garbage",
    "garden", "garlic", "garment", "gas", "gasp", "gate", "gather", "gauge", "gaze", "general",
    "genius", "genre", "gentle", "genuine", "gesture", "ghost", "giant", "gift", "giggle", "ginger",
    "giraffe", "girl", "give", "glad", "glance", "glare", "glass", "glide", "glimpse", "globe",
    "gloom", "glory", "glove", "glow", "glue", "goat", "goddess", "gold", "good", "goose",
    "gorilla", "gospel", "gossip", "govern", "gown", "grab", "grace", "grain", "grant", "grape",
    "grass", "gravity", "great", "green", "grid", "grief", "grit", "grocery", "group", "grow",
    "grunt", "guard", "guess", "guide", "guilt", "guitar", "gun", "gym", "habit", "hair",
)


AMBIGUOUS = set("0OIl1|`'\"\\")
SYMBOLS_SAFE = "!@#$%^&*-_=+?~"
SYMBOLS_ALL = string.punctuation


def _entropy_bits(charset_size: int, length: int) -> float:
    if charset_size < 2 or length < 1:
        return 0.0
    return round(length * math.log2(charset_size), 1)


def _strength(bits: float) -> str:
    if bits < 40:
        return "weak"
    if bits < 60:
        return "fair"
    if bits < 80:
        return "strong"
    if bits < 120:
        return "very_strong"
    return "ludicrous"


def _build_charset(
    lower: bool,
    upper: bool,
    digits: bool,
    symbols: bool,
    exclude_ambiguous: bool,
    extra_symbols: str,
) -> str:
    chars = ""
    if lower:
        chars += string.ascii_lowercase
    if upper:
        chars += string.ascii_uppercase
    if digits:
        chars += string.digits
    if symbols:
        chars += SYMBOLS_SAFE if not extra_symbols else ""
        if extra_symbols:
            chars += "".join(ch for ch in extra_symbols if ch.isprintable() and not ch.isspace())
        else:
            chars += SYMBOLS_SAFE
    if exclude_ambiguous:
        chars = "".join(ch for ch in chars if ch not in AMBIGUOUS)
    # unique preserve order
    seen: set[str] = set()
    out: list[str] = []
    for ch in chars:
        if ch not in seen:
            seen.add(ch)
            out.append(ch)
    return "".join(out)


def _ensure_classes(password: list[str], pools: list[str]) -> list[str]:
    """Guarantee at least one char from each non-empty pool."""
    if not pools or not password:
        return password
    for i, pool in enumerate(pools):
        if not pool:
            continue
        if not any(ch in pool for ch in password):
            password[i % len(password)] = secrets.choice(pool)
    secrets.SystemRandom().shuffle(password)
    return password


def generate_password(
    length: int = 20,
    lower: bool = True,
    upper: bool = True,
    digits: bool = True,
    symbols: bool = True,
    exclude_ambiguous: bool = True,
    require_each: bool = True,
    extra_symbols: str = "",
) -> dict[str, Any]:
    length = max(4, min(256, int(length or 20)))
    charset = _build_charset(lower, upper, digits, symbols, exclude_ambiguous, extra_symbols)
    if len(charset) < 2:
        return {"ok": False, "error": "Character set too small"}
    pools: list[str] = []
    if lower:
        p = "".join(c for c in string.ascii_lowercase if c in charset)
        if p:
            pools.append(p)
    if upper:
        p = "".join(c for c in string.ascii_uppercase if c in charset)
        if p:
            pools.append(p)
    if digits:
        p = "".join(c for c in string.digits if c in charset)
        if p:
            pools.append(p)
    if symbols:
        p = "".join(c for c in charset if c not in string.ascii_letters and c not in string.digits)
        if p:
            pools.append(p)

    pw = [secrets.choice(charset) for _ in range(length)]
    if require_each and pools:
        pw = _ensure_classes(pw, pools)
    text = "".join(pw)
    bits = _entropy_bits(len(charset), length)
    return {
        "ok": True,
        "password": text,
        "length": length,
        "charsetSize": len(charset),
        "entropyBits": bits,
        "strength": _strength(bits),
        "mode": "password",
    }


def generate_passphrase(
    words: int = 6,
    separator: str = "-",
    capitalize: bool = True,
    include_number: bool = True,
    include_symbol: bool = False,
) -> dict[str, Any]:
    words = max(3, min(12, int(words or 6)))
    sep = (separator or "-")[:3]
    picked = [secrets.choice(WORDLIST) for _ in range(words)]
    if capitalize:
        picked = [w.capitalize() for w in picked]
    if include_number:
        idx = secrets.randbelow(len(picked))
        picked[idx] = picked[idx] + str(secrets.randbelow(100))
    if include_symbol:
        idx = secrets.randbelow(len(picked))
        picked[idx] = picked[idx] + secrets.choice(SYMBOLS_SAFE)
    text = sep.join(picked)
    # approx entropy: log2(|list|^n) + extras
    bits = round(words * math.log2(len(WORDLIST)), 1)
    if include_number:
        bits += math.log2(100)
    if include_symbol:
        bits += math.log2(len(SYMBOLS_SAFE))
    bits = round(bits, 1)
    return {
        "ok": True,
        "password": text,
        "length": len(text),
        "wordCount": words,
        "entropyBits": bits,
        "strength": _strength(bits),
        "mode": "passphrase",
        "charsetSize": len(WORDLIST),
    }


def generate_pin(length: int = 6) -> dict[str, Any]:
    length = max(4, min(12, int(length or 6)))
    text = "".join(secrets.choice(string.digits) for _ in range(length))
    bits = _entropy_bits(10, length)
    return {
        "ok": True,
        "password": text,
        "length": length,
        "entropyBits": bits,
        "strength": _strength(bits),
        "mode": "pin",
        "charsetSize": 10,
    }


def generate_hex(length: int = 32) -> dict[str, Any]:
    length = max(8, min(128, int(length or 32)))
    if length % 2:
        length += 1
    text = secrets.token_hex(length // 2)
    bits = _entropy_bits(16, length)
    return {
        "ok": True,
        "password": text,
        "length": length,
        "entropyBits": bits,
        "strength": _strength(bits),
        "mode": "hex",
        "charsetSize": 16,
    }


def generate_pronounceable(length: int = 16) -> dict[str, Any]:
    length = max(6, min(64, int(length or 16)))
    vowels = "aeiou"
    consonants = "bcdfghjklmnpqrstvwxyz"
    parts: list[str] = []
    use_consonant = True
    for _ in range(length):
        pool = consonants if use_consonant else vowels
        parts.append(secrets.choice(pool))
        use_consonant = not use_consonant
    # sprinkle a digit + capital
    text = "".join(parts)
    chars = list(text)
    chars[0] = chars[0].upper()
    chars[secrets.randbelow(len(chars))] = secrets.choice(string.digits)
    text = "".join(chars)
    bits = _entropy_bits(len(vowels) + len(consonants), length) * 0.7  # less than full random
    bits = round(bits, 1)
    return {
        "ok": True,
        "password": text,
        "length": length,
        "entropyBits": bits,
        "strength": _strength(bits),
        "mode": "pronounceable",
        "charsetSize": len(vowels) + len(consonants),
    }



def generate(
    mode: str = "password",
    length: int = 20,
    count: int = 1,
    lower: bool = True,
    upper: bool = True,
    digits: bool = True,
    symbols: bool = True,
    excludeAmbiguous: bool = True,
    requireEach: bool = True,
    extraSymbols: str = "",
    words: int = 6,
    separator: str = "-",
    capitalize: bool = True,
    includeNumber: bool = True,
    includeSymbol: bool = False,
) -> dict:
    mode = (mode or "password").strip().lower()
    count = max(1, min(50, int(count or 1)))
    items: list[dict] = []
    for _ in range(count):
        if mode == "passphrase":
            r = generate_passphrase(words, separator, capitalize, includeNumber, includeSymbol)
        elif mode == "pin":
            r = generate_pin(length)
        elif mode == "hex":
            r = generate_hex(length)
        elif mode == "pronounceable":
            r = generate_pronounceable(length)
        else:
            r = generate_password(
                length, lower, upper, digits, symbols, excludeAmbiguous, requireEach, extraSymbols
            )
        if not r.get("ok"):
            return r
        items.append(r)
    first = items[0]
    return {
        "ok": True,
        "items": items,
        "password": first.get("password"),
        "length": first.get("length"),
        "entropyBits": first.get("entropyBits"),
        "strength": first.get("strength"),
        "mode": first.get("mode"),
        "charsetSize": first.get("charsetSize"),
        "count": len(items),
    }


def analyze(text: str) -> dict:
    text = text if isinstance(text, str) else str(text or "")
    if not text:
        return {"ok": True, "length": 0, "entropyBits": 0, "strength": "weak", "charsetSize": 0}
    classes = 0
    size = 0
    if any(c.islower() for c in text):
        classes += 1
        size += 26
    if any(c.isupper() for c in text):
        classes += 1
        size += 26
    if any(c.isdigit() for c in text):
        classes += 1
        size += 10
    if any(not c.isalnum() for c in text):
        classes += 1
        size += 32
    bits = _entropy_bits(max(size, 2), len(text))
    return {
        "ok": True,
        "length": len(text),
        "entropyBits": bits,
        "strength": _strength(bits),
        "charsetSize": size,
        "classes": classes,
    }
