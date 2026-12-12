# Junta os arquivos de sugestões exportados pelo app (biblia90/feedback/*.json) e gera conversas de teste para um ciclo.
# Uso: python3 feedback_to_convs.py cNN   -> cria /home/claude/qa/cNN/convs.json (sem repetir perguntas já testadas)
import json,glob,sys,os,unicodedata
f=lambda s:''.join(c for c in unicodedata.normalize('NFD',s.lower()) if unicodedata.category(c)!='Mn').strip()
ciclo=sys.argv[1]; vistos=set()
for g in glob.glob('/home/claude/qa/c*/convs.json'):
    for c in json.load(open(g)): vistos.update(f(x) for x in c['falas'])
convs=[]
for arq in sorted(glob.glob('/home/claude/biblia90/feedback/*.json')):
    try: d=json.load(open(arq))
    except Exception: continue
    for i,it in enumerate(d.get('itens',[])):
        if f(it['pergunta']) in vistos: continue
        vistos.add(f(it['pergunta']))
        convs.append({"id":f"{ciclo}-fb{len(convs)+1:02d}","objetivo":f"Usuário real marcou 👎 (resposta antiga: {it['resposta'][:120]})","falas":[*it.get('antes',[]),it['pergunta']],"origem":os.path.basename(arq)})
os.makedirs(f'/home/claude/qa/{ciclo}',exist_ok=True)
json.dump(convs[:10],open(f'/home/claude/qa/{ciclo}/convs.json','w'),ensure_ascii=False,indent=1)
print(len(convs),"conversas novas de usuários;",min(10,len(convs)),"entram neste ciclo")
