// Base de conhecimento do chatbot "Ajuda 360" (aba Gestão).
// Conteúdo copiado do Tutorial (Manual de Processos) e da abertura de chamado do
// Gestão 360 (mapadevendas360.com.br). Funciona sem IA externa: cada pergunta é
// comparada por palavras-chave. Perguntas sobre um consultor específico
// (status da prévia, status PJ, categoria) e entrevistas agendadas viram
// consulta ao banco pela função "ajuda-360".
import { tokenize } from "@/lib/localSearch";

export const G360 = "https://mapadevendas360.com.br";
export const LINK_CHAMADO = `${G360}/chamados`;
export const LINK_TUTORIAL = `${G360}/tutoria`;

export type FaqAjuda = {
  id: string;
  question: string;
  keywords: string[];
  answer: string;
};

const chamadoRodape = `\n\nNão resolveu? Abra um chamado no Gestão 360: [Abrir chamado](${LINK_CHAMADO}).`;

export const FAQ_360: FaqAjuda[] = [
  // ------------------------------------------------------------ Cadastro / aprovação
  {
    id: "cadastro",
    question: "Qual cadastro o consultor preenche?",
    keywords: ["cadastro consultor", "formulario", "preenche", "preencher cadastro", "link cadastro", "novo consultor"],
    answer:
      "O consultor preenche o **Cadastro do Consultor** no Gestão 360: informa os dados, assiste ao vídeo e envia o documento.\n\n" +
      `👉 [${G360}/cadastro-consultor](${G360}/cadastro-consultor)\n\n` +
      "Depois disso ele deve **aguardar no e-mail cadastrado** a confirmação de aprovação.",
  },
  {
    id: "aprovacao",
    question: "Onde vejo se o consultor foi aprovado?",
    keywords: ["aprovado", "aprovacao", "foi aprovado", "candidatos", "conferir aprovacao"],
    answer:
      "O ADM, gestor ou supervisor confere na aba **Candidatos** do Gestão 360 se o cadastro do consultor foi aprovado.\n\n" +
      `👉 [Abrir Candidatos](${G360}/candidatos)\n\n` +
      "1. Localize o nome do consultor na lista.\n2. Veja o status pela cor.\n3. Se aprovado, siga com a integração do consultor.\n\n" +
      "💡 Aqui no chat você também pode perguntar: *status da prévia de Nome Sobrenome*.",
  },
  {
    id: "cores",
    question: "O que significa cada cor de status do candidato?",
    keywords: ["cor", "cores", "legenda", "branco", "verde", "vermelho", "amarelo", "laranja", "roxo", "significa status"],
    answer:
      "**Legendas de status (aba Candidatos):**\n\n" +
      "- ⚪ **Branco** — candidato, documentação ainda não analisada\n" +
      "- 🟢 **Verde** — aprovado, toda documentação ok\n" +
      "- 🔴 **Vermelho** — não aprovado pela Ademicon\n" +
      "- 🟡 **Amarelo** — aguardar prévia\n" +
      "- 🟠 **Laranja** — aprovado, documento pendente\n" +
      "- 🟣 **Roxo claro** — não aprovado, regularizar em 24 horas",
  },
  // ------------------------------------------------------------ Entrada / prévia
  {
    id: "entrada",
    question: "Como ativo um consultor novo (entrada)?",
    keywords: ["entrada", "ativar", "ativacao", "ativo consultor", "nao iniciou", "quinta"],
    answer:
      "A **entrada** é uma ação semanal obrigatória, **toda quinta-feira**.\n\n" +
      "No Gestão 360, acesse a aba **Equipe → sub-aba Não Iniciou** e ative os novos consultores.\n\n" +
      "⚠️ O consultor só tem acesso ao **CRM e ao Mapa de Vendas depois de ativado**. Sem ativação, ele é considerado fora da equipe.",
  },
  {
    id: "previa-prazos",
    question: "Quando a prévia é enviada? Quais os prazos?",
    keywords: ["previa", "enviada", "segunda", "prazo previa", "bumerangue", "certificacao", "pro ademicon"],
    answer:
      "**Regras e prazos da prévia:**\n\n" +
      "- A ativação no sistema acontece **toda quinta-feira** (ou conforme a rotina da unidade).\n" +
      "- A prévia é enviada **toda segunda-feira** para a Ademicon.\n" +
      "- Depois do cadastro na plataforma **Bumerangue**, o consultor tem **até 30 dias** para concluir a certificação **Pro Ademicon**.\n\n" +
      "💡 Para ver a prévia de alguém, pergunte: *status da prévia de Nome Sobrenome*.",
  },
  {
    id: "instagram",
    question: "O consultor pode postar sobre consórcio antes da prévia?",
    keywords: ["instagram", "redes sociais", "perfil", "postar", "publicar", "proibido"],
    answer:
      "🚨 **Não.** Antes da **aprovação da prévia** é proibido que o novo consultor:\n\n" +
      "- ❌ crie conta no Instagram com o nome \"consórcio\"\n" +
      "- ❌ informe no perfil que trabalha com consórcio\n" +
      "- ❌ publique conteúdo de venda de consórcio\n\n" +
      "Se já tiver feito isso no dia do envio da prévia: a unidade é notificada, deve pedir a correção imediata e **a própria unidade sobe a prévia de novo**. Prévia com erro gera retrabalho e atrasa a validação.",
  },
  {
    id: "renovacao-previa",
    question: "Como pedir renovação de prévia?",
    keywords: ["renovacao", "renovar", "renovar previa", "prorrogar", "10 dias"],
    answer:
      "Abra um chamado no Gestão 360 com a categoria **Renovação de Prévia**.\n\n" +
      "Regras:\n- o consultor precisa estar com a **documentação PJ completa**;\n- a **UCA – Bumerangue** deve estar finalizada;\n- a renovação vale por **apenas 10 dias**.\n\n" +
      `👉 [Abrir chamado](${LINK_CHAMADO})`,
  },
  {
    id: "doc-pendente",
    question: "Qual o prazo para documentação pendente?",
    keywords: ["documento pendente", "documentacao pendente", "pendencia", "regularizar", "30 dias", "loja"],
    answer:
      "**Documentação pendente:**\n\n" +
      "- O consultor tem **até 30 dias** para regularizar.\n- Se não regularizar no prazo, **perde os acessos ao sistema**.\n- A unidade é responsável por acompanhar e cobrar.\n\n" +
      "**Atuação em loja:** nenhum consultor com documentação pendente pode atuar em loja sem prévia.",
  },
  // ------------------------------------------------------------ PJ / incentivo / comissão
  {
    id: "cnpj",
    question: "Quando o consultor precisa abrir CNPJ?",
    keywords: ["cnpj", "pj", "abrir empresa", "abertura cnpj", "60 dias", "90 dias", "100 dias", "empresa"],
    answer:
      "**Abertura de CNPJ:**\n\n" +
      "- Consultores com **mais de 60 dias** na equipe devem abrir CNPJ.\n" +
      "- Prazo para enviar a documentação completa: **até 90 dias**.\n" +
      "- Se não cumprir: a prévia é **cancelada em 100 dias** e o consultor **não pode continuar** na unidade.\n\n" +
      "💡 Para ver o PJ de alguém, pergunte: *status PJ de Nome Sobrenome*.",
  },
  {
    id: "incentivo",
    question: "Como funciona a abertura gratuita de PJ (Incentivo R$ 1 milhão)?",
    keywords: ["incentivo", "gratuita", "gratis", "bonus", "milhao", "1 milhao", "abertura gratuita", "contabilidade", "reembolso"],
    answer:
      "🏆 **Incentivo:** quem vender **R$ 1.000.000 no primeiro mês** ganha bônus para abrir o CNPJ com a contabilidade parceira.\n\n" +
      "**Como funciona a abertura gratuita:**\n\n" +
      "1. O gestor/supervisor **abre um chamado no Gestão 360** informando que o vendedor da equipe vendeu R$ 1 milhão em 30 dias.\n" +
      "2. O pagamento da abertura é **50% da licenciada e 50% do gestor/supervisor**.\n" +
      "3. Assim que o ADM autorizar, o gestor pede ao consultor que acesse o **app Mapa de Vendas (Trilha do Iniciante → Como abrir CNPJ)**, veja a documentação pedida e fale com a contabilidade parceira.\n" +
      "4. Quando a contabilidade emitir os valores, a unidade (gestor/supervisor) paga e pede o **reembolso pela aba Comprovantes** no Gestão 360.\n\n" +
      `👉 [Abrir chamado](${LINK_CHAMADO}) · [Comprovantes](${G360}/comprovantes)`,
  },
  {
    id: "comissao",
    question: "Qual a comissão do consultor em prévia?",
    keywords: ["comissao", "comissionamento", "2%", "termo previa", "porcentagem"],
    answer:
      "**Comissionamento:**\n\n- O termo de prévia **não é mais usado**.\n- O consultor recebe **no mínimo 2%** de comissão, mesmo que saia da equipe antes de abrir a empresa.\n- A comissão é sempre de **2%**.",
  },
  // ------------------------------------------------------------ Acessos
  {
    id: "app",
    question: "Como o consultor acessa o app Mapa de Vendas?",
    keywords: ["acesso app", "mapa de vendas", "android", "iphone", "ios", "play store", "app store", "login app", "senha app", "baixar app"],
    answer:
      "O cadastro no Mapa de Vendas é **liberado diariamente pela manhã**.\n\n" +
      "- 📲 **Android:** [Play Store](https://play.google.com/store/apps/details?id=br.com.app.gpu3094775.gpu05ac06cd3fbdc01af91f2f233804c71d)\n" +
      "- 🍎 **iPhone:** [App Store](https://apps.apple.com/br/app/mapa-de-vendas/id6670452489)\n" +
      "- 🌐 **Computador:** [mapadevendas.app](https://mapadevendas.app)\n\n" +
      "Entre com o e-mail que já usava no Mapa de Vendas antigo e a senha provisória; depois do login, toque em **Mudar senha**. Se aparecer \"e-mail inválido\", crie uma conta nova.\n\n" +
      "Precisa de ajuda? Use o ícone **Suporte** na tela inicial e envie nome completo, unidade e o erro.",
  },
  {
    id: "crm",
    question: "Como liberar o acesso ao CRM?",
    keywords: ["crm", "apollo", "acesso crm", "liberar crm", "cadastro crm"],
    answer:
      "O consultor faz o cadastro no **CRM Apollo** e depois **aguarda a liberação do gestor da equipe**.\n\n" +
      "👉 [Cadastro no CRM Apollo](https://crmapollo.com.br/ademicon-time-paula/)\n\n" +
      "🎥 No Mapa de Vendas, a **Trilha do Consultor** tem o vídeo de como fazer o cadastro no CRM.",
  },
  {
    id: "presenca",
    question: "Como registrar presença em treinamento?",
    keywords: ["presenca", "treinamento", "registrar presenca", "lista presenca", "nao consegue registrar"],
    answer:
      "O consultor acessa o Gestão 360, aba **Treinamentos do Dia**, e digita o **nome completo**.\n\n" +
      `👉 [Presença de Treinamentos](${G360}/presenca-treinamentos)\n\n` +
      "⚠️ Se não conseguir registrar, o gestor abre a aba **Gestão** na mesma tela de Presença e confere o nome exato que o consultor deve usar.",
  },
  // ------------------------------------------------------------ Saída / indicação
  {
    id: "saida",
    question: "Como registro a saída de um consultor?",
    keywords: ["saida", "desligamento", "desligar", "data saida", "saiu"],
    answer:
      "A **saída** também é ação semanal, **toda quinta-feira**.\n\n" +
      "No Gestão 360, aba **Equipe**: informe a **data de saída** do consultor e confira se há **documentação pendente** antes de finalizar o desligamento.",
  },
  {
    id: "indicacao",
    question: "Como funciona a campanha de indicação?",
    keywords: ["indicacao", "indicar", "indicado", "campanha indicacao", "pix", "captacao"],
    answer:
      "Envie ao consultor o link do **Formulário de Indicação**. O indicado preenche os dados e entra no processo seletivo automaticamente.\n\n" +
      `👉 [${G360}/indicacao-entrevista](${G360}/indicacao-entrevista)\n\n` +
      "Dica: mande o link direto no WhatsApp da equipe. Dúvidas de pagamento de indicação: abra chamado na categoria **Indicação e pagamentos**.",
  },
  // ------------------------------------------------------------ A.P / rotinas
  {
    id: "ap",
    question: "Como fazer a A.P (Avaliação de Performance)?",
    keywords: ["ap", "a p", "avaliacao performance", "analise performance", "lancar ap", "performance 360", "avaliacao"],
    answer:
      "**A.P — Avaliação de Performance**\n\n" +
      "1. No Gestão 360, abra **Lançar A.P** (Performance 360).\n" +
      "2. Escolha a equipe e o consultor e preencha a avaliação.\n" +
      "3. Entregue **até o 5º dia útil do mês**.\n\n" +
      `👉 [Lançar A.P](${G360}/lancar-resultados) · [Vídeo no Tutorial](${LINK_TUTORIAL})\n\n` +
      "Consultor com prévia: veja o material *Registro de presença e A.P — consultor com prévia* no Tutorial.\n\n" +
      "**Não consegue lançar a A.P de alguém?** Abra chamado na categoria **A.P (Avaliação de Performance)** informando o consultor, descrevendo o problema e **anexando o print do erro** (obrigatório).",
  },
  {
    id: "rotina-quinta",
    question: "O que preciso atualizar toda quinta-feira?",
    keywords: ["quinta feira", "toda quinta", "semanal", "rotina", "resultado semanal", "devolutiva", "vendas especiais"],
    answer:
      "**Rotina de quinta-feira no Gestão 360:**\n\n" +
      "- **Entrada e saída** de consultores (aba Equipe)\n" +
      "- **Devolutiva de equipe** e **entrevistas** (comparecimento dos candidatos)\n" +
      "- **Resultado e alinhamento semanal**\n" +
      "- **Vendas especiais** da semana\n\n" +
      `Vídeos de cada passo estão no [Tutorial](${LINK_TUTORIAL}).`,
  },
  {
    id: "entrevista-como",
    question: "Como valido entrevistas e devolutivas?",
    keywords: ["validar entrevista", "devolutiva", "entrevistas devolutivas", "comparecimento"],
    answer:
      "Depois de cada entrevista é preciso **enviar a devolutiva**. Atualize o comparecimento dos candidatos **toda quinta-feira** na aba **Entrevistas** do Gestão 360.\n\n" +
      `👉 [Entrevistas](${G360}/entrevistas) · vídeos *Validar Entrevistas* e *Entrevistas e devolutivas* no [Tutorial](${LINK_TUTORIAL}).\n\n` +
      "💡 Para ver o que já está marcado, pergunte: *tenho entrevista agendada?*",
  },
  {
    id: "comprovantes",
    question: "Como envio comprovantes e peço reembolso?",
    keywords: ["comprovante", "comprovantes", "reembolso", "despesa", "nota"],
    answer:
      `Use a aba **Comprovantes** do Gestão 360 para enviar comprovantes e pedir reembolso. [Abrir Comprovantes](${G360}/comprovantes)\n\nO vídeo *Envio de comprovantes* está no [Tutorial](${LINK_TUTORIAL}) (Gestão da Unidade).`,
  },
  {
    id: "loja-locacao",
    question: "Como faço pedido na loja ou locação de materiais?",
    keywords: ["loja", "pedido", "compras", "locacao", "locar", "materiais"],
    answer:
      `Pedidos de compra ficam na aba **Loja** e a reserva de materiais na aba **Locação** do Gestão 360. Os vídeos *Como fazer pedido de compras* e *Como locar materiais* estão no [Tutorial](${LINK_TUTORIAL}).`,
  },
  // ------------------------------------------------------------ Chamados
  {
    id: "chamado",
    question: "Como abrir um chamado?",
    keywords: ["chamado", "abrir chamado", "suporte", "ajuda", "problema", "erro", "resolver", "solicitacao"],
    answer:
      "**Toda resolução é feita por chamado**, no Gestão 360.\n\n" +
      "1. Acesse **Chamados → Novo Chamado**.\n" +
      "2. Em **Abrir chamado para**, escolha o destinatário: ADM específico, unidade ou pessoa.\n" +
      "3. Escolha o **grupo** e a **categoria**: CRM, A.P, Presença, Mapa de Vendas, Resultado Semanal, Equipe, Indicação e pagamentos, Renovação de Prévia, UCA / Bumerangue, Documento PJ, Mudança de PV, Mudança de Unidade ou Mudança de Comissão.\n" +
      "4. **Descreva o problema em detalhes** e anexe prints se tiver.\n\n" +
      "⏱️ Prazo de resposta: **até 24 horas úteis** (seg a sex, 9h às 18h). Só você e o destinatário veem o chamado.\n\n" +
      `👉 [Abrir chamado](${LINK_CHAMADO})`,
  },
  {
    id: "mudanca",
    question: "Como pedir mudança de PV, unidade ou comissão?",
    keywords: ["mudanca", "mudar", "transferir", "mudanca pv", "pv", "mudanca unidade", "mudanca comissao", "trocar unidade"],
    answer:
      "Abra um chamado no Gestão 360 com a categoria correspondente:\n\n" +
      "- **Mudança de Unidade** ou **Mudança de PV:** informe consultor, unidade atual e unidade de destino.\n" +
      "- **Mudança de Comissão:** informe consultor, e-mail Ademicon e o novo percentual (2,2% supervisor / 2,5% gestor).\n\n" +
      `👉 [Abrir chamado](${LINK_CHAMADO})`,
  },
];

