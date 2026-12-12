# Testes e ciclo de melhoria da IA simulada

- `setup.sh`: prepara uma sessão nova (servidor na porta 8766, Playwright).
- `run.py conversas.json saida [cpu]`: conversa com a IA e grava a transcrição (`.md` e `.json`).
  - Falas especiais: `##NOVA` abre uma conversa nova; `##HORAS n` faz passar n horas.
  - `MEM=1` mostra a memória da IA a cada resposta.
- `reg.py`: regressão com todas as conversas `c*/convs.json`, mais as sondas de memória (`mem_check.py`).
- `critico_prompt.md`, `rubrica.md`: crítico das respostas.
- `critico_memoria.md`: crítico da memória.
- `memoria_critico.md`: o que já foi resolvido e as regras fixas (o crítico lê antes de sugerir).
- `feedback_to_convs.py cNN`: transforma as sugestões de `feedback/*.json` em conversas de teste.
- `patches/`: correções no formato `rep(antigo, novo)`, com assert de que o trecho antigo existe uma única vez.
- `relatorios/`: resumo de cada ciclo (sem texto bíblico).

Os testes rodam **sem** a Bíblia Ave Maria (texto protegido, não pode ficar no repositório); por isso as citações aparecem sem texto.
