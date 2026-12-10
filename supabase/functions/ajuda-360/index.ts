// Ajuda 360 — consultas do chatbot da aba Gestão (app Mapa de Vendas).
// Responde com dados reais do Gestão 360 (mesmo banco):
//   acao "consultor"   → status da prévia, status PJ, categoria/etapa de um consultor
//   acao "entrevistas" → entrevistas agendadas para o gestor (ou para a unidade dele)
// Sem IA externa e sem chave nova: usa só a service role do próprio projeto.
// Acesso: somente supervisor, gestor e administrativos. Gestor/supervisor só
// enxergam a própria unidade (ou, sem unidade, quem tem ele como gestor).
import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

const ALLOWED = ["admin", "administrativo", "licenciada", "secretaria", "gestor", "gestor_pleno", "gestor_master", "supervisor"];
const FULL_SCOPE = ["admin", "administrativo", "licenciada", "secretaria"];

const norm = (s: string | null | undefined) =>
  (s || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

const IGNORE = new Set(["de", "da", "do", "das", "dos", "e", "unidade"]);
const nameTokens = (s: string) => norm(s).split(" ").filter((t) => t.length >= 2 && !IGNORE.has(t));

/** Todas as palavras digitadas aparecem (como início de palavra) no nome. */
const nameMatches = (query: string[], name: string | null | undefined) => {
  if (!query.length) return false;
  const words = nameTokens(name || "");
  return query.every((q) => words.some((w) => w.startsWith(q)));
};

const sameUnit = (a: string | null | undefined, b: string | null | undefined) => {
  const x = norm(a).replace(/^unidade /, "");
  const y = norm(b).replace(/^unidade /, "");
  return !!x && x === y;
};

const PREVIA_LABEL: Record<string, string> = {
  NAO_ANALISADO: "Não analisado (documentação ainda não analisada)",
  AGUARDAR_PREVIA: "Aguardar prévia",
  APROVADO: "Aprovado",
  NAO_APROVADO: "Não aprovado pela Ademicon",
  NAO_APROVADO_DOC: "Não aprovado — regularizar em 24 horas",
  APROVADO_PENDENTE_DOC: "Aprovado, documento pendente",
};
const DOC_LABEL: Record<string, string> = { ok: "OK", corrigir: "Corrigir documento", pendente: "Pendente" };
const PJ_LABEL: Record<string, string> = {
  pendente: "Pendente",
  em_analise: "Em análise",
  aprovado_juridico: "Aprovado jurídico",
  reprovado: "Reprovado",
  retificacao_pj: "Retificação PJ (corrigir documentos)",
};
const PJ_JUR_LABEL: Record<string, string> = {
  NAO_ANALISADO: "Não analisado",
  EM_ANALISE: "Em análise",
  APROVADO: "Aprovado",
  REPROVADO: "Reprovado",
};
const CATEGORIA_LABEL: Record<string, string> = {
  iniciante: "Iniciante",
  junior: "Júnior",
  pleno: "Pleno",
  master: "Master",
  "parceiro sem pj": "Parceiro sem PJ",
  "parceiro pj": "Parceiro PJ",
  parceiro_pj: "Parceiro PJ",
  supervisor: "Supervisor",
  "gestor pleno": "Gestor Pleno",
  gestor_pleno: "Gestor Pleno",
  "gestor master": "Gestor Master",
  gestor_master: "Gestor Master",
  "master multiplicador": "Master Multiplicador",
  master_multiplicador: "Master Multiplicador",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Use POST" }, 405);

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const db = createClient(supabaseUrl, serviceKey);

    const token = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
    const { data: userData } = await db.auth.getUser(token);
    const user = userData?.user;
    if (!user) return json({ error: "Faça login novamente para consultar." }, 401);

    const { data: roleRows } = await db.from("user_roles").select("role").eq("user_id", user.id);
    const roles = (roleRows || []).map((r: { role: string }) => String(r.role));
    if (!roles.some((r) => ALLOWED.includes(r))) {
      return json({ error: "Consulta disponível só para supervisor, gestor e administrativo." }, 403);
    }
    const fullScope = roles.some((r) => FULL_SCOPE.includes(r));

    // Quem está perguntando: nome e unidade (perfil → unidade; senão, cadastro de consultor).
    const { data: profile } = await db.from("profiles").select("full_name, unit_id").eq("user_id", user.id).maybeSingle();
    const { data: units } = await db.from("units").select("id, name");
    const unitName = (id: string | null | undefined) => (units || []).find((u: { id: string }) => u.id === id)?.name ?? null;
    const myName: string = profile?.full_name || (user.user_metadata as Record<string, string>)?.full_name || "";
    let myUnit: string | null = unitName(profile?.unit_id);
    const myTokens = nameTokens(myName);

    // O PostgREST devolve no máximo 1000 linhas por vez: busca em páginas.
    const consultores: Array<Record<string, any>> = [];
    for (let from = 0; from < 20000; from += 1000) {
      const { data: page, error } = await db
        .from("consultores")
        .select("nome, unidade_id, equipe, categoria, etapa, ativo, data_inicio, data_desligamento, deleted_at")
        .is("deleted_at", null)
        .order("id")
        .range(from, from + 999);
      if (error) throw error;
      consultores.push(...(page || []));
      if (!page || page.length < 1000) break;
    }
    if (!myUnit && myTokens.length >= 2) {
      const me = consultores.find((c) => nameMatches(myTokens, c.nome));
      if (me) myUnit = unitName(me.unidade_id);
    }

    // Escopo: admins veem tudo; gestor/supervisor veem a própria unidade,
    // ou (sem unidade conhecida) só quem tem o nome dele como gestor.
    const inScope = (unidade: string | null | undefined, gestor?: string | null) => {
      if (fullScope) return true;
      if (myUnit) return sameUnit(unidade, myUnit);
      return myTokens.length >= 2 && nameMatches(myTokens, gestor);
    };

    const body = await req.json().catch(() => ({}));
    const acao = String(body?.acao || "");
    const nome = String(body?.nome || "").slice(0, 120);

    if (acao === "consultor") {
      const q = nameTokens(nome);
      if (!q.length) return json({ error: "Informe o nome do consultor." }, 400);

      const [{ data: cands }, { data: pjs }] = await Promise.all([
        db
          .from("candidatos_consultor")
          .select("nome, unidade, gestor, status_principal, status_documentacao, prazo_regularizacao, data_solicitacao_previa, data_aprovacao, data_inicio_prazo_pj, prazo_final_pj, dias_restantes_pj, updated_at")
          .range(0, 4999),
        db
          .from("cadastro_pj_consultores")
          .select("nome_completo, unidade, gestor, status, status_juridico, updated_at, deleted_at")
          .is("deleted_at", null),
      ]);

      type Out = Record<string, unknown> & { nome: string };
      const people = new Map<string, Out>();
      const get = (n: string) => {
        const k = norm(n);
        if (!people.has(k)) people.set(k, { nome: n });
        return people.get(k)!;
      };

      for (const c of cands || []) {
        if (!nameMatches(q, c.nome) || !inScope(c.unidade, c.gestor)) continue;
        const o = get(c.nome);
        o.unidade ??= c.unidade;
        o.gestor ??= c.gestor;
        o.previa = {
          status: c.status_principal,
          label: PREVIA_LABEL[c.status_principal] || c.status_principal || "Não analisado",
          documentacao: DOC_LABEL[c.status_documentacao] || c.status_documentacao || null,
          prazo_regularizacao: c.prazo_regularizacao,
          data_solicitacao_previa: c.data_solicitacao_previa,
          data_aprovacao: c.data_aprovacao,
        };
        if (c.prazo_final_pj || c.data_inicio_prazo_pj) {
          o.prazo_pj = { inicio: c.data_inicio_prazo_pj, final: c.prazo_final_pj, dias_restantes: c.dias_restantes_pj };
        }
      }
      for (const c of consultores) {
        const unidade = unitName(c.unidade_id);
        if (!nameMatches(q, c.nome) || !inScope(unidade, c.equipe)) continue;
        const o = get(c.nome);
        o.unidade ??= unidade;
        o.equipe = c.equipe;
        o.categoria = CATEGORIA_LABEL[norm(c.categoria)] || CATEGORIA_LABEL[c.categoria] || c.categoria;
        o.etapa = c.etapa;
        o.ativo = c.ativo && !c.data_desligamento;
        o.data_inicio = c.data_inicio;
      }
      for (const p of pjs || []) {
        if (!nameMatches(q, p.nome_completo) || !inScope(p.unidade, p.gestor)) continue;
        const o = get(p.nome_completo);
        o.unidade ??= p.unidade;
        o.gestor ??= p.gestor;
        o.pj = {
          status: p.status,
          label: PJ_LABEL[p.status] || p.status,
          juridico: PJ_JUR_LABEL[p.status_juridico] || p.status_juridico,
          atualizado_em: p.updated_at,
        };
      }

      const resultados = [...people.values()].slice(0, 5);
      return json({ resultados, total: people.size, escopo: fullScope ? "todas" : myUnit || "suas indicações" });
    }

    if (acao === "entrevistas") {
      // Gestor alvo: o nome digitado (admins) ou quem pergunta.
      const alvo = fullScope && nome.trim() ? nome : myName;
      const alvoTokens = nameTokens(alvo);
      let alvoUnit = alvo === myName ? myUnit : null;
      if (!alvoUnit && alvoTokens.length >= 2) {
        const c = consultores.find((x) => nameMatches(alvoTokens, x.nome));
        if (c) alvoUnit = unitName(c.unidade_id);
      }

      const now = new Date();
      const hoje = new Date(now.getTime() - 3 * 3600 * 1000).toISOString().slice(0, 10); // dia em Brasília
      const limite = new Date(now.getTime() + 60 * 24 * 3600 * 1000).toISOString();

      const [{ data: inds }, { data: ps }, { data: ags }] = await Promise.all([
        db
          .from("indicacoes_entrevista")
          .select("nome_completo, unidade, gestor, data_entrevista, entrevista_agendada_em, realizou_entrevista, archived, deleted_at")
          .is("deleted_at", null)
          .or(`data_entrevista.gte.${hoje},entrevista_agendada_em.gte.${now.toISOString()}`),
        db
          .from("processo_seletivo")
          .select("nome, unidade_interesse, agenda_data, agenda_status")
          .gte("agenda_data", now.toISOString())
          .lte("agenda_data", limite),
        db
          .from("entrevista_agendamentos")
          .select("candidato_nome, unidade, data, hora, status")
          .gte("data", hoje),
      ]);

      const itens: { quando: string; candidato: string; unidade: string | null; origem: string }[] = [];
      const ok = (unidade: string | null, gestor?: string | null) => {
        const doAlvo = (alvoTokens.length >= 2 && nameMatches(alvoTokens, gestor)) || (!!alvoUnit && sameUnit(unidade, alvoUnit));
        return doAlvo && inScope(unidade, gestor);
      };

      for (const i of inds || []) {
        if (i.archived || i.realizou_entrevista) continue;
        if (!ok(i.unidade, i.gestor)) continue;
        itens.push({
          quando: i.entrevista_agendada_em || i.data_entrevista,
          candidato: i.nome_completo,
          unidade: i.unidade,
          origem: "Indicação de entrevista",
        });
      }
      for (const p of ps || []) {
        if (p.agenda_status && /cancel/i.test(p.agenda_status)) continue;
        if (!ok(p.unidade_interesse)) continue;
        itens.push({ quando: p.agenda_data, candidato: p.nome, unidade: p.unidade_interesse, origem: "Processo seletivo" });
      }
      for (const a of ags || []) {
        if (a.status && /cancel/i.test(a.status)) continue;
        if (!ok(a.unidade)) continue;
        itens.push({ quando: `${a.data}T${a.hora || "00:00:00"}-03:00`, candidato: a.candidato_nome, unidade: a.unidade, origem: "Agendamento online" });
      }
      itens.sort((a, b) => String(a.quando).localeCompare(String(b.quando)));

      return json({ gestor: alvo || null, unidade: alvoUnit, entrevistas: itens.slice(0, 15), total: itens.length });
    }

    return json({ error: "Ação inválida." }, 400);
  } catch (e) {
    console.error("ajuda-360 erro:", e);
    return json({ error: "Não consegui consultar agora. Tente de novo em instantes." }, 500);
  }
});
