"""Prepare only tracked release bytes, preserve R5 asset lock, allow explicit R6 deltas."""
import hashlib,json,pathlib,subprocess,sys,re
root=pathlib.Path.cwd()
out=pathlib.Path(sys.argv[1]);out.mkdir(parents=True,exist_ok=True)
git=lambda *a:subprocess.check_output(['git',*a])
sha=lambda b:hashlib.sha256(b).hexdigest()
lock={line.split('  ',1)[1]:line.split('  ',1)[0] for line in (root/'.github/qa/r5-approved.sha256').read_text().splitlines() if line}
assert len(lock)==41
changed=set('index.html landing-institucional.html qualificacao.html online.html presencial.html recomeco.html scripts/conversion.js'.split())
extra=set('privacidade.html _headers styles/privacy.css scripts/home-carousel.js scripts/presencial-links.js'.split())
assert changed<=set(lock)
manifest={}
for name in sorted(set(lock)|extra):
    path='docs/LM-WEB-R5-IMAGE-REPORT.json' if name=='image-report.json' else name
    data=git('show','HEAD:'+path)
    if name in lock:
        original=git('show','11b43927dc09b2c4ef9a32fa23f05d943a8e7a1d:'+path)
        assert sha(original)==lock[name],f'R5 original mismatch {name}'
        if name not in changed:assert sha(data)==lock[name],f'Unauthorized modification {name}'
        else:
            # Exact preservation of approved financial terms and existing checkout targets.
            for pattern in (rb'R\$\s*[\d.,]+',rb'href="(https://(?:mtapp\.com\.br|wa\.me)[^"]+)"'):
                assert re.findall(pattern,data)==re.findall(pattern,original),f'Commercial change {name}'
    if name=='image-report.json':continue
    p=out/name;p.parent.mkdir(parents=True,exist_ok=True);p.write_bytes(data)
    manifest[name]=sha(data)
report=pathlib.Path('/tmp/lm-r6-report');report.mkdir(exist_ok=True)
(report/'release-manifest.json').write_text(json.dumps({'commit':git('rev-parse','HEAD').decode().strip(),'files':manifest,'preserved_r5_files':len(lock)-len(changed),'authorized_modified_files':sorted(changed),'new_files':sorted(extra)},indent=2))
print('R6 integrity: '+str(len(manifest))+' deployable files, unchanged R5 assets verified')
