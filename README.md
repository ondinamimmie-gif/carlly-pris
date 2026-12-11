# Carlly — Pris

Extension After Effects : velocity, zooms et tes propres presets `.ffx` posés **on beat** en un clic.

- `extension/` : le panneau (c'est ce dossier qui est installé dans After Effects)
- `installer/` : installateurs Windows / Mac (à placer à côté d'un dossier `Carlly-Pris`)
- `tools/release.py` : prépare une nouvelle version (`extension/version.json`)

## Mises à jour
Le panneau lit `extension/version.json` sur GitHub à chaque ouverture.
Si la version est plus récente, un bouton **✦ Mise à jour** apparaît : un clic télécharge
uniquement les fichiers modifiés et recharge le panneau. Pas besoin de réinstaller.
Clique sur le numéro de version (en haut) pour vérifier à la main.