/* ------------------------------------------------------------------ */
/* Intenções que consultam o banco                                      */
/* ------------------------------------------------------------------ */

export type Consulta =
  | { tipo: "consultor"; foco: "previa" | "pj" | "categoria" | "geral"; nome: string }
  | { tipo: "entrevistas"; nome: string };

const CONSULTOR_FOCOS: { foco: "previa" | "pj" | "categoria"; re: RegExp }[] = [
  { foco: "pj", re: /\b(status\s+(do\s+|da\s+)?pj|pj|cnpj|juridico)\b/ },
  { foco: "previa", re: /\b(previa|aprovad[oa]|status\s+do\s+cadastro|cadastro\s+aprovado)\b/ },
  { foco: "categoria", re: /\b(categoria|nivel|etapa|cargo)\b/ },
];

// Palavras que não fazem parte do nome da pessoa.
const NAO_NOME = new Set(
  (
    "status situacao qual quais como esta estao ta tah anda andamento ver veja consultar consulta mostrar mostra saber " +
    "previa pj cnpj juridico categoria nivel etapa cargo cadastro aprovado aprovada aprovacao documento documentacao " +
    "do da de dos das o a os as um uma e em no na para pra pro por que meu minha seu sua dele dela " +
    "consultor consultora vendedor vendedora candidato candidata pessoa nome gestor gestora supervisor supervisora " +
    "tem tenho existe ha alguma algum entrevista entrevistas agendada agendadas agendado marcada marcadas marcado " +
    "hoje amanha semana proxima proximo eu me mim ele ela time equipe unidade sobre informacao informacoes " +
    "por favor favor oi ola bom dia boa tarde noite foi ja ainda saiu passou ficou sao ser"
  ).split(" "),
);

