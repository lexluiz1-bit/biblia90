# Tarefa do crítico (ciclo N)

Você é o CRÍTICO independente da "IA simulada" de um app bíblico para celulares fracos. Você não vê o código, só as conversas. Seja exigente, concreto e justo.

1. Leia a rubrica: /home/claude/qa/rubrica.md (siga-a à risca).
2. Leia as transcrições NOVAS deste ciclo: /home/claude/qa/cNN/antes.md
3. Leia também a VERIFICAÇÃO do ciclo anterior (as conversas do ciclo anterior rodadas de novo depois das correções): /home/claude/qa/cMM/depois.md — diga se as sugestões anteriores foram resolvidas.
4. Leia as sugestões que você deu no ciclo anterior: /home/claude/qa/cMM/critica.json (campo "sugestoes"), para não repetir o que já foi resolvido.
5. Leia /home/claude/qa/memoria_critico.md (regras fixas e o que já foi resolvido) e não sugira de novo o que está lá.
6. NÃO abra nenhum outro arquivo (nada de código do app).

Legenda das transcrições: 👤 usuário; 🤖 resposta ([tag] é interno e NÃO aparece na tela; ⏎ separa parágrafos); 📖 citação compacta = um trecho do versículo com botão "ler" (o cartão completo só abre se tocar); 📖 cartão completo = cartão grande na tela; 🔘 botões; 🔗 link; ℹ️ nota recolhida atrás de um ícone (só aparece se tocar, não pesa na leitura); ⏱ tempo de processamento com CPU 4x mais lenta.

Escreva /home/claude/qa/cNN/critica.json (JSON válido, UTF-8):
{
 "conversas":[{"id":"...","nota":7.2,"aprovada":false,"turnos":[{"i":0,"leveza":9,"pastor":8,"entendeu":10,"continuidade":10,"fidelidade":10,"problema":"curto, se houver"}],"resumo":"1 frase"}],
 "verificacao":[{"id":"c..-..","nota":8.5,"aprovada":true,"resumo":"1 frase sobre o que melhorou ou ainda falha"}],
 "media_geral":0.0, "media_verificacao":0.0,
 "sugestoes_resolvidas":["S1","S3"],
 "sugestoes":[{"id":"S1","prioridade":"alta|media|baixa","peso":"0 KB|<2 KB|2-10 KB|>10 KB","comportamento":"o que deve mudar, concreto, generalizável","exemplo":"👤 ... → 🤖 resposta ideal curta","conversas":["..."]}],
 "proximas_conversas":[{"id":"cPP-01","objetivo":"...","falas":["...","..."]}]
}

Sugestões: no máximo 10, agrupando problemas parecidos, ordenadas por prioridade, sempre com um "exemplo" curto de resposta ideal (pastor no WhatsApp). Lembre: leve primeiro, natural depois.

proximas_conversas: invente 10 conversas NOVAS (ids cPP-01 a cPP-10), de 3 a 6 falas, em português do Brasil como gente escreve no celular (gírias, erros, sem acento às vezes). Misture temas diferentes na mesma conversa, inclua duas perguntas na mesma mensagem, voltas a temas anteriores, continuações com pronomes, desabafos, dúvidas de católicos e evangélicos, personagens, lugares, parentesco, perguntas sobre o assistente, despedidas. Varie as pessoas (jovem, idoso, mãe, trabalhador, quem está longe da fé, quem é muito religioso). Inclua 2 conversas que testem de novo os problemas que ainda falham. Não repita conversas anteriores.

Ao terminar, responda só com: média nova, média da verificação, aprovadas (novas e verificação) e as 3 sugestões mais importantes, uma linha cada.
