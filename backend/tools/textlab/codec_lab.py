# Copyright (c) 2026 Mr-Aurevo-X. All rights reserved.
# SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0
# Author: Mr-Aurevo-X | https://github.com/Mr-Aurevo-X

"""CodecLab logic — Base64 encode/decode + UUID."""
from __future__ import annotations

import base64
import uuid
from typing import Any


def b64_encode(text: str) -> dict[str, Any]:
    try:
        raw = (text or "").encode("utf-8")
        return {"ok": True, "text": base64.b64encode(raw).decode("ascii")}
    except Exception as exc:
        return {"ok": False, "error": str(exc)}


def b64_decode(text: str) -> dict[str, Any]:
    try:
        raw = base64.b64decode((text or "").encode("ascii"), validate=False)
        return {"ok": True, "text": raw.decode("utf-8", errors="replace")}
    except Exception as exc:
        return {"ok": False, "error": str(exc)}


def new_uuid(version: int = 4) -> dict[str, Any]:
    try:
        version = int(version or 4)
        if version == 1:
            val = str(uuid.uuid1())
        else:
            val = str(uuid.uuid4())
            version = 4
        return {"ok": True, "uuid": val, "version": version}
    except Exception as exc:
        return {"ok": False, "error": str(exc)}
