# Copyright (C) 2026 Mr-Aurevo-X
# SPDX-License-Identifier: GPL-3.0-or-later
"""Elevated, the Hub writes nothing where the user can (%LOCALAPPDATA%, %TEMP%): its own
files go to %ProgramData%\\Mr-Aurevo-X\\Hub-Utilitaires\\Data\\<SID> (see backend/hub_data.py).

Run: .venv\\Scripts\\python -m unittest discover -s tests
"""

from __future__ import annotations

import json
import os
import re
import subprocess
import sys
import tempfile
import unittest
import unittest.mock
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "backend"))
sys.path.insert(0, str(ROOT / "tests"))

import admin_folders  # noqa: E402
import hub_data  # noqa: E402
from _isolation import isolate  # noqa: E402


def _junction(link: Path, target: Path) -> bool:
    made = subprocess.run(["cmd", "/c", "mklink", "/J", str(link), str(target)],
                          capture_output=True, check=False)
    return made.returncode == 0


def _files(root: Path) -> list[str]:
    return sorted(str(p.relative_to(root)) for p in root.rglob("*"))


class SandboxTest(unittest.TestCase):
    """The sandbox every test that runs app code uses (tests/_isolation.py)."""

    def test_nothing_points_to_the_real_profile(self) -> None:
        real_home = Path.home()
        tmp = isolate(self)
        self.assertNotEqual(Path.home(), real_home)
        for path in (hub_data.data_root(), hub_data.tradx_dir(), Path(tempfile.gettempdir()), Path.home()):
            self.assertTrue(path.resolve().is_relative_to(tmp), path)
        self.assertIsNone(hub_data.temp_dir())  # not elevated: never the real ProgramData
        with self.assertRaises(AssertionError):
            admin_folders.program_data()
        from tools.clipboard import live_expand
        with self.assertRaises(AssertionError):
            live_expand.get_expander(list).set_enabled(True)


class DataDirRightsTest(unittest.TestCase):
    def setUp(self) -> None:
        self.base = isolate(self) / "ProgramData"
        self.base.mkdir()
        self.sid = admin_folders.current_user_sid()
        self.me = frozenset({self.sid})
        self.parent = admin_folders.PARENT_SDDL + f"(A;OICI;FA;;;{self.sid})"

    def test_leaf_only_administrators_write_the_user_reads(self) -> None:
        leaf = admin_folders.elevated_data_dir(self.base, self.sid, self.me, self.parent)
        self.assertEqual(leaf, self.base / "Mr-Aurevo-X" / "Hub-Utilitaires" / "Data" / self.sid)
        dacl = admin_folders.dacl_sddl(leaf)
        self.assertEqual(dacl, admin_folders.DATA_LEAF_SDDL.format(sid=self.sid))
        self.assertNotIn(";;;BU)", dacl)  # other users: nothing (Trad-X key included)
        self.assertNotIn(";;;WD)", dacl)
        with self.assertRaises(PermissionError):  # this test runs without admin rights
            (leaf / "x.json").write_text("{}", encoding="utf-8")
        self.assertEqual(admin_folders.elevated_data_dir(self.base, self.sid, self.me, self.parent), leaf)

    def test_user_mask_has_no_write_right(self) -> None:
        self.assertEqual(admin_folders.DATA_LEAF_SDDL,
                         "D:P(A;OICI;FA;;;SY)(A;OICI;FA;;;BA)(A;OICI;0x1200a9;;;{sid})")
        # write data, append, write EA, write attributes, delete child, DELETE, WRITE_DAC, WRITE_OWNER
        self.assertEqual(0x1200A9 & (0x2 | 0x4 | 0x10 | 0x40 | 0x100 | 0x10000 | 0x40000 | 0x80000), 0)

    def test_folder_owned_by_the_user_is_refused(self) -> None:
        (self.base / "Mr-Aurevo-X").mkdir()
        with self.assertRaises(admin_folders.FolderError):
            admin_folders.elevated_data_dir(self.base, self.sid)


