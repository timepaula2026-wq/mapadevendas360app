import { useEffect, useRef, useState } from "react";
import ReactMarkdown from "react-markdown";
import { Bot, Loader2, Send, RotateCcw, LifeBuoy } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import {
  Consulta,
  LINK_CHAMADO,
  SUGESTOES_INICIAIS,
  detectarConsulta,
  extrairNome,
  formatarConsultor,
  formatarEntrevistas,
  responderFaq,
} from "@/lib/ajuda360";

// Chatbot "Ajuda 360" — fica na aba Gestão (/equipe) do app Mapa de Vendas.
// Respostas do Tutorial/abertura de chamado do Gestão 360 (sem IA paga) e
// consultas reais de prévia, PJ, categoria e entrevistas pela função ajuda-360.

type Msg = { role: "user" | "assistant"; content: string };

const BOAS_VINDAS =
  "Olá! Sou a **Ajuda 360**. Tire aqui suas dúvidas sobre o Gestão 360.\n\n" +
  "Posso responder sobre prévia, PJ, A.P, entrada e saída, indicação e chamados, e consultar no sistema:\n" +
  "- *status da prévia de Nome Sobrenome*\n- *status PJ de Nome Sobrenome*\n- *categoria do vendedor Nome Sobrenome*\n- *tenho entrevista agendada?*";

const FUNCTION_URL = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/ajuda-360`;

async function consultar(body: Record<string, string>) {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (!token) throw new Error("Faça login novamente para consultar.");
  const resp = await fetch(FUNCTION_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      apikey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(body),
  });
  const json = await resp.json().catch(() => ({}));
  if (!resp.ok) throw new Error(json?.error || "Não consegui consultar agora.");
  return json;
}

const MarkdownLink = ({ href, children }: { href?: string; children?: React.ReactNode }) => (
  <a href={href} target="_blank" rel="noopener noreferrer" className="text-primary underline underline-offset-2">
    {children}
  </a>
);

const Ajuda360Chat = () => {
  const [messages, setMessages] = useState<Msg[]>([{ role: "assistant", content: BOAS_VINDAS }]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  // Quando o usuário pergunta "status da prévia" sem nome, guardamos a intenção
  // e a próxima mensagem é tratada como o nome.
  const [pendente, setPendente] = useState<Consulta | null>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [messages, loading]);

  const executar = async (c: Consulta): Promise<string> => {
    if (c.tipo === "entrevistas") {
      const r = await consultar({ acao: "entrevistas", nome: c.nome });
      return formatarEntrevistas(r);
    }
    const r = await consultar({ acao: "consultor", nome: c.nome });
    return formatarConsultor(c.foco, c.nome, r);
  };

  const responder = async (texto: string): Promise<string> => {
    if (pendente) {
      const nome = extrairNome(texto) || texto.trim();
      const c = { ...pendente, nome } as Consulta;
      setPendente(null);
      return executar(c);
    }
    const consulta = detectarConsulta(texto);
    if (consulta) {
      if (consulta.tipo === "consultor" && !consulta.nome) {
        setPendente(consulta);
        return "Qual o **nome completo** do consultor?";
      }
      return executar(consulta);
    }
    return responderFaq(texto);
  };

  const enviar = async (texto: string) => {
    const t = texto.trim();
    if (!t || loading) return;
    setInput("");
    setMessages((m) => [...m, { role: "user", content: t }]);
    setLoading(true);
    try {
      const resposta = await responder(t);
      setMessages((m) => [...m, { role: "assistant", content: resposta }]);
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Erro inesperado.";
      setMessages((m) => [
        ...m,
        { role: "assistant", content: `⚠️ ${msg}\n\nSe continuar, abra um chamado: [Abrir chamado](${LINK_CHAMADO}).` },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const usarSugestao = (s: string) => {
    if (s.endsWith("…")) {
      setInput(s.replace(/…$/, " "));
      inputRef.current?.focus();
    } else {
      enviar(s);
    }
  };

  const recomecar = () => {
    setMessages([{ role: "assistant", content: BOAS_VINDAS }]);
    setPendente(null);
    setInput("");
  };

  return (
    <div className="bg-card border border-border rounded-xl overflow-hidden" data-testid="ajuda-360-chat">
      <div className="flex items-center justify-between gap-2 px-4 py-3 border-b border-border bg-gradient-to-r from-slate-600/30 to-transparent">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-slate-600 to-slate-800 flex items-center justify-center">
            <Bot className="w-4 h-4 text-white" />
          </div>
          <div>
            <p className="text-sm font-semibold text-foreground leading-tight">Ajuda 360</p>
            <p className="text-[11px] text-muted-foreground leading-tight">Dúvidas do Gestão 360</p>
          </div>
        </div>
        <div className="flex items-center gap-1">
          <a
            href={LINK_CHAMADO}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-[11px] text-muted-foreground hover:text-foreground px-2 py-1 rounded-md"
            title="Abrir chamado no Gestão 360"
          >
            <LifeBuoy className="w-3.5 h-3.5" /> Chamado
          </a>
          <button
            onClick={recomecar}
            className="inline-flex items-center gap-1 text-[11px] text-muted-foreground hover:text-foreground px-2 py-1 rounded-md"
            title="Recomeçar conversa"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      <div className="max-h-[420px] overflow-y-auto px-3 py-3 space-y-2">
        {messages.map((m, i) => (
          <div key={i} className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}>
            <div
              className={`max-w-[88%] rounded-2xl px-3 py-2 text-sm ${
                m.role === "user" ? "bg-primary text-primary-foreground rounded-br-sm" : "bg-muted text-foreground rounded-bl-sm"
              }`}
            >
              {m.role === "assistant" ? (
                <div className="prose prose-sm prose-invert max-w-none [&>p]:my-1 [&>ul]:my-1 [&>ol]:my-1 [&_li]:my-0.5">
                  <ReactMarkdown components={{ a: MarkdownLink as never }}>{m.content}</ReactMarkdown>
                </div>
              ) : (
                m.content
              )}
            </div>
          </div>
        ))}
        {loading && (
          <div className="flex justify-start">
            <div className="bg-muted rounded-2xl px-3 py-2 text-sm text-muted-foreground inline-flex items-center gap-2">
              <Loader2 className="w-3.5 h-3.5 animate-spin" /> Consultando…
            </div>
          </div>
        )}
        <div ref={endRef} />
      </div>

      <div className="px-3 pb-2 flex flex-wrap gap-1.5">
        {SUGESTOES_INICIAIS.map((s) => (
          <button
            key={s}
            onClick={() => usarSugestao(s)}
            disabled={loading}
            className="px-2.5 py-1 rounded-full text-[11px] border border-border text-muted-foreground hover:text-foreground hover:bg-accent transition-colors disabled:opacity-50"
          >
            {s}
          </button>
        ))}
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          enviar(input);
        }}
        className="flex items-center gap-2 border-t border-border px-3 py-2"
      >
        <input
          ref={inputRef}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder={pendente ? "Nome completo do consultor…" : "Digite sua dúvida…"}
          className="flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground py-1.5"
          aria-label="Pergunta para a Ajuda 360"
          maxLength={300}
        />
        <button
          type="submit"
          disabled={loading || !input.trim()}
          className="w-9 h-9 rounded-full bg-primary text-primary-foreground flex items-center justify-center disabled:opacity-40"
          aria-label="Enviar"
        >
          <Send className="w-4 h-4" />
        </button>
      </form>
    </div>
  );
};

export default Ajuda360Chat;