const normalizar = (s: string) =>
  (s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9%\s]/g, " ").replace(/\s+/g, " ").trim();

/** Extrai o provável nome de pessoa de uma frase (palavras que sobram). */
export function extrairNome(texto: string): string {
  const original = (texto || "").replace(/[?!.,;:]/g, " ").split(/\s+/).filter(Boolean);
  return original.filter((w) => w.length >= 2 && !NAO_NOME.has(normalizar(w))).join(" ").trim();
}

/** Detecta pergunta que precisa de dado do sistema. */
export function detectarConsulta(texto: string): Consulta | null {
  const n = normalizar(texto);
  if (/\bentrevistas?\b/.test(n) && /\b(agendad|marcad|tem|tenho|existe|ha|proxim|hoje|amanha|semana)/.test(n) && !/\b(como|validar|devolutiva)\b/.test(n)) {
    return { tipo: "entrevistas", nome: extrairNome(texto) };
  }
  const focoHit = CONSULTOR_FOCOS.find((f) => f.re.test(n));
  if (!focoHit) return null;
  // Pergunta geral ("quando a prévia é enviada?", "como funciona o PJ?") vai para o FAQ.
  if (/\b(quando|como|prazo|prazos|o que|pode|precisa|regra|regras|funciona|onde|significa|gratuita|incentivo|renovacao|renovar|comissao|abertura|abrir|enviada|enviado|mudar|mudanca)\b/.test(n) && !/\bstatus\b/.test(n)) {
    return null;
  }
  const nome = extrairNome(texto);
  const palavras = nome.split(" ").filter((w) => w.length >= 2);
  const mencionaPessoa = /\b(vendedor|vendedora|consultor|consultora|candidato|candidata|status)\b/.test(n);
  // Basta um nome (ex.: "Categoria do vendedor igor"); sem nome, só pergunta se citou "vendedor/consultor/status".
  if (palavras.length >= 1 || mencionaPessoa) {
    return { tipo: "consultor", foco: focoHit.foco, nome };
  }
  return null;
}