class _Sandbox(unittest.TestCase):
    """A fake %LOCALAPPDATA% and a fake protected folder; elevation chosen per test."""

    elevated = True

    def setUp(self) -> None:
        self.tmp = isolate(self)
        self.local = self.tmp / "Local"
        self.prot = self.tmp / "Data"
        self.prot.mkdir()
        for patcher in (
            unittest.mock.patch.object(admin_folders, "is_elevated", lambda: self.elevated),
            unittest.mock.patch.object(admin_folders, "elevated_data_dir", lambda: self.prot),
        ):
            patcher.start()
            self.addCleanup(patcher.stop)


class ElevatedStoresTest(_Sandbox):
    def test_every_store_goes_to_the_protected_folder(self) -> None:
        from tools.clipboard import host_api as clip
        from tools.clipboard import live_expand
        from tools.focusblock import service as focus
        from tools.inboxsort import store as inbox
        from tools.tradx import api_key, settings as tradx
        from tools.wallpaper import service as wallpaper

        paths = {
            "snippets": clip._snippets_path(),
            "clip-dir": clip._appdata_dir(),
            "live-expand": live_expand._settings_path(),
            "focusblock": focus.cfg_path(),
            "inboxsort": inbox.data_dir(),
            "tradx": tradx.settings_dir(),
            "tradx-key": api_key.key_path(),
            "wallpaper": wallpaper.history_path(),
        }
        for name, path in paths.items():
            with self.subTest(name):
                self.assertTrue(Path(path).is_relative_to(self.prot), path)
        self.assertEqual(Path(api_key.key_path()), self.prot / "Trad-X" / "api-key.bin")
        self.assertEqual(_files(self.local), [])

    def test_settings_are_written_in_the_protected_folder_only(self) -> None:
        import hub_update

        shared = self.local / "Mr-Aurevo-X" / "user-settings.json"
        shared.parent.mkdir()
        shared.write_text('{"accent": "#123456", "language": "fr"}', encoding="utf-8")
        before = shared.read_bytes()
        merged = hub_update.write_user_settings_merge({"language": "en"})
        self.assertEqual(merged, {"accent": "#123456", "language": "en"})
        self.assertEqual(shared.read_bytes(), before)
        self.assertEqual(json.loads((self.prot / "user-settings.json").read_text(encoding="utf-8")),
                         {"language": "en"})
        self.assertEqual(hub_update.user_settings_path(), self.prot / "user-settings.json")
        from suite_launch import resolve_suite_accent, resolve_suite_language
        with unittest.mock.patch.dict(os.environ, {"MRAUREVOX_ACCENT": "", "MRAUREVOX_LANG": ""}):
            self.assertEqual(resolve_suite_language(), "en")
            self.assertEqual(resolve_suite_accent(), "#123456")

    def test_shared_settings_behind_a_link_are_ignored(self) -> None:
        elsewhere = self.tmp / "elsewhere"
        elsewhere.mkdir()
        (elsewhere / "user-settings.json").write_text('{"language": "en"}', encoding="utf-8")
        if not _junction(self.local / "Mr-Aurevo-X", elsewhere):
            self.skipTest("junction not available")
        self.addCleanup((self.local / "Mr-Aurevo-X").rmdir)
        self.assertEqual(hub_data.read_user_settings(), {})

    def test_shared_settings_with_a_hard_link_are_ignored(self) -> None:
        (self.local / "Mr-Aurevo-X").mkdir()
        other = self.tmp / "other.json"
        other.write_text('{"language": "en"}', encoding="utf-8")
        os.link(other, self.local / "Mr-Aurevo-X" / "user-settings.json")
        self.assertEqual(hub_data.read_user_settings(), {})

    def test_captures_are_not_written_in_temp(self) -> None:
        from PIL import Image

        from tools.capture import annotate

        path = annotate.save_png_temp(Image.new("RGB", (2, 2)))
        self.assertEqual(path.parent, self.prot / "Temp")
        self.assertTrue(path.is_file())


