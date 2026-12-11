# Copyright (c) 2026 Mr-Aurevo-X. All rights reserved.
# SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0
# Author: Mr-Aurevo-X | https://github.com/Mr-Aurevo-X

"""ZipTools host API — adapted for Hub-Utilitaires in-process embed."""
from __future__ import annotations

import sys
from pathlib import Path
from typing import Any

_HOST_DIR = Path(__file__).resolve().parents[2]
if str(_HOST_DIR) not in sys.path:
    sys.path.insert(0, str(_HOST_DIR))

from tools._suite_api import ConfirmGateMixin, SuiteApiMixin, reject_system_path  # noqa: E402
from tools._pwsh import ps_escape  # noqa: E402
from suite_launch import launch_suite_app, resolve_suite_language  # noqa: E402

import os
import shutil
import subprocess
import sys
import zipfile
from pathlib import Path

import webview

_HOST_DIR = Path(__file__).resolve().parent
if str(_HOST_DIR) not in sys.path:
    sys.path.insert(0, str(_HOST_DIR))

from security import (  # noqa: E402
    assert_extract_contained,
    collect_tree_paths,
    member_path_safe,
)

DEFAULT_ACCENT = "#e03545"
ENV_ACCENT = "MRAUREVOX_ACCENT"
ENV_LANG = "MRAUREVOX_LANG"

EXTRACT_EXTS = {".zip", ".rar", ".7z", ".tar", ".tgz", ".gz", ".bz2", ".xz"}
CREATE_EXTS = {".zip", ".7z"}






def _local_appdata() -> Path:
    local = os.environ.get("LOCALAPPDATA") or str(Path.home() / "AppData" / "Local")
    return Path(local) / "Mr-Aurevo-X"






def find_7z() -> Path | None:
    """Locate 7-Zip CLI (Program Files or PATH)."""
    candidates: list[Path] = []
    for env_key in ("ProgramFiles", "ProgramFiles(x86)", "PROGRAMW6432"):
        root = os.environ.get(env_key)
        if root:
            candidates.append(Path(root) / "7-Zip" / "7z.exe")
    which = shutil.which("7z") or shutil.which("7z.exe")
    if which:
        candidates.append(Path(which))
    for p in candidates:
        try:
            if p.is_file():
                return p
        except OSError:
            continue
    return None


def _seven_zip_missing_msg(lang: str | None = None) -> str:
    lang = (lang or resolve_suite_language()).lower()
    if lang == "en":
        return (
            "7-Zip is required for this format (.rar / .7z / .tar). "
            "Install 7-Zip (Program Files\\7-Zip\\7z.exe) or add 7z to PATH."
        )
    return (
        "7-Zip est requis pour ce format (.rar / .7z / .tar). "
        "Installez 7-Zip (Program Files\\7-Zip\\7z.exe) ou ajoutez 7z au PATH."
    )


def _run_7z(args: list[str], timeout: int = 600) -> tuple[int, str, str]:
    seven = find_7z()
    if seven is None:
        return 127, "", _seven_zip_missing_msg()
    cmd = [str(seven), *args]
    proc = subprocess.run(
        cmd,
        capture_output=True,
        timeout=timeout,
        creationflags=subprocess.CREATE_NO_WINDOW if hasattr(subprocess, "CREATE_NO_WINDOW") else 0,
    )
    out = _decode_cli(proc.stdout)
    err = _decode_cli(proc.stderr)
    return proc.returncode, out, err


def _zip_unsafe_members(archive: Path) -> str | None:
    """Return first unsafe zip member name, or None if all OK."""
    with zipfile.ZipFile(archive, "r") as zf:
        for name in zf.namelist():
            if not member_path_safe(name):
                return name
    return None


