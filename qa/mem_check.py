# Crítico automático da memória: roda mem/convs.json e confere as sondas (sem LLM)
import json,subprocess,unicodedata,sys
f=lambda s:''.join(c for c in unicodedata.normalize('NFD',s.lower()) if unicodedata.category(c)!='Mn')
C=json.load(open('/home/claude/qa/mem/convs.json'))
subprocess.run(['python3','/home/claude/qa/run.py','/home/claude/qa/mem/convs.json','/home/claude/qa/mem/ultimo','4'],capture_output=True,env={**__import__('os').environ,'MEM':'1'})
R={c['id']:c for c in json.load(open('/home/claude/qa/mem/ultimo.json'))}
ok=tot=0; falhas=[]
for c in C:
  for s in c['sondas']:
    tot+=1; t=R[c['id']]['turnos'][s['i']]; b=t.get('b') or {}; txt=f(' '.join(b.get('txt',[]))+' '+(b.get('ask') or ''))
    good=all(f(x) in txt for x in s.get('tem',[])) and not any(f(x) in txt for x in s.get('nao',[]))
    ok+=good
    if not good: falhas.append(f"{c['id']}#{s['i']} [{s['tipo']}] 👤 {t['u']} → 🤖 {' ⏎ '.join(b.get('txt',[]))[:160]}")
print(f"memória: {ok}/{tot} sondas ok")
for x in falhas: print("  ✗",x)