class NotElevatedTest(_Sandbox):
    elevated = False

    def test_user_folders_as_before(self) -> None:
        self.assertEqual(hub_data.data_root(), self.local / "Mr-Aurevo-X")
        self.assertEqual(hub_data.tradx_dir(), self.local / "Trad-X")
        self.assertIsNone(hub_data.temp_dir())
        self.assertEqual(hub_data.copy_old_files(), {"copied": [], "refused": []})
        self.assertEqual(_files(self.prot), [])

    def test_settings_shared_file(self) -> None:
        hub_data.write_user_settings_merge({"language": "en"})
        hub_data.write_user_settings_merge({"accent": "#abcdef"})
        shared = self.local / "Mr-Aurevo-X" / "user-settings.json"
        self.assertEqual(json.loads(shared.read_text(encoding="utf-8")), {"language": "en", "accent": "#abcdef"})


    def test_update_check_answers_ok_false_when_the_file_cannot_be_written(self) -> None:
        import hub_update

        (self.local / "Mr-Aurevo-X" / "user-settings.json").mkdir(parents=True)  # a folder in its place
        got = hub_update.set_github_update_check(False)
        self.assertIs(got["ok"], False)
        self.assertTrue(got["error"])


class CopyOldFilesTest(_Sandbox):
    def old(self, *parts: str, data: bytes = b'{"a": 1}') -> Path:
        path = self.local.joinpath(*parts)
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(data)
        return path

    def test_copied_once_originals_left(self) -> None:
        snip = self.old("Mr-Aurevo-X", "SnipExpand", "snippets.json")
        key = self.old("Trad-X", "api-key.bin", data=b"\x01\x02dpapi")
        hosts = self.old("Mr-Aurevo-X", "FocusBlock", "hosts.bak", data=b"127.0.0.1 x\n")
        stamps = {p: (p.read_bytes(), p.stat().st_mtime_ns) for p in (snip, key, hosts)}

        done = hub_data.copy_old_files()
        self.assertEqual(sorted(done["copied"]), sorted([
            "Mr-Aurevo-X\\SnipExpand\\snippets.json", "Trad-X\\api-key.bin", "Mr-Aurevo-X\\FocusBlock\\hosts.bak"]))
        self.assertEqual((self.prot / "SnipExpand" / "snippets.json").read_bytes(), b'{"a": 1}')
        self.assertEqual((self.prot / "Trad-X" / "api-key.bin").read_bytes(), b"\x01\x02dpapi")
        self.assertEqual((self.prot / "FocusBlock" / "hosts.bak").read_bytes(), b"127.0.0.1 x\n")
        for p, stamp in stamps.items():
            self.assertEqual((p.read_bytes(), p.stat().st_mtime_ns), stamp)
        self.assertTrue((self.prot / hub_data.COPIED_MARKER).is_file())
        self.assertEqual([p.name for p in self.prot.rglob("*.tmp")], [])

        # Second start: nothing copied again, even a file deleted from the protected folder.
        (self.prot / "SnipExpand" / "snippets.json").unlink()
        self.assertEqual(hub_data.copy_old_files(), {"copied": [], "refused": []})
        self.assertFalse((self.prot / "SnipExpand" / "snippets.json").exists())

    def test_existing_file_is_not_replaced(self) -> None:
        self.old("Mr-Aurevo-X", "clipboard-pins.json", data=b"old")
        (self.prot / "clipboard-pins.json").write_bytes(b"new")
        hub_data.copy_old_files()
        self.assertEqual((self.prot / "clipboard-pins.json").read_bytes(), b"new")

    def test_junction_is_not_followed(self) -> None:
        elsewhere = self.tmp / "elsewhere"
        (elsewhere).mkdir()
        (elsewhere / "snippets.json").write_bytes(b"secret")
        (self.local / "Mr-Aurevo-X").mkdir()
        if not _junction(self.local / "Mr-Aurevo-X" / "SnipExpand", elsewhere):
            self.skipTest("junction not available")
        self.addCleanup((self.local / "Mr-Aurevo-X" / "SnipExpand").rmdir)
        done = hub_data.copy_old_files()
        self.assertIn("Mr-Aurevo-X\\SnipExpand\\snippets.json", done["refused"])
        self.assertFalse((self.prot / "SnipExpand" / "snippets.json").exists())

    def test_hard_link_and_big_file_are_refused(self) -> None:
        other = self.tmp / "other.bin"
        other.write_bytes(b"x")
        (self.local / "Trad-X").mkdir()
        os.link(other, self.local / "Trad-X" / "api-key.bin")
        self.old("Mr-Aurevo-X", "InboxSort", "journal.json", data=b"0123456789")
        with unittest.mock.patch.object(hub_data, "COPY_MAX_BYTES", 5):
            done = hub_data.copy_old_files()
        self.assertEqual(sorted(done["refused"]), ["Mr-Aurevo-X\\InboxSort\\journal.json", "Trad-X\\api-key.bin"])
        self.assertEqual(_files(self.prot), [hub_data.COPIED_MARKER])


