import json,sys
from playwright.sync_api import sync_playwright
import os as _os
BOOK=_os.environ.get("BOOK","/tmp/am_test.json")
BOOK=BOOK if BOOK and _os.path.exists(BOOK) and not _os.environ.get("NOBOOK") else None
falas=sys.argv[1:]
with sync_playwright() as p:
    br=p.chromium.launch(**({"executable_path":"/usr/bin/google-chrome"} if __import__("os").path.exists("/usr/bin/google-chrome") else {})); pg=br.new_page(); errs=[]; pg.on("pageerror",lambda e:errs.append(str(e)))
    pg.add_init_script("localStorage.setItem('b90_toured','true'); window.B90_FAST=1;")
    pg.goto(_os.environ.get("SITE_URL","http://localhost:8766/index.html")); pg.wait_for_timeout(1200)
    (pg.set_input_files("#file",BOOK), pg.wait_for_timeout(3500)) if BOOK else pg.wait_for_timeout(800); pg.evaluate("$('splash').style.display='none'; askOpen()"); pg.wait_for_timeout(300)
    pg.evaluate("()=>{ ['askBotName','askTrain','userName','aiDay'].forEach(k=>localStorage.removeItem('b90_'+k)); askTest.reset(); }")
    for q in falas:
        pg.evaluate("q=>askTest.send(q)",q)
        a=pg.evaluate("()=>{const a=askTest.last(); return {tag:a.tag,pn:a.pn,mt:a.mt,upn:a.upn,txt:a.txt,refs:a.refs,q:a.q}}")
        print("👤",q,"\n  ",json.dumps(a,ensure_ascii=False)[:400])
    print("ERR",errs)
    br.close()
