import { describe, it, expect, vi } from "vitest";

vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));

import { buscarFaq, detectarConsulta, responderFaq, formatarConsultor, formatarEntrevistas } from "@/lib/ajuda360";

describe("Ajuda 360 — base do tutorial e chamados", () => {
  it("responde perguntas do tutorial", () => {
    expect(buscarFaq("como fazer a A.P?").melhor?.id).toBe("ap");
    expect(buscarFaq("como abrir um chamado").melhor?.id).toBe("chamado");
    expect(buscarFaq("abertura gratuita de PJ").melhor?.id).toBe("incentivo");
    expect(buscarFaq("o que significa a cor roxo").melhor?.id).toBe("cores");
    expect(buscarFaq("quando o consultor precisa abrir cnpj").melhor?.id).toBe("cnpj");
    expect(buscarFaq("como pedir renovação de prévia").melhor?.id).toBe("renovacao-previa");
    expect(responderFaq("abertura gratuita de PJ")).toContain("50% da licenciada");
  });

  it("sem resposta, manda abrir chamado", () => {
    expect(responderFaq("previsão do tempo amanhã")).toContain("/chamados");
  });

  it("detecta consultas de consultor com nome", () => {
    expect(detectarConsulta("status da prévia de João da Silva")).toEqual({ tipo: "consultor", foco: "previa", nome: "João da Silva".replace(" da ", " ") });
    expect(detectarConsulta("status PJ de Maria Souza")).toMatchObject({ tipo: "consultor", foco: "pj", nome: "Maria Souza" });
    expect(detectarConsulta("qual a categoria do vendedor Carlos Lima")).toMatchObject({ tipo: "consultor", foco: "categoria", nome: "Carlos Lima" });
    expect(detectarConsulta("o Pedro Alves foi aprovado?")).toMatchObject({ foco: "previa", nome: "Pedro Alves" });
    expect(detectarConsulta("status da prévia")).toMatchObject({ tipo: "consultor", nome: "" });
    expect(detectarConsulta("Categoria do vendedor igor")).toMatchObject({ tipo: "consultor", foco: "categoria", nome: "igor" });
    expect(detectarConsulta("categoria do igor")).toMatchObject({ foco: "categoria", nome: "igor" });
    expect(detectarConsulta("status pj do carlos")).toMatchObject({ foco: "pj", nome: "carlos" });
  });

  it("perguntas gerais continuam no FAQ", () => {
    expect(detectarConsulta("quando a prévia é enviada?")).toBeNull();
    expect(detectarConsulta("como funciona a abertura gratuita de PJ")).toBeNull();
    expect(detectarConsulta("qual a comissão do consultor em prévia?")).toBeNull();
  });

  it("detecta entrevistas agendadas", () => {
    expect(detectarConsulta("tenho entrevista agendada?")).toEqual({ tipo: "entrevistas", nome: "" });
    expect(detectarConsulta("tem entrevista agendada para o gestor Ana Paula")).toEqual({ tipo: "entrevistas", nome: "Ana Paula" });
    expect(detectarConsulta("como validar entrevistas")).toBeNull();
  });

  it("formata resultados", () => {
    const txt = formatarConsultor("geral", "Ana", {
      resultados: [{ nome: "Ana Lima", unidade: "Unidade Colombo", categoria: "Júnior", previa: { label: "Aprovado" }, pj: { label: "Em análise" } }],
      total: 1,
    });
    expect(txt).toContain("Aprovado");
    expect(txt).toContain("Júnior");
    expect(txt).toContain("Em análise");
    expect(formatarConsultor("pj", "Zé", { resultados: [] })).toContain("Não encontrei");
    expect(formatarEntrevistas({ gestor: "Ana", entrevistas: [] })).toContain("Nenhuma entrevista");
  });
});
