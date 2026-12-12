# Privacy — PC Command | Utilities

This page describes exactly what PC Command | Utilities (repository `Mr-Aurevo-X/Hub-Utilitaires`)
sends over the network, what it stores on your PC, and how to remove it.

## Summary

- The publisher (Mr-Aurevo-X) runs **no server** for this app and receives **no data** from it.
- There is **no telemetry**, no analytics, no crash reporting and no account.
- Everything runs on your PC. The network is only used for the items listed below.
- Any connection to the internet reveals at least your **public IP address** to the server that
  is contacted, plus normal HTTP data (time of the request, User-Agent).

## Network connections

### Made automatically

| When | Host | What is sent | How to turn it off |
|------|------|--------------|--------------------|
| Each time the app starts | `api.github.com` | A request for the latest release of `Mr-Aurevo-X/Hub-Utilitaires`, with a User-Agent that names the app and its version. Nothing is downloaded: if a newer version exists, a banner offers to open the release page in your browser. | About → untick the update check, or set `"checkGithubUpdates": false` in `%LOCALAPPDATA%\Mr-Aurevo-X\user-settings.json`. |

### Made only when you start them

| Feature | Host | What is sent |
|---------|------|--------------|
| Trad-X (UtilKit) → Translate | The service you chose, with **your own API key**: `api-free.deepl.com` (DeepL API Free), `api.deepl.com` (DeepL API Pro) or `translation.googleapis.com` (Google Cloud Translation) | **The text you translate**, the source and target languages, your API key and your IP address. Trad-X contacts no other host and follows no redirect. The chosen provider's terms and privacy policy apply to what it receives, under your own account with them; for example, DeepL's terms allow it to keep text sent through the free API. Do not translate text you are not allowed to share with that provider. **Without a key, Trad-X is off and sends nothing.** |

No other tool uses the network. TextLab, Clip, LinkKit, PassGen, PdfKit, ZipTools, Renamer,
InboxSort, FocusBlock, HotkeyList, ShellKit and every MediaKit tool work offline.

### Opened in your browser (the app sends nothing itself)

`github.com` (release page, from the update banner) and `discord.com` (contact button). These
sites apply their own privacy policies. Crypto donation addresses are only copied to your
clipboard.

### Local only

- The Hub opens no network port: nothing on this PC or elsewhere can connect to it.
- The interface is shown by Microsoft Edge WebView2 in private mode: cookies and site storage are
  not kept between runs.

## What is stored on your PC

The Hub runs as administrator. A program running as administrator that writes in a folder your
account can change (`%LOCALAPPDATA%`, `%TEMP%`) could be steered by a link placed there to write
somewhere else. So the Hub keeps its own files in a folder only administrators can change:

`%ProgramData%\Mr-Aurevo-X\Hub-Utilitaires\Data\<your Windows account ID>\` (below: **Data**)

Windows gives the path; the folders are created with their rights from the start, links are
refused, and a folder that does not belong to administrators is refused. In the last folder, only
SYSTEM and administrators can write, your account can read, and other accounts get nothing.

| Location | Content |
|----------|---------|
| `%LOCALAPPDATA%\Mr-Aurevo-X\user-settings.json` | Language, accent colour, update check on/off. Shared with other Mr-Aurevo-X apps. The Hub reads it without following links and never writes it as administrator. |
| Data `\user-settings.json` | What you change in the Hub (language, update check). It wins over the shared file. |
| Data `\clipboard-history.json` | Clip: up to 100 texts you copied while Clip was open. Texts that look like passwords are not written. Cleared when the app closes, except pinned items, unless you turn off "clear on exit". |
| Data `\clipboard-settings.json`, `clipboard-pins.json` | Clip settings and pinned items. |
| Data `\SnipExpand\` | Your text snippets and whether live expansion is on. Live expansion is **off by default**; when on, the app watches your keystrokes **locally** to detect a snippet trigger. Keystrokes are not stored or sent. |
| Data `\FocusBlock\` | Focus timer settings, the list of sites to block, and `hosts.bak`, a copy of your `hosts` file made before FocusBlock changes it. |
| Data `\InboxSort\` | Sorting rules and the journal of the last moves (used by Undo): file names and paths. |
| Data `\WallpaperPick\history.json` | The last 30 wallpapers you applied (file paths). |
| Data `\Trad-X\settings.json` | Trad-X languages: last source and target, favourites, recent. No translated text. |
| Data `\Trad-X\api-key.bin` | Your translation API key and the service it belongs to, encrypted with Windows DPAPI for your Windows account, in a folder other accounts cannot read. It is never shown in the app, never written to a log, and **Erase key** in Trad-X deletes the file. |
| Data `\Temp\screenshot-annotate-*.png`, `screenshot-annotated-*.png` | Captures taken with Capture. |
| Data `\copied-from-localappdata` | Empty file: the one-time copy of older files (below) is done. |
| `%ProgramData%\Mr-Aurevo-X\Hub-Utilitaires\WebView2\<your Windows account ID>\` | WebView2's working folder (private mode: no cookies or site storage kept). WebView2 runs without administrator rights even when the Hub is administrator, so this last folder lets your account write inside it; the folders above it are created with rights only administrators can change. The Hub, running as administrator, never writes, empties or deletes anything inside it, so it stays after the Hub closes, and the uninstaller does not remove it. |
| Files and folders you choose | Output of PdfKit, ImgBatch, ZipTools, Capture "Save", shortcuts made by LinkKit. |

**Files from an older version.** Versions before 2.1.0 kept these files under
`%LOCALAPPDATA%\Mr-Aurevo-X\` and `%LOCALAPPDATA%\Trad-X\`. At its first start as administrator,
the Hub copies them once into Data, so you keep your snippets, rules, `hosts` backup and key. Each
file is read without following a link, and skipped if it has other hard links or is over 16 MB; a
file already in Data is not replaced. The old files are left as they were: the Hub no longer uses
them, and you can delete them (see below).

In test mode (`HUB_CAPTURE=1`, the Hub without administrator rights), the same files go to
`%LOCALAPPDATA%\Mr-Aurevo-X\`, `%LOCALAPPDATA%\Trad-X\` and `%TEMP%`, as before.

Changes the app makes to Windows **only when you ask for them**: the `hosts` file (FocusBlock,
marked block that is removed when you stop it), the desktop wallpaper, moved or renamed files
(InboxSort, Renamer), shortcuts created or deleted (LinkKit).

## How to remove everything

1. Stop FocusBlock if it is on, so that it removes its lines from the `hosts` file. A copy of
   your previous `hosts` file is in Data `\FocusBlock\hosts.bak`.
2. Uninstall the app from Windows Settings → Apps (installer version), or delete the folder that
   contains `Launch-Hub-Utilitaires.exe` (portable version).
3. Delete `%ProgramData%\Mr-Aurevo-X\Hub-Utilitaires\` (administrator rights needed): it holds
   Data and WebView2. Delete the whole `%ProgramData%\Mr-Aurevo-X\` folder if no other
   Mr-Aurevo-X app uses it.
4. Files from an older version: delete `%LOCALAPPDATA%\Trad-X\` and, in
   `%LOCALAPPDATA%\Mr-Aurevo-X\`: `clipboard-*.json`, `SnipExpand\`, `FocusBlock\`, `InboxSort\`
   and `WallpaperPick\`. If you use no other Mr-Aurevo-X app, delete the whole
   `%LOCALAPPDATA%\Mr-Aurevo-X\` folder.
5. Delete `%TEMP%\screenshot-annotate*.png` (older versions and test mode) and any file you saved
   with the tools.

## Contact

Questions: open an issue on <https://github.com/Mr-Aurevo-X/Hub-Utilitaires/issues>. Security
problems: see [SECURITY.md](SECURITY.md).