class HostsFileTest(unittest.TestCase):
    def test_hosts_path_comes_from_windows_not_systemroot(self) -> None:
        isolate(self)  # the child only prints the path; it reads and writes nothing
        code = ("import sys; sys.path.insert(0, sys.argv[1]); "
                "from tools.focusblock import service; print(service.HOSTS)")
        env = dict(os.environ, SystemRoot=r"C:\Users\Public\evil", windir=r"C:\Users\Public\evil")
        out = subprocess.run([sys.executable, "-c", code, str(ROOT / "backend")], env=env,
                             capture_output=True, text=True, check=True).stdout.strip()
        import security
        self.assertEqual(Path(out), Path(security.system32()) / "drivers" / "etc" / "hosts")
        self.assertNotIn("evil", out.lower())


class SourceTest(unittest.TestCase):
    STORES = (
        "backend/tools/clipboard/host_api.py", "backend/tools/clipboard/live_expand.py",
        "backend/tools/focusblock/service.py", "backend/tools/inboxsort/store.py",
        "backend/tools/tradx/settings.py", "backend/tools/tradx/api_key.py",
        "backend/tools/wallpaper/service.py", "backend/suite_launch.py",
    )

    def test_stores_do_not_build_localappdata_paths(self) -> None:
        for rel in self.STORES:
            with self.subTest(rel):
                text = (ROOT / rel).read_text(encoding="utf-8-sig")
                self.assertFalse('environ.get("LOCALAPPDATA")' in text, rel)
                self.assertFalse('"user-settings.json"' in text.replace("'", '"'), rel)

    def test_hub_update_only_reads_under_localappdata(self) -> None:
        # It still looks for the exe and version.json there (reads), and writes nothing itself.
        text = (ROOT / "backend/hub_update.py").read_text(encoding="utf-8-sig")
        for call in ("write_text(", "write_bytes(", "mkdir(", "unlink(", "os.replace(", 'open(path, "w'):
            self.assertFalse(call in text, call)

    def test_every_temp_file_names_its_folder(self) -> None:
        for path in (ROOT / "backend").rglob("*.py"):
            text = path.read_text(encoding="utf-8-sig")
            for call in re.findall(r"mkstemp\([^)]*\)|NamedTemporaryFile\([^)]*\)|mkdtemp\([^)]*\)", text):
                with self.subTest(path=path.name, call=call):
                    self.assertIn("dir=hub_data.temp_dir()", call)

    def test_host_copies_old_files_after_the_profile(self) -> None:
        text = (ROOT / "host.py").read_text(encoding="utf-8-sig")
        self.assertLess(text.index("prepare_webview_data_dir(elevated=elevated)"), text.index("hub_data.copy_old_files()"))


if __name__ == "__main__":
    unittest.main()
