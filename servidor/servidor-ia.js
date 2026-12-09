// =====================================================================
//  Servidor de IA do app "Bíblia em 90 dias" (Cloudflare Worker)
//  - Recebe a pergunta do app, pede a resposta ao Workers AI e devolve.
//  - NÃO guarda perguntas nem respostas.
//  - Se você vincular um KV chamado CONTAGEM, conta só QUANTAS perguntas
//    cada aparelho fez no dia (um código anônimo), para aplicar o limite.
//  Variáveis opcionais (Configurações > Variáveis):
//    SENHA   -> se definida, só quem souber a senha consegue usar
//    LIMITE  -> perguntas por aparelho por dia (padrão 15)
//    MODELO  -> modelo do Workers AI (padrão abaixo)
//    LIMITE_FORA -> perguntas fora do tema recusadas por aparelho por dia (padrão 50)
//    ROTEADOR -> modelo que escolhe a resposta preparada (padrão: Llama 3.2 3B)
//  Busca por significado: o app envia frases curtas (modo "embed") e recebe vetores;
//  o roteador (modo "rotear") recebe a pergunta e até 8 opções e devolve só o número.
//  Esses dois modos custam muito pouco e não descontam do limite diário de respostas.
//  Economia: antes de responder, uma triagem curtinha (cerca de 1 neuron) confere se
//  a pergunta é sobre a Bíblia ou a fé. Se não for, recusa sem gastar a resposta
//  completa e sem descontar do limite diário da pessoa.
// =====================================================================
const VERSAO = "2026-12-09 reserva";
const RESERVA_PADRAO = "@cf/meta/llama-3.2-3b-instruct"; // usado se o modelo principal falhar ou vier vazio
const EMBED = "@cf/baai/bge-m3";              // compara o sentido das frases (multilíngue)
const ROTEADOR_PADRAO = "@cf/meta/llama-3.2-3b-instruct"; // IA pequena que só escolhe um número
const MODELO_PADRAO = "@cf/google/gemma-4-26b-a4b-it";
const LIMITE_POR_PESSOA = 15;
const LIMITE_FORA = 50;
const RECUSA = "Desculpe, eu só ajudo com perguntas sobre a Bíblia e a fé. Pergunte, por exemplo, sobre um sentimento, um personagem ou um versículo.";
const TRIAGEM = "Você faz a triagem de perguntas de um aplicativo da Bíblia. Responda só SIM ou NAO. Responda SIM se a pergunta tiver qualquer relação com Bíblia, Deus, fé, religião, oração, moral, sentimentos, família, trabalho, sofrimento ou vida pessoal. Responda NAO só se for claramente sobre outro assunto, como esporte, receitas, política, notícias, tecnologia, compras, jogos, piadas, tarefas escolares ou contas.";
// Regras fixas do servidor: o app não consegue trocá-las (evita uso do servidor para outros fins
// e reduz respostas inventadas). A IA só pode usar o resumo e as passagens que o app envia.
const REGRAS = "Você é um assistente de estudo bíblico de um aplicativo de leitura da Bíblia. Responda sempre em português do Brasil, com tom acolhedor e simples, em no máximo 4 frases curtas. Não tome partido entre igrejas. Use principalmente o resumo e as passagens que vierem na mensagem e mencione as referências recebidas entre parênteses. Se quiser indicar outro versículo, escreva só a referência entre colchetes duplos, por exemplo [[Jo 3,16]], sem escrever o texto dele: o app mostra o texto da Bíblia e confere. Nunca escreva de memória o texto de um versículo entre aspas e não invente nomes, datas, parentescos ou fatos. Se o material recebido não responder à pergunta, diga com honestidade que não encontrou isso nas passagens e sugira ler o capítulo ou conversar com um padre ou pastor. Se a pergunta não tiver relação com a Bíblia ou a fé, diga gentilmente que só ajuda com a Bíblia.";

