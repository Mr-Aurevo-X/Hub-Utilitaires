# Security policy — PC Command | Utilities

## Supported versions

Only the latest release on <https://github.com/Mr-Aurevo-X/Hub-Utilitaires/releases/latest>
receives security fixes. Please check that a problem still exists there before reporting it.

## Reporting a vulnerability

Please report security problems **privately**, never in a public issue, pull request or Discord
message:

1. Open <https://github.com/Mr-Aurevo-X/Hub-Utilitaires/security/advisories/new>
   (repository → **Security** tab → **Report a vulnerability**).
2. Describe the problem, the app version, your Windows version and the steps to reproduce.
   A proof of concept helps, but please do not include other people's data.

What to expect: this is a free project maintained by one person in their spare time. You will
get an answer as soon as possible, usually within a few days. Fixes ship as a new release,
credited to you in the release notes if you wish. There is no bug bounty.

## Scope

The app runs elevated (UAC) and works on your files, so these matter most:

- a value from outside (file or folder name, archive entry, shortcut target, clipboard text)
  reaching a command line or PowerShell script as code;
- a file operation that escapes the folder you chose (archive extraction, rename, move) or
  reaches `C:\Windows` or `Program Files`;
- a web page, another machine or a non-elevated process reading data from, or driving, the
  app's window;
- a change made without the confirmation step;
- network traffic other than what [`PRIVACY.md`](PRIVACY.md) describes.

Out of scope: problems that need an attacker who already runs code as administrator, the
intended admin features themselves (they change what you ask them to change), modified builds
from other sources, text you choose to send to your translation provider through Trad-X, and the
SmartScreen warning on unsigned builds.

## Use the installer

The Hub runs as administrator and loads its code, interface and DLLs from its own folder. The
installer puts that folder in `C:\Program Files\Hub-Utilitaires\`, where only administrators can
write. **Use the installer**: it is the only file published. A copy built from source (or an old
portable zip, up to v2.0.6) placed in a folder your user account can write to (Downloads, Desktop,
a USB stick) lets any program running as you replace those files and gain administrator rights the
next time you start the Hub. Reports that need such a writable portable copy are out of scope.

## Design notes

- The Hub is built as a folder (PyInstaller onedir), not as a onefile exe: nothing is unpacked
  to `%TEMP%` at start, and the installed copy reads only from its Program Files folder.
- Values placed in PowerShell scripts are quoted by `backend/tools/_pwsh.py`, which also
  doubles the typographic quotes PowerShell accepts as string ends.
- Actions that change or delete things need a short-lived confirmation token issued by the
  backend (`ConfirmGate` in `backend/security.py`), not only a dialog in the page.
- Serious actions (listed in `backend/grave_actions.py`) also need a Yes in a Windows message box
  opened by the Hub itself: the page can neither answer it nor choose its text.
- Extraction, sorting, renaming, PDF and image writes run without administrator rights, and an
  archive that holds a link is refused.
- Archive extraction checks every created path and removes anything outside the destination,
  without following junctions.
- The Hub opens no network port (the local metrics server was removed in 2.1.0).
- Links opened in the browser are allowlisted in `backend/hub_update.py`.
