# Copyright (C) 2026 Mr-Aurevo-X
# SPDX-License-Identifier: GPL-3.0-or-later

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
from suite_launch import resolve_suite_language  # noqa: E402

import contextlib
import os
import secrets
import shutil
import re
import sys
import zipfile
from pathlib import Path

import unelevated
import webview

_HOST_DIR = Path(__file__).resolve().parent
if str(_HOST_DIR) not in sys.path:
    sys.path.insert(0, str(_HOST_DIR))

from security import (  # noqa: E402
    assert_extract_contained,
    collect_tree_paths,
    is_protected_program,
    member_path_safe,
    program_files_dirs,
    powershell_exe,
)

DEFAULT_ACCENT = "#e03545"
ENV_ACCENT = "MRAUREVOX_ACCENT"
ENV_LANG = "MRAUREVOX_LANG"

EXTRACT_EXTS = {".zip", ".rar", ".7z", ".tar", ".tgz", ".gz", ".bz2", ".xz"}
CREATE_EXTS = {".zip", ".7z"}


def find_7z() -> Path | None:
    """Locate the 7-Zip CLI installed in Program Files.

    The hub runs as admin: a 7z.exe found on PATH could sit in a folder the user can write,
    so only the Program Files copy is used.
    """
    for root in program_files_dirs():
        p = Path(root) / "7-Zip" / "7z.exe"
        if is_protected_program(p):
            return p
    return None


def _seven_zip_missing_msg(lang: str | None = None) -> str:
    lang = (lang or resolve_suite_language()).lower()
    if lang == "en":
        return (
            "7-Zip is required for this format (.rar / .7z / .tar). "
            "Install 7-Zip (Program Files\\7-Zip\\7z.exe)."
        )
    return (
        "7-Zip est requis pour ce format (.rar / .7z / .tar). "
        "Installez 7-Zip (Program Files\\7-Zip\\7z.exe)."
    )


def _run_7z(args: list[str], timeout: int = 600) -> tuple[int, str, str]:
    seven = find_7z()
    if seven is None:
        return 127, "", _seven_zip_missing_msg()
    cmd = [str(seven), *args]
    # Without admin rights: a link in the archive or in the destination leads nowhere new.
    code, out, err = unelevated.run(cmd, timeout=timeout)
    return code, _decode_cli(out), _decode_cli(err)


def _zip_unsafe_members(archive: Path) -> str | None:
    """Return first unsafe zip member name (bad path or link), or None if all OK."""
    with zipfile.ZipFile(archive, "r") as zf:
        for info in zf.infolist():
            # High half: Unix mode (0xA000 = symbolic link). Low half: Windows attributes (0x400 = link).
            if (not member_path_safe(info.filename) or (info.external_attr >> 28) & 0xF == 0xA
                    or info.external_attr & 0x400):
                return info.filename
    return None


# In `7z l -slt`: the target of a link, a Unix mode "lrwx...", or L in the Windows attributes.
_LINK_LINE = re.compile(r"(?:Symbolic Link|Hard Link) = \S|(?:Mode|Attributes) = (?:.* )?l[r-][w-]|Attributes = [A-Z]*L")


def _list_7z_members(archive: Path) -> tuple[list[str], str | None, int] | None:
    """Member names via `7z l -slt`, the first one that is a link, and the announced size.

    None if listing fails."""
    rc, out, _err = _run_7z(["l", "-slt", str(archive)])
    if rc != 0 or not out:
        return None
    try:
        arch_names = {str(archive), str(archive.resolve())}
    except OSError:
        arch_names = {str(archive)}
    names: list[str] = []
    link: str | None = None
    size = 0
    for line in out.splitlines():
        if names and line.startswith("Size = ") and line[7:].strip().isdigit():
            size += int(line[7:])
        if link is None and names and _LINK_LINE.match(line):
            link = names[-1]
        if not line.startswith("Path = "):
            continue
        name = line[7:].strip()
        if not name or name in arch_names:
            continue
        # Skip absolute path referring to the archive file itself
        if len(name) >= 2 and name[1] == ":" and Path(name).name == archive.name:
            continue
        names.append(name)
    return names, link, size


_KEEP_FREE = 512 * 1024 * 1024


def _too_big(dest: Path, size: int) -> dict | None:
    """Refusal when the files announced by the archive would fill the disk (archive bomb)."""
    if size <= max(0, shutil.disk_usage(dest).free - _KEEP_FREE):
        return None
    gb = f"{size / 1024**3:.1f}"
    msg = (
        f"Pas assez de place : l'archive annonce {gb} Go une fois extraite."
        if resolve_suite_language() == "fr"
        else f"Not enough disk space: the archive announces {gb} GB once extracted."
    )
    return {"ok": False, "error": msg}


def _web_mark(archive: Path) -> bytes:
    """The "downloaded from the Internet" mark Windows put on the archive, or nothing."""
    try:
        with open(f"{archive}:Zone.Identifier", "rb") as fh:
            return fh.read(4096)
    except OSError:
        return b""


def _copy_web_mark(archive: Path, dest: Path, names: list[str]) -> None:
    """Mark the extracted files like the archive, so Windows still warns before opening them."""
    mark = _web_mark(archive)
    if not mark:
        return
    with unelevated.as_user():
        for name in names:
            path = dest / name
            try:
                if path.is_file() and not path.is_symlink():
                    with open(f"{path}:Zone.Identifier", "wb") as fh:
                        fh.write(mark)
            except OSError:  # a disk without marks (exFAT), a read-only file
                continue


