#!/bin/bash
cd "$(dirname "$0")"
DEST="$HOME/Library/Application Support/Adobe/CEP/extensions/Carlly-Pris"
echo "== CARLLY - PRIS v2 | installation =="
if [ ! -f "Carlly-Pris/CSXS/manifest.xml" ]; then echo "ERREUR : dossier Carlly-Pris introuvable a cote de ce fichier."; read -n1; exit 1; fi
for v in 9 10 11 12 13; do defaults write com.adobe.CSXS.$v PlayerDebugMode 1; done
mkdir -p "$(dirname "$DEST")"; rm -rf "$DEST"; cp -R "Carlly-Pris" "$DEST"
echo "Termine. Relance After Effects : Fenetre > Extensions > Carlly - Pris"
read -n1 -p "Appuie sur une touche..."
