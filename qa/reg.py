# Regressão: roda todas as conversas já feitas e mostra sinais objetivos (sem crítico)
import json,glob,subprocess,sys,os
allc=[]
for f in sorted(glob.glob('/home/claude/qa/c*/convs.json')): allc+=json.load(open(f))
json.dump(allc,open('/tmp/allconvs.json','w'),ensure_ascii=False)
_r=subprocess.run(['python3','/home/claude/qa/run.py','/tmp/allconvs.json','/home/claude/qa/reg/ultimo','4'],capture_output=True,text=True)
if _r.returncode: print('ERRO run.py:',_r.stderr[-600:])
R=json.load(open('/home/claude/qa/reg/ultimo.json'))
T=[t for c in R for t in c['turnos']]; B=[t['b'] for t in T if t['b']]
nf=sum(1 for b in B if any('não peguei bem' in x or 'Não entendi bem' in x for x in b['txt']))
nb=sum(1 for b in B if b['tag']=='Busca'); er=sum(1 for t in T if t['erro'])
ms=[b['ms'] for b in B]; ch=[b['dom'] for b in B]
print(f"conversas {len(R)} · turnos {len(T)} · fallback {nf} · busca {nb} · erros JS {er} · ms médio {sum(ms)/len(ms):.0f} máx {max(ms)} · caracteres médios {sum(ch)/len(ch):.0f} · >600 chars {sum(1 for c in ch if c>600)}")
r=subprocess.run(['python3','/home/claude/qa/mem_check.py'],capture_output=True,text=True); print(r.stdout.strip())
