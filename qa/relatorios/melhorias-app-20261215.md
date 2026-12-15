# Melhorias do app (15/12/2026), branch melhorias-app

**Não publicado:** `docs/` não foi alterado. Para publicar, copie `index.html`, `sw.js` e `ext/` para `docs/`.

## O que mudou
1. **Abertura mais leve.** O index.html caiu de 4,3 MB para 1,5 MB. O leitor de PDF (pdf.js e o worker) e as 24 ilustrações foram para `ext/` e carregam sob demanda. O service worker guarda esses arquivos em segundo plano (v94). Num 3G simulado, a primeira abertura caiu de 21,8 s para 7,6 s.
2. **Lembrete.** O app já tinha o ⏰ Lembrete diário (agenda). Agora ele oferece o lembrete uma única vez, logo depois que a pessoa marca o primeiro dia lido.
3. **Sugestões em 1 toque.** Depois do 👎 aparece o aviso "Quer mandar ao criador?" com o botão Enviar. Na tela de envio, o botão "📤 Enviar ao criador" manda direto ao servidor (Copiar e Compartilhar continuam). Para baixar as sugestões: `https://biblia90-ia.lexluiz1.workers.dev/?sugestoes=ADMIN` (`&apagar=1` apaga depois de baixar). Salve o resultado em `feedback/`.
4. **👥 Ler junto.** Grupo com código e link de convite pelo WhatsApp. Mostra quem leu hoje, quantos dias cada um leu e permite mandar um 🙏. A linha do grupo aparece no cartão do dia. O servidor guarda só o nome do grupo, o apelido e os dias lidos; o grupo some com 180 dias sem uso. Aparece também em "Seus dados".
5. **Menores:**
   - 🎧 Resumo do dia em áudio (cerca de 1 min, com BOOK_CTX/CH_CTX).
   - 🖼 Cartão do versículo (imagem 1080×1350 para o status).
   - 🔍 Letra grande no menu.
   - Marcos de 7, 30, 45 e 60 dias.
   - 📤 Compartilhar na celebração.

## Para funcionar no ar (Cloudflare)
- Cole o novo `servidor/servidor-ia.js` no Worker.
- Opcional: crie um KV e vincule com o nome **GRUPOS**. Sem ele, o servidor usa o CONTAGEM, que já existe.
- Crie a variável **ADMIN** (senha para baixar as sugestões).
- Enquanto o servidor não for atualizado, o grupo mostra um aviso e o botão de envio direto não aparece.

## Testes
- Regressão da IA: igual à de antes (fallback 6, erros JS 0, memória 21/21).
- `node --check`: ok.
- Fluxos testados no navegador com o servidor simulado: criar e entrar no grupo, 🙏, chip, envio de sugestões, PDF sob demanda, ilustrações, cartão, marcos e letra grande. Nenhum erro JS.

## Riscos
- O plano grátis do KV permite 1.000 gravações por dia na conta, divididas com o CONTAGEM. Cada pessoa no grupo grava cerca de 1 vez por dia.
- Sem internet na primeira vez, o PDF não abre até baixar `ext/pdf.min.js`. Antes ele vinha embutido.
- O cartão compartilha o versículo da tradução que a pessoa carregou (uso pessoal). Nada de texto protegido entra no repositório.
