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
//  Ler junto (grupos) e sugestões: usam o KV GRUPOS (ou, se não houver, o CONTAGEM).
//    Grupo: só o nome do grupo, o apelido de cada um e os dias lidos (some 180 dias sem uso).
//    Sugestões (👎 da IA simulada): o app tira nomes e números antes de mandar; somem em 120 dias.
//    ADMIN -> senha para baixar as sugestões: abra  https://SEU-SERVIDOR/?sugestoes=SENHA
//             (acrescente &apagar=1 para apagar depois de baixar)
// =====================================================================
const VERSAO = "2026-12-15 grupos";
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
    const KV = env.GRUPOS || env.CONTAGEM;
    if (req.method === "GET") {
      const q = new URL(req.url).searchParams;
      if (q.has("sugestoes")) return baixarSugestoes(q, env, KV, J);
      return J({ ok: true, app: "biblia90", versao: VERSAO, recursos: ["respostas", "significado", "roteador"].concat(KV ? ["grupos", "sugestoes"] : []), modelo, limite: lim, senha: !!env.SENHA, contagem: !!env.CONTAGEM });
    }
    if (req.method !== "POST") return J({ erro: "metodo" }, 405);
    if (env.SENHA && (req.headers.get("Authorization") || "") !== "Bearer " + env.SENHA) return J({ erro: "senha" }, 401);
    let body;
    try { body = await req.json(); } catch (e) { return J({ erro: "json" }, 400); }
    const quem0 = (req.headers.get("X-Cliente") || "").replace(/[^a-z0-9-]/gi, "").slice(0, 40) || ("ip-" + (req.headers.get("CF-Connecting-IP") || "?"));
    if (body && body.modo === "grupo") return grupo(body, KV, J, quem0);
    if (body && body.modo === "sugestao") return sugestao(body, KV, J, quem0);
    if (!env.AI) return J({ erro: "sem_ai", detalhe: "Vincule o Workers AI com o nome AI." }, 500);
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

