Privacy — PC Command | Utilities
Full version: PRIVACY.md in the repository https://github.com/Mr-Aurevo-X/Hub-Utilitaires

Summary
- Mr-Aurevo-X runs no server for this app and receives no data from it.
- No telemetry, no analytics, no crash reporting, no account.
- Any connection to the internet reveals at least your public IP address to the server contacted.

Network
- api.github.com, at each start: asks for the latest release of Mr-Aurevo-X/Hub-Utilitaires. Nothing is downloaded. Turn it off in About.
- translate.google.com, only when you run Trad-X: the text you translate, the languages, your IP address and a generic User-Agent. Google's privacy policy applies to what it receives.
- No other tool uses the network.
- Opened in your browser only when you click: github.com (release page), discord.com (contact). Crypto addresses are only copied to the clipboard.
- A metrics server listens on 127.0.0.1 only; web pages cannot read it.

Stored on your PC (%LOCALAPPDATA%)
- Mr-Aurevo-X\user-settings.json: language, accent colour, update check. Shared with other Mr-Aurevo-X apps.
- Mr-Aurevo-X\clipboard-history.json: Clip history (up to 100 texts copied while Clip is open, password-like texts excluded), cleared when the app closes unless you turn that off; clipboard-settings.json, clipboard-pins.json.
- Mr-Aurevo-X\SnipExpand\: your snippets. Live expansion is off by default; when on, keystrokes are watched locally to detect a trigger, never stored or sent.
- Mr-Aurevo-X\FocusBlock\: focus settings, sites to block, hosts.bak (copy of your hosts file).
- Mr-Aurevo-X\InboxSort\: sorting rules and the journal of the last moves.
- Mr-Aurevo-X\WallpaperPick\history.json: last wallpapers applied.
- Trad-X\settings.json: languages only, no translated text.
- %TEMP%\screenshot-annotate*.png: captures, until Windows cleans the temporary folder.

Remove everything
Stop FocusBlock first, uninstall the app (or delete the portable folder), then delete the folders above. Delete %LOCALAPPDATA%\Mr-Aurevo-X entirely only if no other Mr-Aurevo-X app uses it.