def _list_7z_members(archive: Path) -> list[str] | None:
    """Best-effort member list via `7z l -slt`. None if listing fails."""
    rc, out, _err = _run_7z(["l", "-slt", str(archive)])
    if rc != 0 or not out:
        return None
    try:
        arch_names = {str(archive), str(archive.resolve())}
    except OSError:
        arch_names = {str(archive)}
    names: list[str] = []
    for line in out.splitlines():
        if not line.startswith("Path = "):
            continue
        name = line[7:].strip()
        if not name or name in arch_names:
            continue
        # Skip absolute path referring to the archive file itself
        if len(name) >= 2 and name[1] == ":" and Path(name).name == archive.name:
            continue
        names.append(name)
    return names


def _delete_escaped_paths(dest: Path, created: list[Path]) -> None:
    try:
        root = dest.resolve()
    except (OSError, RuntimeError):
        return
    for raw in created:
        entry = Path(raw)
        try:
            Path(raw).resolve().relative_to(root)
            continue
        except (OSError, RuntimeError, ValueError):
            pass
        try:
            if os.path.isjunction(entry) or (entry.is_symlink() and entry.is_dir()):
                # Remove the link only, never the folder it points to.
                os.rmdir(entry)
            elif entry.is_symlink() or entry.is_file():
                entry.unlink(missing_ok=True)
            elif entry.is_dir():
                shutil.rmtree(entry, ignore_errors=True)
        except OSError:
            pass


def _finish_extract(dest: Path, fmt: str, existing: set[str] | None = None) -> dict:
    # Only paths the extraction created are checked: a junction that was already in the
    # destination resolves outside it, and its target's files must never be deleted.
    known = existing or set()
    created = [p for p in collect_tree_paths(dest) if str(p) not in known]
    ok, err = assert_extract_contained(dest, created)
    if not ok:
        _delete_escaped_paths(dest, created)
        return {"ok": False, "error": err or "extract escaped destination"}
    return {"ok": True, "dest": str(dest), "format": fmt}


def _run_ps(script: str, timeout: int = 600) -> tuple[int, str, str]:
    cmd = [
        "powershell",
        "-NoProfile",
        "-ExecutionPolicy",
        "Bypass",
        "-Command",
        script,
    ]
    proc = subprocess.run(
        cmd,
        capture_output=True,
        timeout=timeout,
        creationflags=subprocess.CREATE_NO_WINDOW if hasattr(subprocess, "CREATE_NO_WINDOW") else 0,
    )
    return proc.returncode, _decode_cli(proc.stdout).strip(), _decode_cli(proc.stderr).strip()


def _decode_cli(data: bytes | str | None) -> str:
    """Decode Windows CLI/PowerShell bytes (UTF-8/UTF-16/OEM)."""
    if data is None:
        return ""
    if isinstance(data, str):
        return data
    if not data:
        return ""
    if data.startswith((b"\xff\xfe", b"\xfe\xff")):
        return data.decode("utf-16", errors="replace")
    if data.startswith(b"\xef\xbb\xbf"):
        return data.decode("utf-8-sig", errors="replace")
    try:
        return data.decode("utf-8")
    except UnicodeDecodeError:
        return data.decode("oem", errors="replace")


def _archive_suffix(path: Path) -> str:
    name = path.name.lower()
    if name.endswith(".tar.gz") or name.endswith(".tgz"):
        return ".tar.gz"
    if name.endswith(".tar.bz2") or name.endswith(".tbz2"):
        return ".tar.bz2"
    if name.endswith(".tar.xz"):
        return ".tar.xz"
    return path.suffix.lower()


