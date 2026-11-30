#!/usr/bin/env python3
"""Real-origin smoke checks. Run on the final served artifact; not run in the delivery sandbox."""
import argparse,json,sys
from pathlib import Path
from playwright.sync_api import sync_playwright
p=argparse.ArgumentParser();p.add_argument('--base-url',required=True);p.add_argument('--chromium',default='/usr/bin/chromium');p.add_argument('--out',default='atlas-live-results.json');a=p.parse_args()
results=[];errors=[]
def check(n,ok,d=None):
 results.append({'test':n,'passed':bool(ok),'detail':d});print(('PASS 'if ok else'FAIL ')+n)
with sync_playwright()as w:
 b=w.chromium.launch(headless=True,**({'executable_path':a.chromium} if Path(a.chromium).exists() else {}),args=['--no-sandbox'])
 try:
  for width,height in[(1440,950),(390,844),(844,390),(320,568),(568,320)]:
   c=b.new_context(viewport={'width':width,'height':height},device_scale_factor=2);page=c.new_page();page.on('pageerror',lambda e:errors.append(str(e)))
   response=page.goto(a.base_url.rstrip('/')+'/atlas/explorer/?country=CH',wait_until='domcontentloaded');page.wait_for_function('window.NZAtlasExplorer?.ready',timeout=60000)
   check(f'{width}x{height}: route serves',response.status==200)
   check(f'{width}x{height}: no document overflow',page.evaluate('document.documentElement.scrollWidth<=innerWidth'))
   page.evaluate("NZAtlasExplorer.open('search')");page.locator('#nx-search').fill('Kriens');page.locator('#nx-results [data-hit="place"]').first.click();page.wait_for_timeout(300)
   check(f'{width}x{height}: place selectable','Kriens'in page.locator('#at-region').inner_text())
   if width<500:
    point=page.evaluate('NZExplorerMap.selectedScreen()');sheet=page.locator('#at-panel').bounding_box();m=page.locator('.nx-map').bounding_box();check(f'{width}x{height}: selection visible',bool(point)and m['y']+point[1]<sheet['y']-10)
   page.evaluate("NZAtlasExplorer.field('base:population'); NZAtlasExplorer.open('compare')");url=page.evaluate('NZAtlasExplorer.viewURL()');page.goto(url,wait_until='domcontentloaded');page.wait_for_function('window.NZAtlasExplorer?.ready',timeout=60000)
   check(f'{width}x{height}: shared panel and field restore',page.evaluate("NZAtlasExplorer.getState().panel==='compare'&&NZAtlasExplorer.getState().field==='base:population'"))
   c.close()
 except Exception as e:check('Live suite completed',False,str(e))
 finally:b.close()
check('No page errors',not errors,errors)
Path(a.out).write_text(json.dumps({'environment':'Real-origin browser smoke test','results':results},indent=2))
sys.exit(1 if any(not r['passed']for r in results)else 0)
