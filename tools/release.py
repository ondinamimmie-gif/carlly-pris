"""Prépare une version :  python3 tools/release.py 2.1.0 "note courte"
Écrit extension/version.json avec l'empreinte de chaque fichier de l'extension.
Le panneau compare ce fichier (sur GitHub) avec sa copie locale et ne télécharge que ce qui a changé."""
import hashlib, json, os, sys
ext = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'extension')
ver, notes = sys.argv[1], (sys.argv[2] if len(sys.argv) > 2 else '')
files = {}
for d, _, fs in os.walk(ext):
    for f in sorted(fs):
        p = os.path.join(d, f); rel = os.path.relpath(p, ext).replace(os.sep, '/')
        if rel != 'version.json': files[rel] = hashlib.sha1(open(p, 'rb').read()).hexdigest()
json.dump({'version': ver, 'notes': notes, 'files': files}, open(os.path.join(ext, 'version.json'), 'w'), indent=1)
print(ver, len(files), 'fichiers')
