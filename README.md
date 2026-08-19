# Hub-Utilitaires — L'Atelier PC Command

Hub catégorie — Couche B + H7 native + flatten `host.py` / `backend/`.

## Aperçu

| Accueil | Module |
|---------|--------|
| ![Dashboard](docs/screenshots/dashboard.png) | ![UtilKit](docs/screenshots/utilkit.png) |

## Modules

| Module | Rôle |
|--------|------|
| UtilKit | TextLab · ClipBoard · LinkKit · PassGen · … · ShellKit |
| MediaKit | Capture · ImgBatch · ColorPicker · … |

## Lancer

```bat
Lancer.cmd
```

Nécessite Python + `pywebview` (+ deps hub). Admin hérité du launcher ; UAC aussi dans `main()`.

## Structure

```text
host.py                 # entry + UAC + webview
backend/
  bridge.py             # Api + namespaces
  security.py / window_chrome.py / suite_launch.py
  tools/                # logique métier
ui/                     # pas de ui/embedded/
```

Titres HWND : `PC Command | Utilities` / `[UtilKit › ShellKit]` (segments).

`_source_apps/` = clones référence des anciennes mini-apps (non shippés). SoT runtime = `backend/tools/`.
