#!/bin/bash
cd "$(dirname "$0")"
DEST="$HOME/Library/Application Support/Adobe/CEP/extensions/CarllyAuto"
[ -f "CarllyAuto/CSXS/manifest.xml" ] || { echo "Extrais d'abord le ZIP en entier."; read -n1; exit 1; }
for v in 9 10 11 12 13; do defaults write com.adobe.CSXS.$v PlayerDebugMode 1; done
mkdir -p "$(dirname "$DEST")"; rm -rf "$DEST"; cp -R CarllyAuto "$DEST"
echo "C'est installe. Relance After Effects : Fenetre > Extensions > Carlly Auto"
read -n1