/* ------------------------------------------------------------------ */
/* Busca no FAQ                                                         */
/* ------------------------------------------------------------------ */

// "A.P", "a.p." → "ap" (senão a pontuação some e sobra só "a p").
const prepararTexto = (t: string) => (t || "").replace(/\b(a)\.\s?(p)\b\.?/gi, "ap");

export function buscarFaq(textoOriginal: string): { melhor: FaqAjuda | null; relacionadas: FaqAjuda[] } {
  const texto = prepararTexto(textoOriginal);
  const exact = FAQ_360.find((f) => f.question.toLowerCase() === texto.trim().toLowerCase());
  if (exact) return { melhor: exact, relacionadas: [] };

  const tokens = new Set(tokenize(texto));
  if (!tokens.size) return { melhor: null, relacionadas: [] };
  const frase = " " + tokenize(texto).join(" ") + " ";
  const pontuadas = FAQ_360.map((f) => {
    let score = 0;
    for (const k of f.keywords) {
      const kt = tokenize(k);
      if (!kt.length) continue;
      if (kt.length > 1) {
        if (frase.includes(" " + kt.join(" ") + " ")) score += 3;
      } else if (tokens.has(kt[0])) score += 2;
    }
    for (const t of tokenize(f.question)) if (tokens.has(t)) score += 1;
    return { f, score };
  })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score);

  const melhor = pontuadas[0] && pontuadas[0].score >= 3 ? pontuadas[0].f : null;
  const relacionadas = pontuadas.filter((x) => x.f !== melhor && x.score >= 2).slice(0, 3).map((x) => x.f);
  return { melhor, relacionadas };
}

