# PC Command | Utilities

One admin window for everyday Windows utilities: text and JSON tools, clipboard history, passwords, translation, PDF, archives, batch renaming, shortcuts, screen capture and image batches, with a read-only Home page.

[![Latest release](https://img.shields.io/github/v/release/MrAurevo/Hub-Utilitaires?style=flat-square&label=&color=e53935)](https://github.com/MrAurevo/Hub-Utilitaires/releases/latest)
[![License: GPL-3.0-or-later](https://img.shields.io/badge/license-GPL--3.0--or--later-blue?style=flat-square)](LICENSE)
![Platform: Windows 10/11](https://img.shields.io/badge/platform-Windows%2010%20%7C%2011-informational?style=flat-square)

![PC Command | Utilities: the Home view in English](docs/screenshots/ui.png)

> **No warranty.** Renaming, sorting, shortcut repair, site blocking and the other actions that
> change your files or settings come **without any warranty**. Check the preview before you
> apply, and keep a backup of what matters. The app asks for confirmation before every such
> action. See [TERMS.md](TERMS.md).

## Features

- **Home**: monitors, audio devices and FocusBlock status at a glance. Read-only.
- **UtilKit**
  - **TextLab**: JSON format, minify and check, regular-expression tester, text diff, UUIDs.
  - **ClipBoard**: clipboard history and reusable snippets.
  - **PassGen**: passwords, passphrases, PINs and hex keys, with a strength estimate. Generated on your PC.
  - **HotkeyList**: Windows keyboard shortcuts.
  - **FocusBlock**: blocks distracting sites through the Windows `hosts` file, and unblocks them. A separate work / break countdown runs on screen; it does not turn blocking on or off.
  - **LinkKit**: shortcuts, junctions and symbolic links; finds and removes broken shortcuts.
  - **Trad-X**: text translation with your own DeepL or Google Cloud Translation API key; off without a key (see [Privacy](#privacy)).
  - **PdfKit**: merge, split and compress PDF files.
  - **ZipTools**: create and extract ZIP archives; 7z and other formats through 7-Zip when it is installed.
  - **Renamer**: batch rename with a preview and an undo.
  - **InboxSort**: sorts a folder such as Downloads by file type, with a preview and an undo.
  - **ShellKit**: opens the SendTo folder and the Windows "God Mode" settings panel.
- **MediaKit**
  - **Capture**: region or full-screen capture, annotation, copy or save.
  - **ImgBatch**: convert and resize many images at once.
  - **ColorPicker**: pick the color of any pixel on the screen, as HEX, RGB and HSL.
  - **FontManager**: lists the installed fonts with a name filter, and opens the Fonts folder.
  - **MonitorInfo**: detected displays with their resolution and scaling.
  - **AudioDevice**: audio devices with their status, and a shortcut to the Windows sound settings.
  - **WallpaperPick**: set an image as the desktop background, with a history.
- Every action that changes the system asks for confirmation first.
- French and English interface, chosen in the app.
- No account, no telemetry.

The Hub runs as administrator: Windows asks for permission when it starts.

## Download

Get the latest version from [Releases](https://github.com/MrAurevo/Hub-Utilitaires/releases/latest):

- **`Hub-Utilitaires-Setup-<version>.exe`**: the installer, **recommended**. It installs into `C:\Program Files\Hub-Utilitaires\` (administrator rights) and adds a Start menu shortcut. Uninstall it from Windows Settings › Apps. To update, run the newer installer; your settings are kept. If an older version sits in another folder, the installer asks you to uninstall it first.

Only the installer is published. Releases up to v2.0.6 also carried a portable `Launch-Hub-Utilitaires.zip`; you can still build one from source (below). The Hub runs as administrator and loads its code from its own folder: anyone or any program that can write to that folder can make it run their code with administrator rights. Keep such a copy only in a folder only administrators can write to, never in Downloads, the Desktop or a USB stick.

Check the download against the SHA-256 published with the release:

```powershell
Get-FileHash .\Hub-Utilitaires-Setup-2.1.0.exe -Algorithm SHA256
```

```bash
sha256sum Hub-Utilitaires-Setup-2.1.0.exe
```

The Hub needs the Microsoft Edge WebView2 runtime, which Windows 10 and 11 normally include; the installer downloads nothing.

> [!NOTE]
> **SmartScreen or antivirus warning?** The app is not code-signed, so Windows SmartScreen may warn about an unknown publisher, and an antivirus may flag it by mistake (false positive). Check that the file comes from the [releases](https://github.com/MrAurevo/Hub-Utilitaires/releases) and that its SHA-256 matches the one published there, then choose "More info" › "Run anyway". If it does not match, do not run it. Never turn off your antivirus for it: when in doubt, build it from source.

Requirements: Windows 10 or 11, 64-bit.

## Privacy

- No telemetry, no account, no analytics.
- The only network request the Hub makes on its own is the optional version check: it reads the latest release from `api.github.com`. Turn it off in **About**.
- **Trad-X sends the text you translate to the service whose API key you entered** (DeepL or Google Cloud Translation), only when you start a translation. Without a key it is off and sends nothing. The key stays on your PC, encrypted for your Windows account, and **Erase key** deletes it. Every other tool works offline.
- The Hub opens no network port.
- The Hub runs as administrator, so its own files (settings, clipboard, snippets, FocusBlock, InboxSort, Trad-X key...) go to `%ProgramData%\Mr-Aurevo-X\Hub-Utilitaires\Data\<your Windows account ID>\`, which only administrators can change and other accounts cannot read. It reads the shared `%LOCALAPPDATA%\Mr-Aurevo-X\user-settings.json` (other Mr-Aurevo-X apps) but does not write it. **About** lists the paths the Hub uses.

Details: [PRIVACY.md](PRIVACY.md).

## Build from source

You need Python 3.13 on Windows. Inno Setup 6 builds the installer.

Run from source:

```powershell
python -m venv .venv
.venv\Scripts\python -m pip install -r requirements.txt
.venv\Scripts\python host.py
```

Build:

```powershell
.\Build.cmd
.\Build.cmd setup
```

`Build.cmd` creates `.venv`, installs `requirements.txt` and builds the folder `dist\Launch-Hub-Utilitaires\` (PyInstaller onedir: nothing is unpacked to `%TEMP%` at start) and `dist\Launch-Hub-Utilitaires.zip`; `Build.cmd setup` also builds the installer `dist\Hub-Utilitaires-Setup-<version>.exe`. Lint with `ruff check .`; check the French and English texts with `node tests/check_i18n.mjs`. More: [RELEASES.md](RELEASES.md), [ISOLATION.md](ISOLATION.md).

## Support the project

If the Hub saves you time, you can support the author: https://mraurevo.com/#support. Donations are voluntary, not a license fee, and buy no support, update or right; see [TERMS.md](TERMS.md).

## Security

Please report vulnerabilities privately: see [SECURITY.md](SECURITY.md).

## Contributing

Issues are welcome (bugs, ideas); pull requests are not accepted. See [CONTRIBUTING.md](CONTRIBUTING.md).

## Credits

Dreamed by **Mr-Aurevo-X**. Cursor made the dream real; the open-source release was prepared with Claude Code. The code is written with AI coding assistants and reviewed by the author.

## Disclaimer

> [!IMPORTANT]
> **Provided as is, without warranty of any kind.** You use it at your own risk. To the extent permitted by law, the author is not liable for any damage or loss of data.
>
> **The only official downloads are the [releases of this repository](https://github.com/MrAurevo/Hub-Utilitaires/releases).** The author is not responsible for copies, modified versions or downloads offered anywhere else.

## License

PC Command | Utilities is free software under the GNU General Public License, version 3 or later: GPL-3.0-or-later, see [LICENSE](LICENSE). Third-party components are listed in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md); names and logos in [TRADEMARK.md](TRADEMARK.md).

Versions 2.0.6 and earlier were released under the PolyForm Noncommercial License 1.0.0 and stay under that licence.

---

https://mraurevo.com
