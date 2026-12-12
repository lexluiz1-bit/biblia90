# Sugestões de usuários para a IA simulada

Quando uma resposta não ajuda, a pessoa toca em 👎 no app. A pergunta e a resposta ficam guardadas **só no celular dela**.

Se ela quiser ajudar, escreve **“enviar sugestões”** no chat. O app então:

1. mostra o conteúdo antes de qualquer envio (já sem nomes, números e e-mails que reconheceu);
2. deixa de fora conversas de momentos difíceis;
3. oferece os botões Copiar ou Compartilhar, e ela manda por WhatsApp ou e-mail para quem cuida do app.

## Ordem de trabalho

1. Salve cada arquivo recebido aqui, como `AAAA-MM-DD-algo.json`. Antes, confira que não ficou nenhum dado pessoal.
2. O ciclo de melhoria transforma essas perguntas em conversas de teste: `qa/feedback_to_convs.py cNN`.
3. A IA responde a essas conversas e o crítico avalia.
4. As correções são aplicadas e todos os testes antigos rodam de novo (regressão + sondas de memória).
5. Quem cuida do app revisa e publica.

Não coloque aqui texto da Bíblia Ave Maria nem de outras traduções protegidas.
