# Changelog — PC Command | Utilities

## 2.1.5

- New app icon.
- PDF library updated, with a fix for crafted files that could use too much memory.
- Renamer shows the name of the chosen mode.
- Window buttons follow the language.

Windows builds are not code-signed; SmartScreen may warn. Each asset is listed with its SHA-256 in `SHA256SUMS.txt`.

## 2.1.4

- **UtilKit in English**: the actions in the shortcut list, the descriptions of the shell tools and the "Send to"
  folder name are now in English. They were always in French.
- UtilKit, shortcut list: the source column says "Registry" or "Windows" instead of internal names.
- About, "check for updates" box: when the choice cannot be saved, the box goes back to its previous state and a
  message says so. It used to look saved, then came back at the next start.

Windows builds are not code-signed; SmartScreen may warn. Each asset is listed with its SHA-256 in `SHA256SUMS.txt`.

## 2.1.3

- About: the app version is shown again (it read "Version ?" when the dashboard took a few seconds to load).

Windows builds are not code-signed; SmartScreen may warn. Each asset is listed with its SHA-256 in `SHA256SUMS.txt`.

## 2.1.2

Security patch release.

- Security: the link maker creates junctions and symbolic links directly, without going through cmd.exe; the annotation tool no longer writes the clipboard path into PowerShell script text.
- Security: "Open folder" in the image batch, fonts and PDF tools opens existing folders only; more values are escaped before display.
- Crypto tips: the dialog now works the same way in every app; the Discord and tips buttons no longer open twice per click; XRP and XLM are shown with no destination tag or memo.
- Build: every Python dependency of the app is now pinned to an exact version.

Windows builds are not code-signed; SmartScreen may warn. Each asset is listed with its SHA-256 in `SHA256SUMS.txt`.

## 2.1.1

- Security: the app run as administrator refuses whole drives, `C:\Users` and `ProgramData` as targets, and never opens a shortcut or script file (`.lnk`, `.url`, `.hta`, `.reg`…).
- Window: it finds its own window instead of the one in front, gets its normal size back after minimise or maximise, and can no longer be resized by its edges while maximised; the resize edges no longer get in the way of the window buttons, and dialogs are centred.
- Installer: the app starts after setup with your normal user rights.
- Installer: the app always installs under `C:\Program Files`; a copy installed elsewhere by an older version is reported, and its desktop shortcut removed.
- Focus and audio labels that showed the wrong language are translated (« lecture + capture », "restriction on").
- Legal: the in-app terms now say they are governed by Belgian law, like `TERMS.md`; About states the GPL, the source link and the absence of warranty.

Windows builds are not code-signed; SmartScreen may warn. Each asset is listed with its SHA-256 in `SHA256SUMS.txt`.

## 2.1.0

- Running as administrator, the Hub writes nothing under `%LOCALAPPDATA%` or `%TEMP%` any more: its files (settings, clipboard, SnipExpand, FocusBlock, InboxSort, Wallpaper history, Trad-X settings and key, captures) go to `%ProgramData%\Mr-Aurevo-X\Hub-Utilitaires\Data\<account ID>\`, which only administrators can change. Files from an older version are copied there once, without following links, and left in place. FocusBlock finds the `hosts` file through Windows, not the `SystemRoot` variable.
- **License changed to GPL-3.0-or-later.** Versions 2.0.6 and earlier stay under the PolyForm Noncommercial License 1.0.0. The installer shows the GPL on its license page and installs `LICENSE`, `NOTICE`, `TRADEMARK.md` and `THIRD_PARTY_NOTICES.md`.
- About shows the version, the licence, the link to the source code and "provided as is, without warranty"; legal texts, privacy page and notices rewritten.
- Donations: the terms are stated in the app (voluntary, not a license fee, no refund, check the address and network); XRP needs no destination tag and XLM no memo.
- French and English everywhere, including the messages from the tools; a check makes sure both languages hold the same texts.
- Security, since the hub runs as administrator:
  - Windows programs (PowerShell, Explorer, cmd, ipconfig) are started by their full path, and PowerShell no longer loads modules from your Documents folder.
  - Links, PDFs and folders open without admin rights.
  - The packaged exe serves only its bundled interface and ignores launchers in folders you can write.
  - Paths are checked against system folders (InboxSort, extraction through junctions).
  - Typographic quotes are escaped in PowerShell strings.
  - The Hub no longer starts a local metrics server: no page used it, so it no longer opens any network port.
- **Trad-X now uses your own API key** (DeepL API Free or Pro, or Google Cloud Translation) and no longer calls Google Translate's public page. Without a key, translation is off. The key is stored encrypted for your Windows account (DPAPI), never shown, and can be erased. Only the official API hosts are contacted.
- Removed: Trad-X URL, image and screen translation (not reachable from the interface), and the app launchers the interface never used.
- Fixes: ImgBatch and the wallpaper file picker work again; "Copy result" in Trad-X works again; the clipboard history is cleared when the hub closes; only known views open from `--view`.
- The update check names the app and its version in its User-Agent; the exe carries Windows version information.
- The hub is now built as a folder (onedir) instead of a single exe, so nothing is unpacked to `%TEMP%` at start; the installer puts it in `C:\Program Files\Hub-Utilitaires\` and refuses a folder outside Program Files (an older install elsewhere must be uninstalled first; settings are kept). Releases now carry the installer only: the portable zip is no longer published. `Build.cmd` still builds one from source; it runs from a folder you can change, so the README and `SECURITY.md` recommend the installer.
- Build from this repository alone (`Build.cmd`, `Build.cmd setup`); Pillow and pypdf updated.
- Code cleanup: dead code and redundant comments removed.

## 2.0.6

- Clean build: the hub is now built from its own virtual environment with only its runtime dependencies (pywebview, psutil, deep-translator, beautifulsoup4, lxml, httpx, mss, Pillow, pypdf, pyperclip, nvidia-ml-py); build tools are no longer bundled.
- Only files tracked in the repository are packaged.
- Trad-X URL translation: the `lxml` HTML parser is now a declared dependency (it was only bundled by chance before).
- The portable zip now carries `LICENSE` and `NOTICE` next to the exe.
- `NOTICE` lists the third-party components actually bundled.
- Installer kit 1.1.1: uninstall and upgrade stop with a clear message if the app is still running.
- Code cleanup: unused imports removed (no behaviour change).

## 2.0.5

- Legal texts refreshed with the product name; verbatim PolyForm Noncommercial 1.0.0 `LICENSE` and `NOTICE`.
- Installer kit 1.1.0.

## 2.0.4

- First Windows installer (Inno Setup); builds no longer include local logs.

## 2.0.3

- Version stamp fix; update check reads `version.json` with or without a UTF-8 BOM.

## 2.0.2

- Fix: crypto tips bridge indentation error.

## 2.0.1

- Support links: Discord and crypto tips replace PayPal / Revolut.