export function responderFaq(texto: string): string {
  const { melhor, relacionadas } = buscarFaq(texto);
  if (melhor) return melhor.answer + chamadoRodape;
  if (relacionadas.length) {
    return "Não achei uma resposta exata. Talvez seja uma destas:\n\n" + relacionadas.map((r) => `- ${r.question}`).join("\n") + chamadoRodape;
  }
  return (
    "Ainda não tenho essa resposta na base do Tutorial. 🙏\n\n" +
    `Abra um chamado no Gestão 360 que o time responde em até 24 horas úteis: [Abrir chamado](${LINK_CHAMADO}).\n\n` +
    "Também posso consultar: *status da prévia de Nome*, *status PJ de Nome*, *categoria de Nome* ou *tenho entrevista agendada?*"
  );
}

/* ------------------------------------------------------------------ */
/* Formatação das consultas                                             */
/* ------------------------------------------------------------------ */

const dataBR = (s?: string | null) => {
  if (!s) return null;
  const d = new Date(s.length === 10 ? `${s}T12:00:00-03:00` : s);
  if (isNaN(d.getTime())) return s;
  return d.toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" });
};
const dataHoraBR = (s?: string | null) => {
  if (!s) return "";
  if (s.length === 10) return dataBR(s) || s;
  const d = new Date(s);
  if (isNaN(d.getTime())) return s;
  return d.toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
};

