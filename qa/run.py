import os
# Executa conversas na IA simulada (modo local, sem servidor) e salva transcrições.
# uso: python3 run.py convs.json saida_prefixo [cpu_throttle]
import json, sys, time
from playwright.sync_api import sync_playwright
import os as _os
BOOK=_os.environ.get("BOOK","/tmp/am_test.json")
BOOK=BOOK if BOOK and _os.path.exists(BOOK) and not _os.environ.get("NOBOOK") else None
convs=json.load(open(sys.argv[1])); out=sys.argv[2]; thr=float(sys.argv[3]) if len(sys.argv)>3 else 4
JS_LAST="""async()=>{ const a=askTest.last(); if(!a) return null; const vs=[];
 for(const r of (a.refs||[]).slice(0,4)){ let t=""; try{ const d=await askTest.ref(r); t=d&&d.vs?d.vs.map(v=>Array.isArray(v)?v[v.length-1]:(v.t||v.txt||"")).join(" "):""; }catch(e){} vs.push([r,String(t).slice(0,140)]); }
 const b=[...document.querySelectorAll('.askb.bot')].pop();
 const qs=b?[...b.querySelectorAll('.askq')].map(x=>x.innerText.replace(/\s*ler$/,'')):[]; const full=b?b.querySelectorAll('.askv').length:0;
 return {tag:a.tag||"",txt:a.txt||[],ask:a.ask||"",vs,qs,full,chips:a.chips||[],nota:[a.fuNote,a.how].filter(Boolean).join(" "),link:a.link?a.link[1]:"",ms:Math.round(window.__askMs||0),dom:b?b.innerText.length:0,learn:a.learnQ?1:0}; }"""
res=[]
with sync_playwright() as p:
    br=p.chromium.launch(**({"executable_path":"/usr/bin/google-chrome"} if __import__("os").path.exists("/usr/bin/google-chrome") else {}))
    pg=br.new_page(viewport={"width":390,"height":820}); errs=[]; pg.on("pageerror",lambda e:errs.append(str(e)))
    pg.add_init_script("localStorage.setItem('b90_toured','true'); window.B90_FAST=1;")
    pg.goto(_os.environ.get("SITE_URL","http://localhost:8766/index.html")); pg.wait_for_timeout(1200)
    (pg.set_input_files("#file",BOOK), pg.wait_for_timeout(3500)) if BOOK else pg.wait_for_timeout(800); pg.evaluate("$('splash').style.display='none'; askOpen()")
    pg.wait_for_timeout(500)
    cdp=pg.context.new_cdp_session(pg); cdp.send("Emulation.setCPUThrottlingRate",{"rate":thr})
    for c in convs:
        pg.evaluate("()=>{ ['askBotName','askTrain','userName','aiDay'].forEach(k=>localStorage.removeItem('b90_'+k)); askTest.reset(); askTest.zerar&&askTest.zerar(); }")
        turns=[]
        for q in c["falas"]:
            e0=len(errs)
            if q.startswith("##NOVA"): pg.evaluate("()=>askTest.nova()"); turns.append({"u":q,"b":None,"erro":[]}); continue
            if q.startswith("##HORAS"): pg.evaluate("h=>askTest.envelhecer(h)",int(q.split()[1])); turns.append({"u":q,"b":None,"erro":[]}); continue
            pg.evaluate("q=>askTest.send(q)",q)
            r=pg.evaluate(JS_LAST)
            mem=pg.evaluate("()=>askTest.cv?askTest.cv():null")
            turns.append({"u":q,"b":r,"erro":errs[e0:],"mem":mem})
        res.append({"id":c["id"],"objetivo":c.get("objetivo",""),"turnos":turns})
    br.close()
json.dump(res,open(out+".json","w"),ensure_ascii=False,indent=1)
# transcrição legível para o crítico
L=[]
for c in res:
    L.append(f"\n### Conversa {c['id']}" + (f" — objetivo: {c['objetivo']}" if c['objetivo'] else ""))
    for t in c["turnos"]:
        if t["b"] is None and t["u"].startswith("##"): L.append("— " + ("(o usuário abriu uma conversa nova)" if t["u"].startswith("##NOVA") else f"(passaram {t['u'].split()[1]} horas)")); continue
        b=t["b"] or {}
        L.append(f"👤 {t['u']}")
        s=f"🤖 [{b.get('tag','')}] " + " ⏎ ".join(b.get("txt",[]))
        if b.get("qs"): s+= "\n   📖 citação compacta (toque em 'ler' abre o cartão): " + " | ".join(b["qs"])
        if b.get("full"): s+= f"\n   📖 {b['full']} cartão(ões) completo(s): " + " | ".join(f"{r}: “{x}”" for r,x in b["vs"][:b['full']])
        if b.get("ask"): s+= "\n   🤖 (depois da citação) " + b["ask"]
        if b.get("link"): s+= f"\n   🔗 {b['link']}"
        if b.get("chips"): s+= "\n   🔘 botões: " + " · ".join(b["chips"])
        if b.get("nota"): s+= "\n   ℹ️ (nota recolhida atrás de um ícone, só aparece se tocar): " + b["nota"][:220]
        if os.environ.get("MEM") and t.get("mem"):
            m=t["mem"]; s+= "\n   🧠 memória: foco=" + ", ".join(f"{e['n']}({e['g']},{'bíblia' if e['k']=='b' else 'usuário'})" for e in m.get('ent',[])[-4:]) + " · pessoas=" + ", ".join(p['rel']+(' '+p['nome'] if p.get('nome') else '')+(' †' if p.get('morto') else '') for p in m.get('ppl',[])) + " · pendências=" + ",".join(x['it'] for x in m.get('pend',[])) + f" · tradição={m.get('trad')}"
        s+= f"\n   ⏱ {b.get('ms',0)} ms (CPU {thr:g}x mais lenta) · {b.get('dom',0)} caracteres na tela"
        if t["erro"]: s+="\n   ❌ ERRO JS: "+"; ".join(t["erro"])
        L.append(s)
open(out+".md","w").write("\n".join(L))
ms=[t["b"]["ms"] for c in res for t in c["turnos"] if t.get("b")]
print(f"{len(res)} conversas, {len(ms)} turnos, ms médio {sum(ms)/max(1,len(ms)):.0f}, máx {max(ms) if ms else 0}")
