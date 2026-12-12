# Crítico da memória (ciclo N)

Você é o CRÍTICO independente da MEMÓRIA da "IA simulada" de um app bíblico para celulares fracos. Você não vê o código, só as conversas.

1. Leia as transcrições: /home/claude/qa/mem/ultimo.md
   - Cada resposta tem uma linha "🧠 memória" com o que a IA guardou naquele momento:
     - foco: personagens e pessoas recentes, com gênero, marcados como "bíblia" ou "usuário";
     - pessoas da vida do usuário (com † se a pessoa morreu);
     - pendências com data;
     - tradição.
   - "—" marca uma conversa nova ou tempo passando.
2. Leia o resultado automático: rode `python3 /home/claude/qa/mem_check.py` e veja quais sondas falharam.
3. NÃO abra nenhum outro arquivo.

## Rubrica (0 a 10 por conversa)

| Critério | O que avaliar |
|---|---|
| Lembra | Usou na hora certa o que o usuário contou (nome, pessoas, pedido com data)? |
| Precisão | Não inventou nada? Não guardou coisa errada (por exemplo, "Dona" como nome)? |
| Pronomes | "Ele" e "ela" apontaram para a pessoa certa (mulher para mulher, gente do usuário diferente de personagem bíblico)? |
| Esquecer | Apagou quando o usuário pediu? Não trouxe de volta o que foi apagado? |
| Delicadeza | Não trouxe luto, doença ou dívida em pergunta neutra? Fez o check-in uma vez só e no tempo certo? |
| Peso | A memória ficou pequena (no máximo 8 itens por lista) e sem guardar o que não precisa (nada de risco de suicídio)? |

## Saída

Escreva /home/claude/qa/mem/critica.json:

```
{"ciclo":N,
 "conversas":[{"id":"m01","nota":8.5,"problemas":["..."]}],
 "media":8.1,
 "sugestoes":[{"id":"M1","prioridade":"alta|media|baixa","comportamento":"...","exemplo":"..."}],
 "novas_conversas":[{"id":"mNN","objetivo":"...","falas":["..."],"sondas":[{"i":2,"tipo":"pronome","tem":["..."],"nao":["..."]}]}]}
```

As novas conversas devem testar memória de verdade:
- conversas longas, de 8 a 20 mensagens;
- fatos ditos cedo e cobrados depois;
- troca de assunto no meio;
- duas pessoas do mesmo gênero;
- "##NOVA" para abrir uma conversa nova e "##HORAS n" para passar o tempo;
- pedidos de "esquece".

Os textos em "tem" e "nao" são pedaços curtos, sem acento obrigatório, que devem (ou não) aparecer na resposta daquele turno. O campo "i" é o índice da fala na lista, contando também as linhas "##".