type Pessoa = {
  nome: string;
  unidade?: string | null;
  gestor?: string | null;
  equipe?: string | null;
  categoria?: string | null;
  etapa?: string | null;
  ativo?: boolean;
  previa?: { label: string; documentacao?: string | null; prazo_regularizacao?: string | null; data_solicitacao_previa?: string | null; data_aprovacao?: string | null };
  prazo_pj?: { inicio?: string | null; final?: string | null; dias_restantes?: number | null };
  pj?: { label: string; juridico?: string | null };
};

export function formatarConsultor(foco: "previa" | "pj" | "categoria" | "geral", nome: string, resp: { resultados?: Pessoa[]; total?: number }): string {
  const lista = resp.resultados || [];
  if (!lista.length) {
    return `Não encontrei **${nome}** no Gestão 360 dentro do que você pode ver. Confira o nome completo (como está no cadastro) e tente de novo.`;
  }
  const blocos = lista.map((p) => {
    const linhas: string[] = [`**${p.nome}**${p.unidade ? ` — ${p.unidade}` : ""}`];
    if (foco === "previa" || foco === "geral") {
      if (p.previa) {
        linhas.push(`- Prévia: **${p.previa.label}**`);
        if (p.previa.documentacao) linhas.push(`- Documentação: ${p.previa.documentacao}`);
        if (p.previa.prazo_regularizacao) linhas.push(`- Prazo para regularizar: ${dataBR(p.previa.prazo_regularizacao)}`);
        if (p.previa.data_aprovacao) linhas.push(`- Aprovado em: ${dataBR(p.previa.data_aprovacao)}`);
      } else linhas.push("- Prévia: sem cadastro de candidato no sistema");
    }
    if (foco === "pj" || foco === "geral") {
      if (p.pj) linhas.push(`- PJ: **${p.pj.label}**${p.pj.juridico ? ` (jurídico: ${p.pj.juridico})` : ""}`);
      else linhas.push("- PJ: nenhum cadastro PJ enviado");
      if (p.prazo_pj?.final) {
        const dias = typeof p.prazo_pj.dias_restantes === "number" ? ` (${p.prazo_pj.dias_restantes} dias restantes)` : "";
        linhas.push(`- Prazo final do PJ: ${dataBR(p.prazo_pj.final)}${dias}`);
      }
    }
    if (foco === "categoria" || foco === "geral") {
      linhas.push(`- Categoria: **${p.categoria || "não informada"}**`);
      if (p.etapa) linhas.push(`- Etapa: ${p.etapa}`);
      if (p.equipe) linhas.push(`- Equipe: ${p.equipe}`);
      if (p.ativo === false) linhas.push("- ⚠️ Inativo / desligado");
    }
    if (foco !== "geral" && p.gestor && foco !== "categoria") linhas.push(`- Gestor: ${p.gestor}`);
    return linhas.join("\n");
  });
  const extra = (resp.total || 0) > lista.length ? `\n\n_Mostrando ${lista.length} de ${resp.total}. Digite o nome completo para filtrar._` : "";
  return blocos.join("\n\n") + extra;
}

