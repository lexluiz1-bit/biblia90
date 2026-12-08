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
// =====================================================================
const MODELO_PADRAO = "@cf/google/gemma-4-26b-a4b-it";
const LIMITE_POR_PESSOA = 15;
// Regras fixas do servidor: o app não consegue trocá-las (evita uso do servidor para outros fins
// e reduz respostas inventadas). A IA só pode usar o resumo e as passagens que o app envia.
const REGRAS = "Você é um assistente de estudo bíblico de um aplicativo de leitura da Bíblia. Responda sempre em português do Brasil, com tom acolhedor e simples, em no máximo 4 frases curtas. Não tome partido entre igrejas. Use SOMENTE o resumo e as passagens que vierem na mensagem: não cite nenhuma outra referência bíblica, não invente versículos, nomes, datas ou fatos, e não escreva citações entre aspas. Mencione apenas as referências recebidas, entre parênteses. Se o material recebido não responder à pergunta, diga com honestidade que não encontrou isso nas passagens e sugira ler o capítulo ou conversar com um padre ou pastor. Se a pergunta não tiver relação com a Bíblia ou a fé, diga gentilmente que só ajuda com a Bíblia.";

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
    if (req.method === "GET") return J({ ok: true, app: "biblia90", modelo, limite: lim, senha: !!env.SENHA, contagem: !!env.CONTAGEM });
    if (req.method !== "POST") return J({ erro: "metodo" }, 405);
    if (env.SENHA && (req.headers.get("Authorization") || "") !== "Bearer " + env.SENHA) return J({ erro: "senha" }, 401);
    if (!env.AI) return J({ erro: "sem_ai", detalhe: "Vincule o Workers AI com o nome AI." }, 500);

    let body;
    try { body = await req.json(); } catch (e) { return J({ erro: "json" }, 400); }
    // só a última mensagem do usuário é usada; as regras são sempre as do servidor
    const ult = (Array.isArray(body.messages) ? body.messages : []).filter(m => m && m.role === "user" && typeof m.content === "string").pop();
    if (!ult) return J({ erro: "vazio" }, 400);
    const msgs = [{ role: "system", content: REGRAS }, { role: "user", content: ult.content.slice(0, 5000) }];

    // limite por aparelho (só se o KV CONTAGEM estiver vinculado)
    const dia = new Date().toISOString().slice(0, 10);
    const quem = (req.headers.get("X-Cliente") || "").replace(/[^a-z0-9-]/gi, "").slice(0, 40) || ("ip-" + (req.headers.get("CF-Connecting-IP") || "?"));
    let usados = 0, chave = "";
    if (env.CONTAGEM) {
      chave = dia + ":" + await hash(quem);
      try { usados = Number(await env.CONTAGEM.get(chave) || 0); } catch (e) { usados = 0; }
      if (usados >= lim) return J({ erro: "limite", limite: lim, restantes: 0 }, 429);
    }

    try {
      const r = await env.AI.run(modelo, {
        messages: msgs,
        max_tokens: 300,
        temperature: 0.2,
      });
      const txt = (r && (r.response || (r.choices && r.choices[0] && r.choices[0].message && r.choices[0].message.content) || (r.result && r.result.response))) || "";
      // se a cota grátis de gravações do KV (1.000 por dia) acabar, a resposta continua sendo entregue
      if (env.CONTAGEM) { try { await env.CONTAGEM.put(chave, String(usados + 1), { expirationTtl: 172800 }); } catch (e) {} }
      return J({ choices: [{ message: { role: "assistant", content: String(txt) } }], modelo, limite: lim, restantes: env.CONTAGEM ? Math.max(0, lim - usados - 1) : null });
    } catch (e) {
      const m = String((e && e.message) || e);
      const cota = /neuron|quota|limit|4006|429/i.test(m);
      return J({ erro: cota ? "cota" : "ia", detalhe: m.slice(0, 200) }, cota ? 429 : 502);
    }
  },
};

async function hash(s) {
  const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return [...new Uint8Array(d)].slice(0, 12).map(b => b.toString(16).padStart(2, "0")).join("");
}
