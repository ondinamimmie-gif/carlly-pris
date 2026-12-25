"""Version de Carlly Auto :  python3 tools/release_auto.py 1.0.0 "note" """
import hashlib, json, os, sys, datetime
ext = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'auto')
ver, notes = sys.argv[1], (sys.argv[2] if len(sys.argv) > 2 else '')
cl_p = os.path.join(ext, 'changelog.json')
cl = json.load(open(cl_p, encoding='utf-8')) if os.path.exists(cl_p) else []
cl = [x for x in cl if x.get('version') != ver]
cl.insert(0, {'version': ver, 'notes': notes, 'date': datetime.date.today().isoformat()})
json.dump(cl[:60], open(cl_p, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
files = {}
for d, _, fs in os.walk(ext):
    for f in sorted(fs):
        p = os.path.join(d, f); rel = os.path.relpath(p, ext).replace(os.sep, '/')
        if rel != 'version.json': files[rel] = hashlib.sha1(open(p, 'rb').read()).hexdigest()
json.dump({'version': ver, 'notes': notes, 'files': files}, open(os.path.join(ext, 'version.json'), 'w'), indent=1)
print(ver, len(files), 'fichiers')
