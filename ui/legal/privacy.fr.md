Confidentialité — PC Command | Utilities
Version complète (en anglais) : PRIVACY.md dans le dépôt https://github.com/Mr-Aurevo-X/Hub-Utilitaires

Résumé
- Mr-Aurevo-X n'a aucun serveur pour cette application et n'en reçoit aucune donnée.
- Pas de télémétrie, pas de statistiques, pas de rapport de plantage, pas de compte.
- Toute connexion à internet révèle au moins ton adresse IP publique au serveur contacté.

Réseau
- api.github.com, à chaque démarrage : demande la dernière version de Mr-Aurevo-X/Hub-Utilitaires. Rien n'est téléchargé. Désactivable dans À propos.
- Trad-X, seulement si tu as entré ta propre clé API et que tu lances une traduction : le texte à traduire, les langues, ta clé et ton adresse IP partent vers le service choisi (api-free.deepl.com, api.deepl.com ou translation.googleapis.com). Les conditions de ce service s'appliquent à ce qu'il reçoit. Sans clé, Trad-X est désactivé et n'envoie rien.
- Aucun autre outil n'utilise le réseau.
- Ouverts dans ton navigateur, seulement si tu cliques : github.com (page de la version), discord.com (contact). Les adresses crypto sont seulement copiées dans le presse-papiers.
- Le Hub n'ouvre aucun port réseau.
- WebView2 travaille en mode privé dans %ProgramData%\Mr-Aurevo-X\Hub-Utilitaires\WebView2\<identifiant de votre compte Windows>, dans des dossiers que seuls les administrateurs peuvent modifier, sauf ce dernier, où WebView2 doit pouvoir écrire. Il reste après la fermeture et après la désinstallation : supprimez-le avec les droits administrateur pour l’effacer.

Stocké sur ton PC (%LOCALAPPDATA%)
- Mr-Aurevo-X\user-settings.json : langue, couleur d'accent, vérif. de version. Partagé avec les autres apps Mr-Aurevo-X.
- Mr-Aurevo-X\clipboard-history.json : historique de Clip (jusqu'à 100 textes copiés pendant que Clip est ouvert, sauf ceux qui ressemblent à des mots de passe), vidé à la fermeture sauf si tu le désactives ; clipboard-settings.json, clipboard-pins.json.
- Mr-Aurevo-X\SnipExpand\ : tes raccourcis texte. L'expansion en direct est désactivée par défaut ; activée, elle surveille les touches en local pour repérer un déclencheur, sans jamais les enregistrer ni les envoyer.
- Mr-Aurevo-X\FocusBlock\ : réglages, sites à bloquer, hosts.bak (copie de ton fichier hosts).
- Mr-Aurevo-X\InboxSort\ : règles de tri et journal des derniers déplacements.
- Mr-Aurevo-X\WallpaperPick\history.json : derniers fonds d'écran appliqués.
- Trad-X\settings.json : langues seulement, aucun texte traduit.
- Trad-X\api-key.bin : ta clé API, chiffrée pour ton compte Windows (DPAPI), jamais affichée ni écrite dans un journal. « Effacer la clé » dans Trad-X supprime ce fichier.
- %TEMP%\screenshot-annotate*.png : captures, jusqu'au nettoyage du dossier temporaire par Windows.

Tout supprimer
Arrête d'abord FocusBlock, désinstalle l'application (ou supprime le dossier portable), puis supprime les dossiers ci-dessus. Supprime %LOCALAPPDATA%\Mr-Aurevo-X en entier seulement si aucune autre app Mr-Aurevo-X ne l'utilise.