def _extract_7z(archive: Path, dest: Path, names: list[str]) -> tuple[int, str, str]:
    """`7z x` that passes the web mark on (-snz). 7-Zip before 22.00 does not know -snz."""
    args = ["x", "-y", f"-o{dest}", str(archive)]
    rc, out, err = _run_7z([args[0], "-snz", *args[1:]])
    if rc == 7:  # command line refused, nothing extracted
        rc, out, err = _run_7z(args)
        if rc == 0:
            _copy_web_mark(archive, dest, names)
    return rc, out, err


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
        with unelevated.as_user():
            _delete_escaped_paths(dest, created)
        return {"ok": False, "error": err or "extract escaped destination"}
    return {"ok": True, "dest": str(dest), "format": fmt}


def _run_ps(script: str, timeout: int = 600) -> tuple[int, str, str]:
    cmd = [
        powershell_exe(),
        "-NoProfile",
        "-ExecutionPolicy",
        "Bypass",
        "-Command",
        script,
    ]
    code, out, err = unelevated.run(cmd, timeout=timeout)
    return code, _decode_cli(out).strip(), _decode_cli(err).strip()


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


def _write_zip(target: Path, folder: Path, replaced: Path) -> None:
    """The folder as a .zip, like shutil.make_archive, without `target` nor the archive it replaces."""
    with zipfile.ZipFile(target, "w", compression=zipfile.ZIP_DEFLATED) as zf:
        # By identity, not by name: a junction of the folder can lead back to the archive.
        skip = {(s.st_dev, s.st_ino) for s in (p.stat() for p in (target, replaced) if p.is_file())}
        for dirpath, dirnames, filenames in os.walk(folder):
            rel = os.path.relpath(dirpath, folder)
            for name in sorted(dirnames):
                zf.write(os.path.join(dirpath, name), os.path.normpath(os.path.join(rel, name)))
            for name in filenames:
                path = os.path.join(dirpath, name)
                if os.path.isfile(path):
                    info = os.stat(path)
                    if (info.st_dev, info.st_ino) not in skip:
                        zf.write(path, os.path.normpath(os.path.join(rel, name)))


def _relative_to(path: Path, folder: Path) -> str | None:
    """`path` from `folder` when it is inside it, else None."""
    try:
        return str(path.resolve().relative_to(folder.resolve()))
    except (OSError, ValueError):
        return None


class ZipToolsHostApi(ConfirmGateMixin, SuiteApiMixin):
    _APP_NAME = "ZipTools"
    _ACTIONS = ("create_archive", "extract_archive")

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
                # The extension is added, never swapped: "backup.v2" must not replace "backup.zip".
                ap = ap.with_name(ap.name + ".zip")
                ext = ".zip"
                if ap.exists():
                    msg = (
                        f"{ap.name} existe déjà. Choisissez ce fichier pour le remplacer, ou un autre nom."
                        if resolve_suite_language() == "fr"
                        else f"{ap.name} already exists. Pick that file to replace it, or choose another name."
                    )
                    return {"ok": False, "error": msg}
            if ext == ".7z" and find_7z() is None:
                return {"ok": False, "error": _seven_zip_missing_msg(), "needs7z": True}

            # Built next to the archive under a temporary name: the one already there is only
            # replaced once the new one is complete.
            tmp = ap.parent / f".pcc-{secrets.token_hex(8)}.tmp"
            try:
                with unelevated.as_user():
                    ap.parent.mkdir(parents=True, exist_ok=True)
                    if ext == ".zip":
                        _write_zip(tmp, fp, ap)
                if ext == ".7z":
                    # 7z a -t7z tmp .\folder\*, leaving out the archive itself if it is in there.
                    own = [f"-x!{rel}" for rel in (_relative_to(p, fp) for p in (ap, tmp)) if rel]
                    rc, out, err = _run_7z(["a", "-t7z", "-y", *own, str(tmp), str(fp / "*")])
                    if rc != 0 or not tmp.is_file():
                        return {"ok": False, "error": err or out or f"7z exit {rc}"}
                try:
                    with unelevated.as_user():
                        os.replace(tmp, ap)
                except PermissionError:  # the raw message would name the temporary file
                    msg = (
                        f"Impossible de remplacer {ap.name} : fichier ouvert ou protégé. L'ancienne archive est intacte."
                        if resolve_suite_language() == "fr"
                        else f"Cannot replace {ap.name}: the file is open or protected. The old archive is unchanged."
                    )
                    return {"ok": False, "error": msg}
            finally:
                with unelevated.as_user(), contextlib.suppress(OSError):
                    tmp.unlink(missing_ok=True)
            return {"ok": True, "archivePath": str(ap), "format": ext[1:], "bytes": ap.stat().st_size}
        except Exception as exc:
            return {"ok": False, "error": str(exc)}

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
            with unelevated.as_user():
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
                with zipfile.ZipFile(ap, "r") as zf:
                    infos = zf.infolist()
                refused = _too_big(dest, sum(i.file_size for i in infos))
                if refused:
                    return refused
                names = [i.filename for i in infos if not i.is_dir()]
                # Prefer 7z argv (no PowerShell -Command); Expand-Archive as fallback
                if find_7z() is not None:
                    rc, out, err = _extract_7z(ap, dest, names)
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
                    _copy_web_mark(ap, dest, names)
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
            if listed is None:
                return {"ok": False, "error": "7z: archive not readable"}
            names, bad, size = listed
            bad = next((n for n in names if not member_path_safe(n)), bad)
            if bad is not None:
                return {"ok": False, "error": f"Unsafe archive member rejected: {bad}"}
            refused = _too_big(dest, size)
            if refused:
                return refused

            rc, out, err = _extract_7z(ap, dest, names)
            if rc != 0:
                return {"ok": False, "error": err or out or f"7z exit {rc}"}
            return _finish_extract(dest, suffix.lstrip("."), existing)
        except Exception as exc:
            return {"ok": False, "error": str(exc)}