// ===================== Ler junto (grupos de leitura) =====================
const LETRAS_COD = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
const TTL_GRUPO = 180 * 86400, MAX_MEMBROS = 30;
const limpa = (t, n) => String(t || "").replace(/[<>\u0000-\u001f]/g, "").replace(/\s+/g, " ").trim().slice(0, n);
const aleat = (n, abc) => { const b = crypto.getRandomValues(new Uint8Array(n)); return [...b].map(x => abc[x % abc.length]).join(""); };
async function lerJ(KV, k) { try { const v = await KV.get(k); return v ? JSON.parse(v) : null; } catch (e) { return null; } }
async function contar(KV, k, max) { const n = Number(await KV.get(k) || 0); if (n >= max) return false; await KV.put(k, String(n + 1), { expirationTtl: 172800 }); return true; }
async function grupo(b, KV, J, quem) {
  if (!KV) return J({ erro: "sem_kv", detalhe: "Vincule um KV com o nome GRUPOS." }, 501);
  const acao = String(b.acao || ""), cod = String(b.codigo || "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 8);
  // "hoje" segue a data do celular de quem pede (fuso do Brasil), não a do servidor
  const dia = /^\d{4}-\d{2}-\d{2}$/.test(String(b.data || "")) ? String(b.data) : new Date().toISOString().slice(0, 10);
  if (acao === "criar") {
    const nome = limpa(b.nome, 40) || "Meu grupo", eu = limpa(b.eu, 24);
    if (!eu) return J({ erro: "nome" }, 400);
    if (!await contar(KV, "gc:" + dia + ":" + await hash(quem), 5)) return J({ erro: "limite" }, 429);
    let c = ""; for (let i = 0; i < 5 && !c; i++) { const t = aleat(6, LETRAS_COD); if (!await KV.get("g:" + t)) c = t; }
    if (!c) return J({ erro: "tente" }, 503);
    const tok = aleat(20, "abcdef0123456789"), p = aleat(6, "abcdefghjkmnpqrstuvwxyz23456789");
    const meta = { nome, criado: dia, m: [{ p, n: eu, h: await hash(tok) }] };
    await KV.put("g:" + c, JSON.stringify(meta), { expirationTtl: TTL_GRUPO });
    return J({ codigo: c, p, tok, grupo: await verGrupo(KV, c, meta, dia) });
  }
  const meta = cod && await lerJ(KV, "g:" + cod);
  if (!meta) return J({ erro: "codigo" }, 404);
  if (acao === "ver") return J({ grupo: await verGrupo(KV, cod, meta, dia) });
  if (acao === "entrar") {
    const eu = limpa(b.eu, 24); if (!eu) return J({ erro: "nome" }, 400);
    if (meta.m.length >= MAX_MEMBROS) return J({ erro: "cheio" }, 409);
    if (!await contar(KV, "ge:" + dia + ":" + await hash(quem), 10)) return J({ erro: "limite" }, 429);
    const tok = aleat(20, "abcdef0123456789"), p = aleat(6, "abcdefghjkmnpqrstuvwxyz23456789");
    meta.m.push({ p, n: eu, h: await hash(tok) });
    await KV.put("g:" + cod, JSON.stringify(meta), { expirationTtl: TTL_GRUPO });
    return J({ codigo: cod, p, tok, grupo: await verGrupo(KV, cod, meta, dia) });
  }
  const eu = meta.m.find(x => x.p === b.p);
  if (!eu || eu.h !== await hash(String(b.tok || ""))) return J({ erro: "membro" }, 403);
  const kM = "g:" + cod + ":" + eu.p;
  if (acao === "marcar" || acao === "amem") {
    const d = (await lerJ(KV, kM)) || { d: [], a: {} };
    if (acao === "marcar") {
      d.d = (Array.isArray(b.dias) ? b.dias : []).map(Number).filter(x => x > 0 && x < 400).slice(0, 400);
      d.tot = Math.min(400, Number(b.plano) || 90);
      if (b.leuHoje) d.hoje = dia;
    } else {
      const para = String(b.para || ""); if (!meta.m.some(x => x.p === para) || para === eu.p) return J({ erro: "para" }, 400);
      d.a = d.a || {}; d.a[para] = dia;
    }
    d.u = dia;
    await KV.put(kM, JSON.stringify(d), { expirationTtl: TTL_GRUPO });
    // renova o prazo do grupo no máximo 1 vez por mês (evita gravar à toa e conflito com quem está entrando)
    if (!meta.r || (Date.parse(dia) - Date.parse(meta.r)) > 30 * 86400e3) { meta.r = dia; await KV.put("g:" + cod, JSON.stringify(meta), { expirationTtl: TTL_GRUPO }); }
    return J({ grupo: await verGrupo(KV, cod, meta, dia) });
  }
  if (acao === "sair") {
    meta.m = meta.m.filter(x => x.p !== eu.p);
    try { await KV.delete(kM); } catch (e) {}
    if (meta.m.length) await KV.put("g:" + cod, JSON.stringify(meta), { expirationTtl: TTL_GRUPO }); else await KV.delete("g:" + cod);
    return J({ ok: true });
  }
  return J({ erro: "acao" }, 400);
}
async function verGrupo(KV, cod, meta, dia) {
  const ds = await Promise.all(meta.m.map(x => lerJ(KV, "g:" + cod + ":" + x.p)));
  const nomeDe = {}; meta.m.forEach(x => nomeDe[x.p] = x.n);
  return { codigo: cod, nome: meta.nome, membros: meta.m.map((x, i) => {
    const d = ds[i] || {};
    const amens = meta.m.filter((y, j) => j !== i && ds[j] && ds[j].a && ds[j].a[x.p] === dia).map(y => y.n);
    return { p: x.p, n: x.n, lidos: (d.d || []).length, ult: (d.d || []).length ? Math.max(...d.d) : 0, tot: d.tot || 90, hoje: d.hoje === dia, amens };
  }) };
}

// ===================== Sugestões (👎 da IA simulada) =====================
async function sugestao(b, KV, J, quem) {
  if (!KV) return J({ erro: "sem_kv" }, 501);
  const it = (Array.isArray(b.itens) ? b.itens : []).slice(0, 30).map(x => ({
    pergunta: limpa(x && x.pergunta, 300), resposta: limpa(x && x.resposta, 400), tag: limpa(x && x.tag, 30),
    antes: (Array.isArray(x && x.antes) ? x.antes : []).slice(0, 2).map(t => limpa(t, 160)), versao: limpa(x && x.versao, 40), data: limpa(x && x.data, 10),
  })).filter(x => x.pergunta);
  if (!it.length) return J({ erro: "vazio" }, 400);
  const dia = new Date().toISOString().slice(0, 10);
  if (!await contar(KV, "sn:" + dia + ":" + await hash(quem), 3)) return J({ erro: "limite" }, 429);
  await KV.put("sug:" + dia + ":" + aleat(8, "abcdefghjkmnpqrstuvwxyz23456789"), JSON.stringify(it), { expirationTtl: 120 * 86400 });
  return J({ ok: true, n: it.length });
}
async function baixarSugestoes(q, env, KV, J) {
  if (!env.ADMIN || q.get("sugestoes") !== env.ADMIN) return J({ erro: "senha" }, 401);
  if (!KV) return J({ erro: "sem_kv" }, 501);
  const L = await KV.list({ prefix: "sug:", limit: 200 }); const itens = [];
  for (const k of L.keys) { const v = await lerJ(KV, k.name); if (Array.isArray(v)) itens.push(...v); }
  if (q.get("apagar") === "1") for (const k of L.keys) { try { await KV.delete(k.name); } catch (e) {} }
  return J({ app: "Bíblia em 90 dias", tipo: "sugestoes-ia-simulada", itens });
}