export default {
  async fetch(req, env) {
    const cors = {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Cliente",
    };
    const J = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { ...cors, "Content-Type": "application/json; charset=utf-8" } });
    if (req.method === "OPTIONS") return new Response(null, { headers: cors });
    const lim = Number(env.LIMITE || LIMITE_POR_PESSOA);
    const modelo = env.MODELO || MODELO_PADRAO;
    if (req.method === "GET") return J({ ok: true, app: "biblia90", versao: VERSAO, recursos: ["respostas", "significado", "roteador"], modelo, limite: lim, senha: !!env.SENHA, contagem: !!env.CONTAGEM });
    if (req.method !== "POST") return J({ erro: "metodo" }, 405);
    if (env.SENHA && (req.headers.get("Authorization") || "") !== "Bearer " + env.SENHA) return J({ erro: "senha" }, 401);
    if (!env.AI) return J({ erro: "sem_ai", detalhe: "Vincule o Workers AI com o nome AI." }, 500);

    let body;
    try { body = await req.json(); } catch (e) { return J({ erro: "json" }, 400); }
    // busca por significado: vetores das frases (não guarda nada)
    if (body.modo === "embed") {
      const textos = (Array.isArray(body.textos) ? body.textos : []).slice(0, 32).map(t => String(t).slice(0, 600)).filter(Boolean);
      if (!textos.length) return J({ erro: "vazio" }, 400);
      try {
        const r = await env.AI.run(EMBED, { text: textos });
        return J({ vetores: (r && (r.data || r.response)) || [] });
      } catch (e) { return erroIA(e, J); }
    }
    // roteador: escolhe qual resposta preparada serve (devolve só o número; 0 = nenhuma)
    if (body.modo === "rotear") {
      const pergunta = String(body.pergunta || "").slice(0, 300);
      const ops = (Array.isArray(body.opcoes) ? body.opcoes : []).slice(0, 8).map((o, i) => `${i + 1}) ${String((o && o.t) || "").slice(0, 140)}`);
      if (!pergunta || !ops.length) return J({ erro: "vazio" }, 400);
      const sys = "Você escolhe qual das perguntas preparadas de um aplicativo da Bíblia corresponde ao que o usuário quer saber. Responda apenas com o número da opção. Se nenhuma servir, responda 0.";
      try {
        const r = await env.AI.run(env.ROTEADOR || ROTEADOR_PADRAO, { messages: [{ role: "system", content: sys }, { role: "user", content: `Pergunta do usuário: ${pergunta}\nOpções:\n${ops.join("\n")}\nNúmero:` }], max_tokens: 4, temperature: 0 });
        const m = String(lerTexto(r)).match(/\d+/);
        return J({ n: m ? Math.min(Number(m[0]), ops.length) : 0 });
      } catch (e) { return erroIA(e, J); }
    }

    // só a última mensagem do usuário é usada; as regras são sempre as do servidor
    const ult = (Array.isArray(body.messages) ? body.messages : []).filter(m => m && m.role === "user" && typeof m.content === "string").pop();
    if (!ult) return J({ erro: "vazio" }, 400);
    const msgs = [{ role: "system", content: REGRAS }, { role: "user", content: ult.content.slice(0, 3000) }];

    // limite por aparelho (só se o KV CONTAGEM estiver vinculado)
    const dia = new Date().toISOString().slice(0, 10);
    const quem = (req.headers.get("X-Cliente") || "").replace(/[^a-z0-9-]/gi, "").slice(0, 40) || ("ip-" + (req.headers.get("CF-Connecting-IP") || "?"));
    let usados = 0, chave = "", foraN = 0;
    const limFora = Number(env.LIMITE_FORA || LIMITE_FORA);
    if (env.CONTAGEM) {
      chave = dia + ":" + await hash(quem);
      try { usados = Number(await env.CONTAGEM.get(chave) || 0); foraN = Number(await env.CONTAGEM.get(chave + ":fora") || 0); } catch (e) {}
      if (usados >= lim) return J({ erro: "limite", limite: lim, restantes: 0 }, 429);
    }
    const restantes = env.CONTAGEM ? Math.max(0, lim - usados) : null;

    // triagem barata: só a pergunta, sem as passagens, e resposta de 1 palavra
    const pergunta = ((ult.content.match(/^Pergunta[^:\n]*:\s*(.+)$/m) || [])[1] || ult.content).slice(0, 300);
    // se a pessoa insistiu em usar a IA (botão no app), pula a triagem; a pergunta conta no limite normal
    if (!body.forcar && foraN < limFora) {
      try {
        const t = await env.AI.run(env.ROTEADOR || ROTEADOR_PADRAO, { messages: [{ role: "system", content: TRIAGEM }, { role: "user", content: pergunta }], max_tokens: 4, temperature: 0 });
        const v = String(lerTexto(t)).trim().toUpperCase();
        if (/^N[AÃ]O\b/.test(v)) {
          if (env.CONTAGEM) { try { await env.CONTAGEM.put(chave + ":fora", String(foraN + 1), { expirationTtl: 172800 }); } catch (e) {} }
          return J({ choices: [{ message: { role: "assistant", content: RECUSA } }], modelo, limite: lim, restantes, fora: true });
        }
      } catch (e) { /* se a triagem falhar, segue para a resposta normal */ }
    }

    // resposta: tenta o modelo principal; se falhar (ou vier vazio), usa o modelo reserva
    const gerar = async (m, max) => { const r = await env.AI.run(m, { messages: msgs, max_tokens: max, temperature: 0.2 }); return String(lerTexto(r) || "").replace(/<think>[\s\S]*?<\/think>/g, "").trim(); };
    let txt = "", usado = modelo, falha1 = "";
    try { txt = await gerar(modelo, 220); if (!txt) falha1 = "resposta vazia do modelo principal"; }
    catch (e) { falha1 = String((e && e.message) || e); if (/neuron|quota|4006|429/i.test(falha1)) return J({ erro: "cota", detalhe: falha1.slice(0, 200) }, 429); }
    if (!txt) {
      usado = env.RESERVA || RESERVA_PADRAO;
      try { txt = await gerar(usado, 260); } catch (e2) { const m2 = String((e2 && e2.message) || e2); const cota = /neuron|quota|4006|429/i.test(m2); return J({ erro: cota ? "cota" : "ia", detalhe: ("principal: " + falha1 + " | reserva: " + m2).slice(0, 300) }, cota ? 429 : 502); }
      if (!txt) return J({ erro: "ia", detalhe: ("principal: " + falha1 + " | reserva: resposta vazia").slice(0, 300) }, 502);
    }
    // se a cota grátis de gravações do KV (1.000 por dia) acabar, a resposta continua sendo entregue
    if (env.CONTAGEM) { try { await env.CONTAGEM.put(chave, String(usados + 1), { expirationTtl: 172800 }); } catch (e) {} }
    return J({ choices: [{ message: { role: "assistant", content: txt } }], modelo: usado, aviso: falha1 ? "modelo principal falhou: " + falha1.slice(0, 120) : undefined, limite: lim, restantes: env.CONTAGEM ? Math.max(0, lim - usados - 1) : null });
  },
};

function erroIA(e, J) {
  const m = String((e && e.message) || e);
  const cota = /neuron|quota|limit|4006|429/i.test(m);
  return J({ erro: cota ? "cota" : "ia", detalhe: m.slice(0, 200) }, cota ? 429 : 502);
}

function lerTexto(r) {
  return (r && (r.response || (r.choices && r.choices[0] && r.choices[0].message && r.choices[0].message.content) || (r.result && r.result.response))) || "";
}

async function hash(s) {
  const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return [...new Uint8Array(d)].slice(0, 12).map(b => b.toString(16).padStart(2, "0")).join("");
}