type Entrevista = { quando: string; candidato: string; unidade?: string | null; origem: string };

export function formatarEntrevistas(resp: { gestor?: string | null; unidade?: string | null; entrevistas?: Entrevista[]; total?: number }): string {
  const quem = [resp.gestor, resp.unidade].filter(Boolean).join(" — ");
  const lista = resp.entrevistas || [];
  if (!lista.length) {
    return `Nenhuma entrevista agendada${quem ? ` para **${quem}**` : ""} a partir de hoje. 📅\n\nAs entrevistas ficam na aba [Entrevistas](${G360}/entrevistas) do Gestão 360.`;
  }
  const linhas = lista.map((e) => `- **${dataHoraBR(e.quando)}** — ${e.candidato}${e.unidade ? ` (${e.unidade})` : ""} · _${e.origem}_`);
  const extra = (resp.total || 0) > lista.length ? `\n\n_E mais ${(resp.total || 0) - lista.length}._` : "";
  return `📅 **Entrevistas agendadas${quem ? ` — ${quem}` : ""}:**\n\n${linhas.join("\n")}${extra}`;
}

export const SUGESTOES_INICIAIS = [
  "Status da prévia de…",
  "Status PJ de…",
  "Categoria do vendedor…",
  "Como fazer a A.P?",
  "Tenho entrevista agendada?",
  "Abertura gratuita de PJ",
  "Como abrir um chamado?",
];