class ZipToolsHostApi(ConfirmGateMixin, SuiteApiMixin):
    APP_NAME = "ZipTools"
    ACTIONS = ("create_archive", "extract_archive")

    def __init__(self, gate=None) -> None:
        self._window: Any = None
        self._maximized = False
        self._confirm = gate

    def seven_zip_available(self) -> dict:
        seven = find_7z()
        return {
            "ok": True,
            "available": seven is not None,
            "path": str(seven) if seven else None,
        }

    def pick_file(self, mode: str = "any") -> dict:
        if self._window is None or not hasattr(self._window, "create_file_dialog"):
            return {"ok": False, "error": "Dialogue fichier indisponible"}
        try:
            file_types: tuple[str, ...]
            m = (mode or "any").strip().lower()
            if m == "create":
                file_types = (
                    "Archives (*.zip;*.7z)",
                    "ZIP (*.zip)",
                    "7z (*.7z)",
                    "All files (*.*)",
                )
            elif m == "extract":
                file_types = (
                    "Archives (*.zip;*.rar;*.7z;*.tar;*.tgz;*.gz)",
                    "ZIP (*.zip)",
                    "RAR (*.rar)",
                    "7z (*.7z)",
                    "TAR (*.tar;*.tgz)",
                    "All files (*.*)",
                )
            else:
                file_types = ("All files (*.*)",)
            result = self._window.create_file_dialog(
                webview.OPEN_DIALOG,
                allow_multiple=False,
                file_types=file_types,
            )
            if not result:
                return {"ok": True, "path": None}
            path = result[0] if isinstance(result, (list, tuple)) else result
            return {"ok": True, "path": str(path)}
        except Exception as exc:
            return {"ok": False, "error": str(exc)}

    def pick_save_archive(self, default_name: str = "archive.zip") -> dict:
        if self._window is None or not hasattr(self._window, "create_file_dialog"):
            return {"ok": False, "error": "Dialogue fichier indisponible"}
        try:
            result = self._window.create_file_dialog(
                webview.SAVE_DIALOG,
                allow_multiple=False,
                save_filename=default_name or "archive.zip",
                file_types=(
                    "ZIP (*.zip)",
                    "7z (*.7z)",
                    "All files (*.*)",
                ),
            )
            if not result:
                return {"ok": True, "path": None}
            path = result[0] if isinstance(result, (list, tuple)) else result
            return {"ok": True, "path": str(path)}
        except Exception as exc:
            return {"ok": False, "error": str(exc)}

    def pick_folder(self) -> dict:
        if self._window is None or not hasattr(self._window, "create_file_dialog"):
            return {"ok": False, "error": "Dialogue dossier indisponible"}
        try:
            result = self._window.create_file_dialog(webview.FOLDER_DIALOG, allow_multiple=False)
            if not result:
                return {"ok": True, "path": None}
            path = result[0] if isinstance(result, (list, tuple)) else result
            return {"ok": True, "path": str(path)}
        except Exception as exc:
            return {"ok": False, "error": str(exc)}

    def create_archive(
        self, archive_path: str, folder_path: str, token: str | None = None
    ) -> dict:
        """Create .zip (always) or .7z (requires 7-Zip). No RAR create."""
        try:
            ap = Path(str(archive_path or "").strip())
            fp = Path(str(folder_path or "").strip())
            blocked = reject_system_path(ap) or reject_system_path(fp)
            if blocked:
                return {"ok": False, "error": blocked}
            payload = {"archive_path": str(ap), "folder_path": str(fp)}
            denied = self._consume("create_archive", payload, token)
            if denied is not None:
                return denied
            if not fp.is_dir():
                return {"ok": False, "error": "Dossier source introuvable" if resolve_suite_language() == "fr" else "Source folder not found"}
            ext = ap.suffix.lower()
            if ext == ".rar":
                msg = (
                    "Création RAR non prise en charge. Utilisez .zip ou .7z."
                    if resolve_suite_language() == "fr"
                    else "RAR creation is not supported. Use .zip or .7z."
                )
                return {"ok": False, "error": msg}
            if ext not in CREATE_EXTS:
                ap = ap.with_suffix(".zip")
                ext = ".zip"
            ap.parent.mkdir(parents=True, exist_ok=True)
            if ap.exists():
                ap.unlink()

            if ext == ".zip":
                base = str(ap.with_suffix(""))
                archive = shutil.make_archive(base, "zip", root_dir=str(fp))
                return {"ok": True, "archivePath": archive, "format": "zip", "bytes": Path(archive).stat().st_size}

            # .7z via 7-Zip
            if find_7z() is None:
                return {"ok": False, "error": _seven_zip_missing_msg(), "needs7z": True}
            # 7z a -t7z archive.7z .\folder\*
            rc, out, err = _run_7z(["a", "-t7z", "-y", str(ap), str(fp / "*")])
            if rc != 0 or not ap.is_file():
                return {"ok": False, "error": err or out or f"7z exit {rc}"}
            return {"ok": True, "archivePath": str(ap), "format": "7z", "bytes": ap.stat().st_size}
        except Exception as exc:
            return {"ok": False, "error": str(exc)}

    def create_zip(self, zip_path: str, folder_path: str, token: str | None = None) -> dict:
        """Backward-compatible alias → create_archive."""
        res = self.create_archive(zip_path, folder_path, token=token)
        if res.get("ok") and "archivePath" in res:
            res["zipPath"] = res["archivePath"]
        return res

    def extract_archive(
        self, archive_path: str, dest_folder: str, token: str | None = None
    ) -> dict:
        """Extract .zip/.rar/.7z/.tar with zip-slip checks (pre + post)."""
        try:
            ap = Path(str(archive_path or "").strip())
            dest = Path(str(dest_folder or "").strip())
            blocked = reject_system_path(ap) or reject_system_path(dest)
            if blocked:
                return {"ok": False, "error": blocked}
            payload = {"archive_path": str(ap), "dest_folder": str(dest)}
            denied = self._consume("extract_archive", payload, token)
            if denied is not None:
                return denied
            if not ap.is_file():
                msg = "Archive introuvable" if resolve_suite_language() == "fr" else "Archive not found"
                return {"ok": False, "error": msg}
            dest.mkdir(parents=True, exist_ok=True)
            existing = {str(p) for p in collect_tree_paths(dest)}
            suffix = _archive_suffix(ap)

            if suffix == ".zip":
                bad = _zip_unsafe_members(ap)
                if bad is not None:
                    return {
                        "ok": False,
                        "error": f"Unsafe archive member rejected: {bad}",
                    }
                # Prefer 7z argv (no PowerShell -Command); Expand-Archive as fallback
                if find_7z() is not None:
                    rc, out, err = _run_7z(["x", "-y", f"-o{dest}", str(ap)])
                    if rc != 0:
                        return {"ok": False, "error": err or out or f"7z exit {rc}"}
                else:
                    script = rf"""
$ErrorActionPreference = 'Stop'
Expand-Archive -LiteralPath '{ps_escape(ap)}' -DestinationPath '{ps_escape(dest)}' -Force
"""
                    rc, out, err = _run_ps(script)
                    if rc != 0:
                        return {"ok": False, "error": err or out or f"Expand-Archive exit {rc}"}
                return _finish_extract(dest, "zip", existing)

            # RAR / 7z / TAR (+ compressed tar) need 7-Zip
            needs_7z = suffix in {
                ".rar",
                ".7z",
                ".tar",
                ".tar.gz",
                ".tgz",
                ".tar.bz2",
                ".tbz2",
                ".tar.xz",
                ".gz",
                ".bz2",
                ".xz",
            }
            if not needs_7z:
                msg = (
                    f"Format non pris en charge : {suffix or '(aucun)'}"
                    if resolve_suite_language() == "fr"
                    else f"Unsupported format: {suffix or '(none)'}"
                )
                return {"ok": False, "error": msg}

            if find_7z() is None:
                return {"ok": False, "error": _seven_zip_missing_msg(), "needs7z": True}

            listed = _list_7z_members(ap)
            if listed is not None:
                for name in listed:
                    if not member_path_safe(name):
                        return {
                            "ok": False,
                            "error": f"Unsafe archive member rejected: {name}",
                        }

            rc, out, err = _run_7z(["x", "-y", f"-o{dest}", str(ap)])
            if rc != 0:
                return {"ok": False, "error": err or out or f"7z exit {rc}"}
            return _finish_extract(dest, suffix.lstrip("."), existing)
        except Exception as exc:
            return {"ok": False, "error": str(exc)}

    def extract_zip(self, zip_path: str, dest_folder: str) -> dict:
        """Backward-compatible alias → extract_archive."""
        return self.extract_archive(zip_path, dest_folder)

    def open_dedicated(self) -> dict:
        return launch_suite_app("ZipTools")
