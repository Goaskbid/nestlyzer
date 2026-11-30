#!/usr/bin/env python3
"""Install additive Explorer sources with checked build/nav hooks and a rollback manifest."""
import argparse,hashlib,json,shutil,sys,time
from pathlib import Path
p=argparse.ArgumentParser();p.add_argument('--root',required=True);p.add_argument('--no-hooks',action='store_true');a=p.parse_args()
root=Path(a.root).resolve();kit=Path(__file__).resolve().parents[1];builder=root/'build/build_site.mjs'
if not builder.is_file() or not (root/'src/atlas/atlas.js').is_file():sys.exit('Not a Nestlyzer source root; nothing changed.')
t=builder.read_text();anchor="// r22: every page gets the same header and footer."
if not a.no_hooks and anchor not in t:sys.exit('Build hook changed. No automatic patch applied. See Claude instructions.')
stamp=str(time.time_ns());backup=root/'.cache/atlas-explorer-backup'/stamp;backup.mkdir(parents=True,exist_ok=True);entries=[]
def backup_file(dst):
 rel=dst.relative_to(root).as_posix();old=dst.exists()
 if old:
  b=backup/rel;b.parent.mkdir(parents=True,exist_ok=True);shutil.copy2(dst,b)
 entries.append({'path':rel,'existed':old})
for src in (kit/'overlay').rglob('*'):
 if src.is_file():
  dst=root/src.relative_to(kit/'overlay');backup_file(dst);dst.parent.mkdir(parents=True,exist_ok=True);shutil.copy2(src,dst)
if not a.no_hooks:
 hook="if (!FAST) { const {buildAtlasExplorer}=await import('./build_atlas_explorer.mjs'); buildAtlasExplorer(ROOT); } // Atlas Explorer additive hook"
 if hook not in t:
  at=t.index(anchor);end=t.index('\n',at);t=t[:end+1]+hook+'\n'+t[end+1:]
 t=t.replace('<a href="/atlas/">Atlas</a>','<a href="/atlas/explorer/">Atlas</a>')
 backup_file(builder);builder.write_text(t)
manifest={'root':str(root),'backup':str(backup),'files':entries,'originalZipUntouched':True}
(backup/'manifest.json').write_text(json.dumps(manifest,indent=2));print(json.dumps({'installed':len(entries),'rollbackManifest':str(backup/'manifest.json'),'next':'Run the normal site build, then your normal release gate.'},indent=2))
