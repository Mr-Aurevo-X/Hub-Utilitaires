# SPDX-License-Identifier: GPL-3.0-or-later
# Copyright (C) 2026 Mr-Aurevo-X

"""The hub runs as admin: nothing the page can call may start a program from a folder the user can write.

Run: .venv\\Scripts\\python -m unittest discover -s tests
"""

from __future__ import annotations

import ast
import os
import sys
import tempfile
import unittest
from pathlib import Path
from unittest import mock

ROOT = Path(__file__).resolve().parents[1]
for p in (ROOT, ROOT / "backend", ROOT / "tests"):
    if str(p) not in sys.path:
        sys.path.insert(0, str(p))

from _isolation import isolate  # noqa: E402

import security  # noqa: E402

LAUNCHERS = {"open_dedicated", "open_suite_app", "open_app", "launch_suite_app", "open_colorpicker"}
SPAWNERS = {"run", "Popen", "call", "check_call", "check_output"}


def _python_files() -> list[Path]:
    files = [ROOT / "host.py"]
    files += [p for p in (ROOT / "backend").rglob("*.py") if "__pycache__" not in p.parts]
    return files


class PageApiTest(unittest.TestCase):
    def test_no_launcher_is_exposed_to_the_page(self) -> None:
        from bridge import Api

        isolate(self)
        seen: set[int] = set()
        found: list[str] = []

        def walk(obj: object, path: str, depth: int) -> None:
            if id(obj) in seen or depth > 4:
                return
            seen.add(id(obj))
            for name in dir(obj):
                if name.startswith("_"):
                    continue
                try:
                    value = getattr(obj, name)
                except Exception:  # noqa: BLE001
                    continue
                if callable(value):
                    if name in LAUNCHERS:
                        found.append(f"{path}.{name}")
                elif type(value).__module__ not in ("builtins",) and hasattr(value, "__dict__"):
                    walk(value, f"{path}.{name}", depth + 1)

        walk(Api(), "api", 0)
        self.assertGreater(len(seen), 5, "the API tree was not walked")
        self.assertEqual(found, [])


class SourceTest(unittest.TestCase):
    def test_programs_are_never_started_by_a_bare_name(self) -> None:
        bad = []
        for path in _python_files():
            tree = ast.parse(path.read_text(encoding="utf-8-sig"))
            for node in ast.walk(tree):
                if not (isinstance(node, ast.Call) and isinstance(node.func, ast.Attribute)):
                    continue
                if not (isinstance(node.func.value, ast.Name) and node.func.value.id == "subprocess"):
                    continue
                if node.func.attr not in SPAWNERS or not node.args:
                    continue
                argv = node.args[0]
                first = argv.elts[0] if isinstance(argv, (ast.List, ast.Tuple)) and argv.elts else argv
                if isinstance(first, ast.Constant) and isinstance(first.value, str):
                    bad.append(f"{path.relative_to(ROOT)}:{node.lineno} {first.value!r}")
        self.assertEqual(bad, [])

    def test_os_startfile_only_in_open_unelevated(self) -> None:
        hits = []
        for path in _python_files():
            tree = ast.parse(path.read_text(encoding="utf-8-sig"))
            for fn in ast.walk(tree):
                if not isinstance(fn, ast.FunctionDef):
                    continue
                for node in ast.walk(fn):
                    if isinstance(node, ast.Attribute) and node.attr == "startfile" and fn.name != "open_unelevated":
                        hits.append(f"{path.relative_to(ROOT)}:{node.lineno} in {fn.name}")
        self.assertEqual(hits, [])


class ProtectedProgramTest(unittest.TestCase):
    def test_windows_programs_are_protected(self) -> None:
        self.assertTrue(security.is_protected_program(security.powershell_exe()))
        self.assertTrue(security.is_protected_program(security.explorer_exe()))

    def test_user_folders_are_not_protected(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            fake = Path(tmp) / "7z.exe"
            fake.write_bytes(b"MZ")
            self.assertFalse(security.is_protected_program(fake))
        self.assertFalse(security.is_protected_program(Path(security.windows_dir()) / "no-such-file.exe"))

    def test_7zip_ignores_path_and_program_files_variables(self) -> None:
        from tools.ziptools import host_api as zt

        with tempfile.TemporaryDirectory() as tmp:
            (Path(tmp) / "7-Zip").mkdir()
            planted = Path(tmp) / "7-Zip" / "7z.exe"
            planted.write_bytes(b"MZ")
            (Path(tmp) / "7z.exe").write_bytes(b"MZ")
            env = {"PATH": tmp, "ProgramFiles": tmp, "ProgramFiles(x86)": tmp, "ProgramW6432": tmp}
            with mock.patch.dict(os.environ, env):
                found = zt.find_7z()
        if found is not None:
            self.assertTrue(security.is_protected_program(found))
            self.assertFalse(str(found).startswith(tmp))



class InstallerLaunchTest(unittest.TestCase):
    def test_launch_after_setup_runs_as_the_original_user(self) -> None:
        # The "Launch" box must not hand the installer's admin token and environment to the
        # hub: it starts as the user who ran setup and asks for UAC itself.
        text = (ROOT / "installer" / "app.iss").read_text(encoding="utf-8-sig")
        section = text.split("[Run]", 1)[1].split("\n[", 1)[0]
        runs = [line for line in section.splitlines() if line.startswith("Filename:")]
        self.assertTrue(runs)
        for line in runs:
            flags = line.split("Flags:", 1)[1].split()
            self.assertIn("runasoriginaluser", flags, line)
            self.assertNotIn("runascurrentuser", flags, line)


if __name__ == "__main__":
    unittest.main()
