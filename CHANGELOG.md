# Changelog — PC Command | Utilities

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
