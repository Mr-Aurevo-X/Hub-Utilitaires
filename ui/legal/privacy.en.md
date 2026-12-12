Privacy — PC Command | Utilities
Full version: PRIVACY.md in the repository https://github.com/Mr-Aurevo-X/Hub-Utilitaires

Summary
- Mr-Aurevo-X runs no server for this app and receives no data from it.
- No telemetry, no analytics, no crash reporting, no account.
- Any connection to the internet reveals at least your public IP address to the server contacted.

Network
- api.github.com, at each start: asks for the latest release of Mr-Aurevo-X/Hub-Utilitaires. Nothing is downloaded. Turn it off in About.
- Trad-X, only if you entered your own API key and start a translation: the text you translate, the languages, your key and your IP address go to the service you chose (api-free.deepl.com, api.deepl.com or translation.googleapis.com). That service's terms apply to what it receives. Without a key, Trad-X is off and sends nothing.
- No other tool uses the network.
- Opened in your browser only when you click: github.com (release page), discord.com (contact). Crypto addresses are only copied to the clipboard.
- The Hub opens no network port.
- WebView2 works in private mode in %ProgramData%\Mr-Aurevo-X\Hub-Utilitaires\WebView2\<your Windows account ID>, in folders only administrators can change except that last one, which WebView2 needs to write in. It is kept after closing and after uninstalling: delete it with administrator rights to erase it.

Stored on your PC
The Hub runs as administrator, so it keeps its files in %ProgramData%\Mr-Aurevo-X\Hub-Utilitaires\Data\<your Windows account ID> ("Data"): only administrators can change it, your account can read it, other accounts get nothing.
- %LOCALAPPDATA%\Mr-Aurevo-X\user-settings.json: language, accent colour, update check. Shared with other Mr-Aurevo-X apps; read only. What you change in the Hub goes to Data\user-settings.json and wins.
- Data\clipboard-history.json: Clip history (up to 100 texts copied while Clip is open, password-like texts excluded), cleared when the app closes unless you turn that off; clipboard-settings.json, clipboard-pins.json.
- Data\SnipExpand\: your snippets. Live expansion is off by default; when on, keystrokes are watched locally to detect a trigger, never stored or sent.
- Data\FocusBlock\: focus settings, sites to block, hosts.bak (copy of your hosts file).
- Data\InboxSort\: sorting rules and the journal of the last moves.
- Data\WallpaperPick\history.json: last wallpapers applied.
- Data\Trad-X\settings.json: languages only, no translated text.
- Data\Trad-X\api-key.bin: your API key, encrypted for your Windows account (DPAPI), in a folder other accounts cannot read, never shown or written to a log. "Erase key" in Trad-X deletes this file.
- Data\Temp\screenshot-annotate*.png: captures.
- Older versions kept these files in %LOCALAPPDATA%\Mr-Aurevo-X and %LOCALAPPDATA%\Trad-X. They are copied once into Data (without following links) and left as they were; the Hub no longer uses them.

Remove everything
Stop FocusBlock first, uninstall the app (or delete the portable folder), then delete %ProgramData%\Mr-Aurevo-X\Hub-Utilitaires with administrator rights. Old files: delete %LOCALAPPDATA%\Trad-X and the Hub's files in %LOCALAPPDATA%\Mr-Aurevo-X (the whole folder only if no other Mr-Aurevo-X app uses it).
