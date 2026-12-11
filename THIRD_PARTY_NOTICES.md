# Third-party notices

Hub-Utilitaires is licensed under GPL-3.0-or-later (see `LICENSE`).
The Windows build (`Launch-Hub-Utilitaires.exe`, the portable zip and the installer)
bundles the third-party components below. Each one stays under its own license;
all of them are compatible with GPL-3.0-or-later.

The versions are the ones pinned in `requirements.txt` at build time.

## Runtime

| Component | Version | License | Source |
|---|---|---|---|
| CPython (interpreter and standard library) | 3.13 | PSF-2.0 | https://www.python.org/ |
| Tcl/Tk (used by `tkinter`) | 8.6 | TCL (BSD-style) | https://www.tcl-lang.org/ |
| PyInstaller bootloader | 6.12.0 | GPL-2.0-or-later with the bootloader exception | https://pyinstaller.org/ |

## Python packages

| Package | Version | License | Source |
|---|---|---|---|
| pywebview | 5.4 | BSD-3-Clause | https://github.com/r0x0r/pywebview |
| pythonnet | 3.x (pywebview dependency) | MIT | https://github.com/pythonnet/pythonnet |
| clr-loader | (pythonnet dependency) | MIT | https://github.com/pythonnet/clr-loader |
| cffi / pycparser | (clr-loader dependency) | MIT-0 / BSD-3-Clause | https://github.com/python-cffi/cffi |
| bottle / proxy_tools | (pywebview dependencies) | MIT | https://bottlepy.org/ |
| typing_extensions | (dependency) | PSF-2.0 | https://github.com/python/typing_extensions |
| psutil | 6.1.1 | BSD-3-Clause | https://github.com/giampaolo/psutil |
| deep-translator | 1.11.4 | MIT | https://github.com/nidhaloff/deep-translator |
| requests | (deep-translator dependency) | Apache-2.0 | https://github.com/psf/requests |
| urllib3 | (requests dependency) | MIT | https://github.com/urllib3/urllib3 |
| charset-normalizer | (requests dependency) | MIT | https://github.com/jawah/charset_normalizer |
| idna | (dependency) | BSD-3-Clause | https://github.com/kjd/idna |
| certifi | (dependency) | MPL-2.0 | https://github.com/certifi/python-certifi |
| beautifulsoup4 | 4.15.0 | MIT | https://www.crummy.com/software/BeautifulSoup/ |
| soupsieve | (beautifulsoup4 dependency) | MIT | https://github.com/facelessuser/soupsieve |
| lxml | 6.1.1 | BSD-3-Clause | https://lxml.de/ |
| httpx | 0.28.1 | BSD-3-Clause | https://github.com/encode/httpx |
| httpcore | (httpx dependency) | BSD-3-Clause | https://github.com/encode/httpcore |
| h11 | (httpcore dependency) | MIT | https://github.com/python-hyper/h11 |
| anyio | (httpx dependency) | MIT | https://github.com/agronholm/anyio |
| mss | 10.2.0 | MIT | https://github.com/BoboTiG/python-mss |
| Pillow | 13.0.0 | MIT-CMU | https://python-pillow.org/ |
| pypdf | 6.21.4 | BSD-3-Clause | https://github.com/py-pdf/pypdf |
| pyperclip | 1.9.0 | BSD-3-Clause | https://github.com/asweigart/pyperclip |
| nvidia-ml-py | 13.610.43 | BSD-3-Clause | https://pypi.org/project/nvidia-ml-py/ |

## Native libraries shipped with pywebview

| Component | License | Source |
|---|---|---|
| Microsoft.Web.WebView2.Core.dll, Microsoft.Web.WebView2.WinForms.dll, WebView2Loader.dll | BSD-3-Clause (WebView2 SDK license) | https://www.nuget.org/packages/Microsoft.Web.WebView2 |
| Python.Runtime.dll | MIT | https://github.com/pythonnet/pythonnet |
| ClrLoader.dll | MIT | https://github.com/pythonnet/clr-loader |

The Microsoft Edge WebView2 Runtime itself is not bundled: Windows 10 and 11 already ship it.

## Fonts

| Font | License | Source |
|---|---|---|
| Outfit | SIL Open Font License 1.1 | https://github.com/Outfitio/Outfit-Fonts |
| JetBrains Mono | SIL Open Font License 1.1 | https://github.com/JetBrains/JetBrainsMono |

## Online service

Trad-X sends the text you ask it to translate to Google Translate
(`translate.google.com`). Google Translate is a third-party service, not a bundled
component; see `PRIVACY.md` for what is sent.

The full license texts of these components are available at the source links above
and inside each package's distribution.
