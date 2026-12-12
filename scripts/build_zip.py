"""Build a reproducible source archive and verify every entry after writing."""
from pathlib import Path
import json,hashlib,zipfile
ROOT=Path(__file__).resolve().parents[1]
def build():
    version=json.loads((ROOT/'studio/package.json').read_text())['version']
    out=ROOT/'dist'/f'Lenlu-Stageworks-{version}-Source.zip'
    out.parent.mkdir(exist_ok=True)
    paths=[ROOT/f for f in ('README.md','build.ps1','package.json','package-lock.json','.gitignore','.gitattributes')]
    for folder in ('studio','console','native','docs','scripts','packaging','tests','.github/workflows'):
        paths.extend(p for p in (ROOT/folder).rglob('*') if p.is_file() and '__pycache__' not in p.parts and 'node_modules' not in p.parts and p.name!='publish-filecheck.yml')
    manifest={}
    def write(archive,name,data):
        info=zipfile.ZipInfo(name,(2026,1,1,0,0,0));info.create_system=3;info.external_attr=0o100644<<16;archive.writestr(info,data,compress_type=zipfile.ZIP_DEFLATED,compresslevel=9)
    with zipfile.ZipFile(out,'w') as z:
        for p in sorted(paths,key=lambda p:p.relative_to(ROOT).as_posix()):
            name=p.relative_to(ROOT).as_posix();data=p.read_bytes();manifest[name]=hashlib.sha256(data).hexdigest();write(z,name,data)
        write(z,'MANIFEST.json',json.dumps(manifest,indent=2,sort_keys=True).encode())
    with zipfile.ZipFile(out) as z:
        entries=json.loads(z.read('MANIFEST.json'))
        if set(z.namelist()) != set(entries)|{'MANIFEST.json'} or any(hashlib.sha256(z.read(k)).hexdigest()!=v for k,v in entries.items()):raise ValueError('Archive verification failed')
    print(out.name, len(entries),'verified files')
if __name__=='__main__':build()
