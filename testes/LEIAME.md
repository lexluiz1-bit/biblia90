# Testes da IA simulada

- `conversas.json`: banco de conversas inventadas pelo crítico (várias falas, temas misturados), mais a nota de cada ciclo.
- `rubrica.md`: como o crítico dá nota (leveza primeiro, depois jeito de pastor no WhatsApp, entendimento, continuidade e fidelidade).
- `critico_prompt.md`: a tarefa dada ao crítico em cada ciclo.
- `run.py`: roda as conversas no app (modo simulado, sem servidor) com o processador 4x mais lento e gera as transcrições.
- `reg.py`: roda todas as conversas de uma vez e mostra os sinais de regressão.

As transcrições não ficam aqui porque trazem trechos da Bíblia Ave Maria.


## 2026-12-10h · cérebro reorganizado
A IA simulada agora passa por uma única função `pensar()` em 8 passos (limpar → segurança → conversa → duas perguntas → continuação → entender → acolher → plano B). Regressão: 120 conversas, 606 turnos, 0 erros JS, respostas equivalentes à versão anterior.
