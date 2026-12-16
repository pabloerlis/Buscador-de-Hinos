#!/usr/bin/env python3
"""Create the complete, whitelisted offline UI bundle (never the catalog/model).
The deterministic native fingerprint must match the installed APK exactly."""
from pathlib import Path
import hashlib, re, sys, zipfile
ROOT = Path(__file__).resolve().parents[1]
ASSETS = ROOT / 'app/src/main/assets'
DATA = set('bible-graph.json bible-narratives.json harrier-conformance.json lexical-pt.json scripture-pt.json semantic-bridge.json semantic-db.json semantic-stories.json manifest.webmanifest harrier-tokenizers-LICENSE.txt'.split())
REQUIRED = set('index.html app.js offline-api.js about.js style.css appearance.js appearance.css polished-ui.css workspace-ui.css semantic-engine.js semantic-db.json semantic-stories.json semantic-bridge.json lexical-pt.json scripture-pt.json bible-graph.json harrier-tokenizers.js harrier-tokenizers-LICENSE.txt harrier-conformance.json'.split())
NATIVE_ROOTS = ['build.gradle', 'settings.gradle', 'gradle.properties', 'gradle/wrapper/gradle-wrapper.properties', 'app/build.gradle', 'app/src/main/assets/harrier-conformance.json']
def native_fingerprint(root=ROOT):
    paths = [root / x for x in NATIVE_ROOTS if (root / x).is_file()]
    paths += [p for p in (root/'app/src/main').rglob('*') if p.is_file() and not p.is_relative_to(root/'app/src/main/assets')]
    digest = hashlib.sha256()
    for path in sorted(paths, key=lambda p: p.relative_to(root).as_posix()):
        digest.update((path.relative_to(root).as_posix()+'\0'+hashlib.sha256(path.read_bytes()).hexdigest()+'\n').encode())
    return digest.hexdigest()
def allowed(name):
    return name in DATA or re.fullmatch(r'[A-Za-z0-9][A-Za-z0-9_-]{0,95}\.(html|js|css|svg|png|webp|woff2)', name) is not None
def build(out, revision, assets=ASSETS):
    if not re.fullmatch(r'[0-9a-f]{40}',revision): raise ValueError('SHA inválido')
    files = sorted(p for p in assets.iterdir() if p.is_file() and not p.is_symlink() and allowed(p.name))
    names = {p.name for p in files}
    if not REQUIRED <= names: raise ValueError('Assets ausentes: '+str(REQUIRED - names))
    if len(files)>160 or any(not 0<p.stat().st_size<=12_000_000 for p in files) or sum(p.stat().st_size for p in files)>40_000_000: raise ValueError('Limites de pacote excedidos')
    out.mkdir(parents=True,exist_ok=True)
    package=out/'bundle.zip'
    with zipfile.ZipFile(package,'w',compression=zipfile.ZIP_DEFLATED) as z:
        for p in files: z.write(p,p.name)
    raw=package.read_bytes()
    if len(raw)>16_000_000: raise ValueError('ZIP acima do limite')
    (out/'manifest.properties').write_text(f'format=1\nrevision={revision}\nnative={native_fingerprint()}\nsha256={hashlib.sha256(raw).hexdigest()}\nbytes={len(raw)}\n',encoding='utf-8')
    print(f'Bundle: {len(files)} assets · {len(raw)} bytes · {revision}')
if __name__=='__main__':
    if len(sys.argv)==2 and sys.argv[1]=='--fingerprint': print(native_fingerprint())
    elif len(sys.argv)==3: build(Path(sys.argv[1]),sys.argv[2])
    else: raise SystemExit('Uso: lab_bundle.py DIRETORIO COMMIT | --fingerprint')
