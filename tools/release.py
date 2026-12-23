"""Nouvelle version :  python3 tools/release.py 1.0.1 "short note"
puis commit + push sur la branche carlly-auto : le bouton Update apparaît dans le panneau."""
import hashlib, json, os, sys
ext = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'extension')
files = {}
for d, _, fs in os.walk(ext):
    for f in sorted(fs):
        p = os.path.join(d, f); r = os.path.relpath(p, ext).replace(os.sep, '/')
        if r != 'version.json': files[r] = hashlib.sha1(open(p, 'rb').read()).hexdigest()
json.dump({'version': sys.argv[1], 'notes': sys.argv[2], 'files': files}, open(os.path.join(ext, 'version.json'), 'w'), indent=1)
print(sys.argv[1], len(files), 'fichiers')
