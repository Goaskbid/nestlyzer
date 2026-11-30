#!/usr/bin/env python3
import argparse,json,shutil,sys
from pathlib import Path
p=argparse.ArgumentParser();p.add_argument('manifest');a=p.parse_args();f=Path(a.manifest).resolve();m=json.loads(f.read_text());root=Path(m['root']).resolve();backup=f.parent
for e in reversed(m['files']):
 dst=(root/e['path']).resolve()
 if not dst.is_relative_to(root):sys.exit('Unsafe rollback path')
 if e['existed']:
  dst.parent.mkdir(parents=True,exist_ok=True);shutil.copy2(backup/e['path'],dst)
 elif dst.is_file():dst.unlink()
for rel in ['assets/atlas-explorer','atlas/explorer']:
 d=root/rel
 if d.is_dir():shutil.rmtree(d)
smap=root/'sitemap-atlas-explorer.xml'
if smap.is_file():smap.unlink()
print('Source and additive generated-route rollback complete. Run the normal site build and publication step to rebuild navigation and sitemaps.')
