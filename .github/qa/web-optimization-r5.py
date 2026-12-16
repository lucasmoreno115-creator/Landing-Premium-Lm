"""R5: integrate exact R4.1 assets; prepare QA from tracked release bytes."""
import hashlib, pathlib, re, subprocess, sys, json
from html.parser import HTMLParser
ROOT=pathlib.Path.cwd()
MANIFEST=ROOT/'.github/qa/r5-approved.sha256'
FILES={line.split('  ',1)[1]:line.split('  ',1)[0] for line in MANIFEST.read_text().splitlines() if line}
assert len(FILES)==41
def repo_path(name):
    return 'docs/LM-WEB-R5-IMAGE-REPORT.json' if name=='image-report.json' else name
def sha(data): return hashlib.sha256(data).hexdigest()
def git(*args): return subprocess.check_output(['git',*args])
def approved(name):
    return name=='index.html' or name=='image-report.json' or bool(re.fullmatch(r'(hero-lucas|resultado-[1-4])-\d+\.webp',name))
mode=sys.argv[1]
if mode=='integrate':
    source=pathlib.Path(sys.argv[2])
    actual={p.relative_to(source).as_posix() for p in source.rglob('*') if p.is_file()}
    assert actual==set(FILES), 'Unexpected or missing artifact files'
    for name,digest in FILES.items():
        data=(source/name).read_bytes()
        assert sha(data)==digest, f'Artifact hash mismatch: {name}'
        if not approved(name):
            assert git('show','HEAD:'+name)==data, f'Existing file differs: {name}'
    changed=[]
    for name in FILES:
        if approved(name):
            p=ROOT/repo_path(name)
            if name not in ('index.html','image-report.json'):
                assert not p.exists(), f'Unexpected existing asset: {name}'
            p.parent.mkdir(parents=True,exist_ok=True)
            p.write_bytes((source/name).read_bytes())
            changed.append(repo_path(name))
    assert len(changed)==18
    git('add','--',*changed)
    staged=set(git('diff','--cached','--name-only').decode().splitlines())
    assert staged==set(changed), f'Unexpected staged paths: {staged}'
    print('Integrated 16 WebP assets + index + image report; all 41 artifact hashes verified')
elif mode=='prepare':
    out=pathlib.Path(sys.argv[2]);out.mkdir(parents=True,exist_ok=True)
    for name,digest in FILES.items():
        data=git('show','HEAD:'+repo_path(name))
        assert sha(data)==digest, f'Release hash mismatch: {name}'
        p=out/name;p.parent.mkdir(parents=True,exist_ok=True);p.write_bytes(data)
    class Commercial(HTMLParser):
        def __init__(self,source):
            super().__init__();self.body=False;self.skip=0;self.text=[];self.links=[];self.feed(source)
        def handle_starttag(self,tag,attrs):
            if tag=='body': self.body=True
            if tag in ('style','script'): self.skip+=1
            if self.body and tag=='a':
                h=dict(attrs).get('href','')
                if h.startswith(('https://mtapp.com.br/','https://wa.me/')):self.links.append(h)
        def handle_endtag(self,tag):
            if tag=='body':self.body=False
            if tag in ('style','script'):self.skip-=1
        def handle_data(self,data):
            if self.body and not self.skip and data.strip():self.text.append(' '.join(data.split()))
    report=[]
    for name in ('online.html','presencial.html','recomeco.html'):
        a=Commercial(git('show','0641b937db6393b03a6c89b7ed19f237c5103162:'+name).decode())
        b=Commercial((out/name).read_text())
        assert ' '.join(a.text)==' '.join(b.text), f'Commercial text changed: {name}'
        assert a.links==b.links, f'Commercial link changed: {name}'
        report.append({'page':name,'body_text_preserved':True,'links_preserved':True,'links':b.links})
    for name in ('hero-lucas.jpg','resultado-1.jpg','resultado-2.jpg','resultado-3.jpg','resultado-4.png','lucas-sobre.jpg'):
        assert git('show','0641b937db6393b03a6c89b7ed19f237c5103162:'+name)==(out/name).read_bytes(), f'Original photo changed: {name}'
    summary={'release_commit':git('rev-parse','HEAD').decode().strip(),'verified_files':len(FILES),'original_photos_preserved':True,'commercial':report,'external_checkout_verified':False,'monthly_link_conflict':{'current':'https://mtapp.com.br/pay/c/fca58fca','documented':'https://mtapp.com.br/pay/c/d8751e51'},'publication_authorized':False}
    (out/'r5-integrity-report.json').write_text(json.dumps(summary,indent=2))
    print('R5 INTEGRITY '+json.dumps(summary))
else:raise SystemExit('Invalid mode')
