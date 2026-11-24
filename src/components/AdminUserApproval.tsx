import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import {
  Loader2,
  Search,
  Download,
  CheckCircle,
  XCircle,
  Users as UsersIcon,
  FileText,
  Eye,
  BookOpen,
  Activity,
  Trash2,
  KeyRound,
  MailCheck,
} from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";
import { toast } from "sonner";
import { ROLES } from "@/lib/roles";
import { CAREER_LEVELS, CAREER_LEVEL_LABELS } from "@/lib/careerLevels";
import { Label } from "@/components/ui/label";
import { Pencil } from "lucide-react";
import { validateEmail } from "@/lib/emailValidation";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

interface UserProfile {
  id: string;
  user_id: string;
  display_name: string | null;
  approved: boolean;
  created_at: string;
  phone: string | null;
  unit: string | null;
  unit_start_date: string | null;
  last_active_at: string | null;
  cpf: string | null;
  email: string | null;
  must_change_password: boolean | null;
  category: string | null;
}

const ROLE_LABELS_PT: Record<string, string> = {
  iniciante: "Consultor Iniciante",
  autorizado: "Consultor Autorizado",
  supervisor: "Supervisor",
  gestor: "Gestor de Unidade",
  secretaria: "Administrativo",
  admin: "Administrador",
};

type Filter = "requests" | "imported" | "approved" | "first_access" | "all";
type InactiveFilter = "any" | "7" | "15" | "21" | "30";
type SortOrder = "newest" | "oldest";

// Cadastros criados pelo admin (importação CSV / cadastro manual) nascem com
// senha provisória (must_change_password = true). Cadastros feitos pelo próprio
// usuário não têm essa marcação.
const isImported = (u: { must_change_password: boolean | null }) =>
  u.must_change_password === true;

const formatDate = (d?: string | null) =>
  d ? new Date(d).toLocaleDateString("pt-BR") : "—";
const formatDateTime = (d?: string | null) =>
  d ? new Date(d).toLocaleString("pt-BR") : "—";

const daysSince = (d?: string | null) => {
  if (!d) return null;
  const diff = Date.now() - new Date(d).getTime();
  return Math.floor(diff / (1000 * 60 * 60 * 24));
};

const csvEscape = (v: unknown) => {
  const s = v == null ? "" : String(v);
  return /[",\n;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

const downloadFile = (content: string, filename: string, mime: string) => {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
};

const AdminUserApproval = () => {
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [rolesByUser, setRolesByUser] = useState<Record<string, string[]>>({});
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<Filter>("requests");
  const [sortOrder, setSortOrder] = useState<SortOrder>("newest");
  const [inactiveFilter, setInactiveFilter] = useState<InactiveFilter>("any");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [selected, setSelected] = useState<UserProfile | null>(null);
  const [details, setDetails] = useState<{
    trainings: { title: string; created_at: string }[];
    progress: number;
    certificates: { title: string; issued_at: string }[];
    planejamentos: number;
    lastActive: string | null;
  } | null>(null);
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [bulkResetting, setBulkResetting] = useState(false);
  const [bulkApproving, setBulkApproving] = useState(false);
  const [bulkDeleting, setBulkDeleting] = useState(false);
  const [editingRoles, setEditingRoles] = useState<string[]>([]);
  const [editingCategory, setEditingCategory] = useState<string>("");
  const [savingCategory, setSavingCategory] = useState(false);
  const [savingRoles, setSavingRoles] = useState(false);
  const [editUser, setEditUser] = useState<UserProfile | null>(null);
  const [editForm, setEditForm] = useState({
    display_name: "",
    email: "",
    phone: "",
    unit: "",
    cpf: "",
  });
  const [savingEdit, setSavingEdit] = useState(false);

  const openEdit = (u: UserProfile) => {
    setEditUser(u);
    setEditForm({
      display_name: u.display_name || "",
      email: u.email || "",
      phone: u.phone || "",
      unit: u.unit || "",
      cpf: u.cpf || "",
    });
  };

  const saveEdit = async () => {
    if (!editUser) return;
    if (!editForm.display_name.trim()) return toast.error("Informe o nome");
    const v = validateEmail(editForm.email);
    const finalEmail = v.valid ? v.email! : v.suggestion;
    if (!finalEmail) return toast.error(v.error || "E-mail inválido");
    if (v.suggestion && !v.valid) toast.message(`E-mail corrigido para ${finalEmail}`);
    setSavingEdit(true);
    try {
      const { data, error } = await supabase.functions.invoke("admin-update-user", {
        body: {
          target_user_id: editUser.user_id,
          email: finalEmail,
          display_name: editForm.display_name.trim(),
          phone: editForm.phone.trim(),
          cpf: editForm.cpf.trim(),
        },
      });
      // Tenta extrair mensagem real do erro (Edge Function 4xx/5xx)
      let errMsg: string | null = null;
      if (error) {
        // error.context pode ter o response body como texto
        try {
          const ctx = (error as any)?.context;
          if (ctx) {
            const txt = typeof ctx === "string" ? ctx : await ctx?.text?.();
            const parsed = txt ? JSON.parse(txt) : null;
            errMsg = parsed?.error || txt || error.message;
          }
        } catch { /* ignora */ }
        errMsg = errMsg || (data as any)?.error || error.message;
      } else if ((data as any)?.error) {
        errMsg = (data as any).error;
      }
      if (errMsg) {
        toast.error(errMsg);
        return;
      }
      toast.success("Dados atualizados");
      setEditUser(null);
      fetchUsers();
    } finally {
      setSavingEdit(false);
    }
  };

  const fetchUsers = async () => {
    setLoading(true);
    const [profilesRes, rolesRes] = await Promise.all([
      supabase.from("admin_users_view" as any).select("*").order("created_at", { ascending: false }),
      supabase.from("user_roles").select("user_id, role"),
    ]);
    if (profilesRes.error) toast.error("Erro ao carregar usuários");
    else setUsers((profilesRes.data || []) as UserProfile[]);
    const map: Record<string, string[]> = {};
    (rolesRes.data || []).forEach((r: any) => {
      (map[r.user_id] ||= []).push(r.role);
    });
    setRolesByUser(map);
    setLoading(false);
  };

  useEffect(() => {
    fetchUsers();
  }, []);

  const ROLE_TO_ACTIVITY: Record<string, string> = {
    iniciante: "consultor iniciante",
    autorizado: "consultor autorizado",
    gestor: "gestor de unidade",
    secretaria: "administrativo",
    supervisor: "supervisor",
    admin: "administrador",
  };

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    const minDays = inactiveFilter === "any" ? 0 : parseInt(inactiveFilter, 10);
    const list = users.filter((u) => {
      // Quando há texto na busca, ignora o filtro de categoria e busca em todos
      if (!term) {
        if (filter === "requests" && (u.approved || isImported(u))) return false;
        if (filter === "imported" && !isImported(u)) return false;
        if (filter === "approved" && !u.approved) return false;
        if (filter === "first_access" && (u.must_change_password !== false)) return false;
      }
      if (minDays > 0) {
        const d = daysSince(u.last_active_at);
        if (d == null || d < minDays) return false;
      }
      if (!term) return true;
      const roles = rolesByUser[u.user_id] || [];
      const activities = roles.map((r) => ROLE_TO_ACTIVITY[r] || r);
      return (
        (u.display_name || "").toLowerCase().includes(term) ||
        (u.email || "").toLowerCase().includes(term) ||
        (u.unit || "").toLowerCase().includes(term) ||
        (u.phone || "").toLowerCase().includes(term) ||
        (u.cpf || "").toLowerCase().includes(term) ||
        roles.some((r) => r.toLowerCase().includes(term)) ||
        activities.some((a) => a.includes(term))
      );
    });
    return list.sort((a, b) => {
      const da = new Date(a.created_at).getTime();
      const db = new Date(b.created_at).getTime();
      return sortOrder === "newest" ? db - da : da - db;
    });
  }, [users, filter, search, rolesByUser, inactiveFilter, sortOrder]);

  // Reset to first page when filters/search change
  useEffect(() => {
    setPage(1);
  }, [filter, search, inactiveFilter, pageSize, sortOrder]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const currentPage = Math.min(page, totalPages);
  const paginated = useMemo(
    () => filtered.slice((currentPage - 1) * pageSize, currentPage * pageSize),
    [filtered, currentPage, pageSize],
  );

  const counts = useMemo(
    () => ({
      requests: users.filter((u) => !u.approved && !isImported(u)).length,
      imported: users.filter((u) => isImported(u)).length,
      approved: users.filter((u) => u.approved).length,
      first_access: users.filter((u) => u.must_change_password === false).length,
      total: users.length,
    }),
    [users],
  );

  const handleApprove = async (userId: string, approve: boolean) => {
    const { data, error } = await supabase.functions.invoke("admin-set-user-access", {
      body: { target_user_id: userId, approved: approve },
    });
    if (error || (data as any)?.error) toast.error((data as any)?.error || error?.message || "Erro ao atualizar");
    else {
      if ((data as any)?.warning) toast.warning((data as any).warning);
      else toast.success(approve ? "Usuário aprovado e e-mail liberado!" : "Acesso revogado");
      // Notifica o consultor dentro do app
      await supabase.from("user_notifications").insert({
        user_id: userId,
        title: approve ? "Cadastro aprovado!" : "Acesso revogado",
        message: approve
          ? "Seu cadastro foi aprovado pelo administrador. Você já pode acessar normalmente a plataforma."
          : "Seu acesso foi revogado pelo administrador. Em caso de dúvidas, entre em contato com o suporte.",
        kind: approve ? "approval" : "rejection",
      });
      fetchUsers();
    }
  };

  const handleConfirmEmail = async (u: UserProfile) => {
    const { data, error } = await supabase.functions.invoke("admin-set-user-access", {
      body: { target_user_id: u.user_id, approved: true },
    });
    if (error || (data as any)?.error) {
      toast.error((data as any)?.error || error?.message || "Erro ao liberar e-mail");
      return;
    }
    if ((data as any)?.warning) toast.warning((data as any).warning);
    else toast.success(`E-mail liberado para ${u.display_name || u.email || "usuário"}`);
    fetchUsers();
  };

  const handleDelete = async (u: UserProfile) => {
    const ok = window.confirm(
      `Excluir definitivamente o usuário "${u.display_name || u.email || u.user_id}"?\n\nEsta ação remove o cadastro, papéis e o acesso. Use para corrigir erro de cadastro (e-mail incorreto).`,
    );
    if (!ok) return;
    const { data, error } = await supabase.functions.invoke("admin-delete-user", {
      body: { target_user_id: u.user_id },
    });
    if (error || (data as any)?.error) {
      toast.error((data as any)?.error || error?.message || "Erro ao excluir");
      return;
    }
    toast.success("Usuário excluído");
    fetchUsers();
  };

  const handleResetPassword = async (u: UserProfile) => {
    const ok = window.confirm(
      `Resetar a senha de "${u.display_name || u.email}" para Mudar@123?`,
    );
    if (!ok) return;
    const { data, error } = await supabase.functions.invoke("admin-reset-password", {
      body: { target_user_id: u.user_id, password: "Mudar@123" },
    });
    if (error || (data as any)?.error) {
      toast.error((data as any)?.error || error?.message || "Erro ao resetar senha");
      return;
    }
    toast.success("Senha redefinida para Mudar@123");
  };

  const toggleSelected = (userId: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      next.has(userId) ? next.delete(userId) : next.add(userId);
      return next;
    });
  };

  const allOnPageSelected =
    paginated.length > 0 && paginated.every((u) => selectedIds.has(u.user_id));

  const togglePageSelection = () => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (allOnPageSelected) {
        paginated.forEach((u) => next.delete(u.user_id));
      } else {
        paginated.forEach((u) => next.add(u.user_id));
      }
      return next;
    });
  };

  const selectAllFiltered = () => {
    setSelectedIds(new Set(filtered.map((u) => u.user_id)));
  };

  const clearSelection = () => setSelectedIds(new Set());

  const handleBulkApprove = async () => {
    const ids = Array.from(selectedIds);
    if (ids.length === 0) return;
    const ok = window.confirm(`Aprovar ${ids.length} usuário(s) selecionado(s)?`);
    if (!ok) return;
    setBulkApproving(true);
    let okCount = 0, failCount = 0;
    for (const uid of ids) {
      try {
        const { data, error } = await supabase.functions.invoke("admin-set-user-access", {
          body: { target_user_id: uid, approved: true },
        });
        if (error || (data as any)?.error) { failCount++; continue; }
        await supabase.from("user_notifications").insert({
          user_id: uid,
          title: "Cadastro aprovado!",
          message: "Seu cadastro foi aprovado pelo administrador. Você já pode acessar normalmente a plataforma.",
          kind: "approval",
        });
        okCount++;
      } catch { failCount++; }
    }
    setBulkApproving(false);
    clearSelection();
    fetchUsers();
    if (failCount === 0) toast.success(`${okCount} usuário(s) aprovado(s)`);
    else toast.warning(`${okCount} OK, ${failCount} falha(s)`);
  };

  const handleBulkDelete = async () => {
    const ids = Array.from(selectedIds);
    if (ids.length === 0) return;
    const ok = window.confirm(
      `Excluir definitivamente ${ids.length} usuário(s) selecionado(s)?\n\nEsta ação é irreversível.`
    );
    if (!ok) return;
    setBulkDeleting(true);
    let okCount = 0, failCount = 0;
    for (const uid of ids) {
      try {
        const { data, error } = await supabase.functions.invoke("admin-delete-user", {
          body: { target_user_id: uid },
        });
        if (error || (data as any)?.error) failCount++;
        else okCount++;
      } catch { failCount++; }
    }
    setBulkDeleting(false);
    clearSelection();
    fetchUsers();
    if (failCount === 0) toast.success(`${okCount} usuário(s) excluído(s)`);
    else toast.warning(`${okCount} OK, ${failCount} falha(s)`);
  };

  const handleBulkReset = async () => {
    const ids = Array.from(selectedIds);
    if (ids.length === 0) return;
    const ok = window.confirm(
      `Resetar a senha de ${ids.length} usuário(s) selecionado(s) para Mudar@123?`,
    );
    if (!ok) return;
    setBulkResetting(true);
    let okCount = 0;
    let failCount = 0;
    for (const uid of ids) {
      try {
        const { data, error } = await supabase.functions.invoke("admin-reset-password", {
          body: { target_user_id: uid, password: "Mudar@123" },
        });
        if (error || (data as any)?.error) failCount++;
        else okCount++;
      } catch {
        failCount++;
      }
    }
    setBulkResetting(false);
    clearSelection();
    if (failCount === 0) toast.success(`${okCount} senha(s) redefinida(s) para Mudar@123`);
    else toast.warning(`${okCount} OK, ${failCount} falha(s)`);
  };

  const exportCSV = () => {
    const headers = [
      "Nome",
      "CPF",
      "Telefone",
      "Unidade",
      "Início na unidade",
      "Status",
      "Cadastro",
      "Última atividade",
      "Dias inativo",
    ];
    const rows = filtered.map((u) => [
      u.display_name || "",
      u.cpf || "",
      u.phone || "",
      u.unit || "",
      u.unit_start_date ? formatDate(u.unit_start_date) : "",
      u.approved ? "Aprovado" : "Pendente",
      formatDate(u.created_at),
      formatDateTime(u.last_active_at),
      daysSince(u.last_active_at) ?? "",
    ]);
    const csv = [headers, ...rows]
      .map((r) => r.map(csvEscape).join(";"))
      .join("\n");
    downloadFile(
      "\uFEFF" + csv,
      `usuarios-${filter}-${new Date().toISOString().slice(0, 10)}.csv`,
      "text/csv;charset=utf-8;",
    );
    toast.success("CSV exportado");
  };

  const exportReport = () => {
    const lines: string[] = [];
    lines.push("RELATÓRIO DE USUÁRIOS - PLATAFORMA DE GESTÃO DE VENDAS DE CONSÓRCIO");
    lines.push(`Gerado em: ${new Date().toLocaleString("pt-BR")}`);
    lines.push(
      `Filtro: ${
        filter === "requests"
          ? "Solicitações de acesso"
          : filter === "imported"
          ? "Pendentes (lista importada)"
          : filter === "approved"
          ? "Aprovados"
          : filter === "first_access"
          ? "1º acesso feito"
          : "Todos"
      }`,
    );
    lines.push("");
    lines.push(
      `Total: ${counts.total}  |  Aprovados: ${counts.approved}  |  Solicitações: ${counts.requests}  |  Lista importada: ${counts.imported}`,
    );
    lines.push("");
    lines.push("=".repeat(60));
    filtered.forEach((u, i) => {
      const inactive = daysSince(u.last_active_at);
      lines.push(`${i + 1}. ${u.display_name || "Sem nome"}`);
      lines.push(`   Status: ${u.approved ? "Aprovado" : "Pendente"}`);
      if (u.cpf) lines.push(`   CPF: ${u.cpf}`);
      if (u.phone) lines.push(`   Telefone: ${u.phone}`);
      if (u.unit) lines.push(`   Unidade: ${u.unit}`);
      if (u.unit_start_date)
        lines.push(`   Início na unidade: ${formatDate(u.unit_start_date)}`);
      lines.push(`   Cadastro: ${formatDate(u.created_at)}`);
      lines.push(
        `   Última atividade: ${formatDateTime(u.last_active_at)}${
          inactive != null ? ` (${inactive} dias)` : ""
        }`,
      );
      lines.push("");
    });
    downloadFile(
      lines.join("\n"),
      `relatorio-usuarios-${new Date().toISOString().slice(0, 10)}.txt`,
      "text/plain;charset=utf-8;",
    );
    toast.success("Relatório gerado");
  };

  const openDetails = async (u: UserProfile) => {
    setSelected(u);
    setDetails(null);
    setDetailsLoading(true);
    setEditingRoles(rolesByUser[u.user_id] || []);
    setEditingCategory(u.category || "");
    try {
      const [trainingsRes, progressRes, certsRes, planRes] = await Promise.all([
        supabase
          .from("trainings")
          .select("title, created_at")
          .eq("user_id", u.user_id)
          .order("created_at", { ascending: false }),
        supabase
          .from("trilha_progress")
          .select("id")
          .eq("user_id", u.user_id),
        supabase
          .from("trilha_certificates")
          .select("title, issued_at")
          .eq("user_id", u.user_id)
          .order("issued_at", { ascending: false }),
        supabase
          .from("planejamento_entries")
          .select("id")
          .eq("user_id", u.user_id),
      ]);
      setDetails({
        trainings: (trainingsRes.data || []) as any,
        progress: progressRes.data?.length || 0,
        certificates: (certsRes.data || []) as any,
        planejamentos: planRes.data?.length || 0,
        lastActive: u.last_active_at,
      });
    } catch (e) {
      toast.error("Erro ao carregar detalhes");
    } finally {
      setDetailsLoading(false);
    }
  };

  const toggleEditingRole = (role: string) => {
    setEditingRoles((prev) =>
      prev.includes(role) ? prev.filter((r) => r !== role) : [...prev, role],
    );
  };

  const saveRoles = async () => {
    if (!selected) return;
    setSavingRoles(true);
    const current = rolesByUser[selected.user_id] || [];
    const toAdd = editingRoles.filter((r) => !current.includes(r));
    const toRemove = current.filter((r) => !editingRoles.includes(r));
    try {
      if (toRemove.length > 0) {
        const { error } = await supabase
          .from("user_roles")
          .delete()
          .eq("user_id", selected.user_id)
          .in("role", toRemove as any);
        if (error) throw error;
      }
      if (toAdd.length > 0) {
        const { error } = await supabase
          .from("user_roles")
          .insert(toAdd.map((r) => ({ user_id: selected.user_id, role: r as any })));
        if (error) throw error;
      }
      setRolesByUser((prev) => ({ ...prev, [selected.user_id]: [...editingRoles] }));
      toast.success("Papéis atualizados");
    } catch (e: any) {
      toast.error(e?.message || "Erro ao salvar papéis");
    } finally {
      setSavingRoles(false);
    }
  };

  const saveCategory = async () => {
    if (!selected || !editingCategory) return;
    setSavingCategory(true);
    try {
      const { error } = await supabase
        .from("profiles")
        .update({ category: editingCategory as any })
        .eq("user_id", selected.user_id);
      if (error) throw error;
      setUsers((prev) =>
        prev.map((u) =>
          u.user_id === selected.user_id ? { ...u, category: editingCategory } : u
        )
      );
      setSelected((prev) => (prev ? { ...prev, category: editingCategory } : prev));
      toast.success("Nível de carreira atualizado");
    } catch (e: any) {
      toast.error(e?.message || "Erro ao salvar nível de carreira");
    } finally {
      setSavingCategory(false);
    }
  };

  if (loading) {
    return (
      <div className="flex justify-center py-12">
        <Loader2 className="w-6 h-6 text-primary animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {/* Filtros */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-2">
        {(
          [
            { id: "requests", label: "Solicitações de acesso", count: counts.requests },
            { id: "imported", label: "Pendentes (lista importada)", count: counts.imported },
            { id: "approved", label: "Aprovados", count: counts.approved },
            { id: "first_access", label: "1º acesso feito", count: counts.first_access },
            { id: "all", label: "Todos", count: counts.total },
          ] as { id: Filter; label: string; count: number }[]
        ).map((f) => (
          <button
            key={f.id}
            onClick={() => setFilter(f.id)}
            className={`p-2 rounded-lg border text-xs font-medium transition-colors ${
              filter === f.id
                ? "bg-primary text-primary-foreground border-primary"
                : "bg-card border-border text-muted-foreground hover:text-foreground"
            }`}
          >
            {f.label}
            <span className="ml-1 opacity-80">({f.count})</span>
          </button>
        ))}
      </div>

      {/* Ordenação por data de cadastro */}
      <div className="flex gap-2 flex-wrap items-center">
        <span className="text-sm text-muted-foreground">Data de cadastro:</span>
        {([
          { id: "newest", label: "Mais recentes" },
          { id: "oldest", label: "Mais antigos" },
        ] as { id: SortOrder; label: string }[]).map((opt) => (
          <button
            key={opt.id}
            onClick={() => setSortOrder(opt.id)}
            className={`px-3 py-1.5 rounded-lg border text-sm font-medium transition-colors ${
              sortOrder === opt.id
                ? "bg-primary text-primary-foreground border-primary"
                : "bg-card border-border text-muted-foreground hover:text-foreground"
            }`}
          >
            {opt.label}
          </button>
        ))}
      </div>

      {/* Busca + Exportar */}
      <div className="flex gap-2">
        <div className="relative flex-1">
          <Search className="absolute left-2 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar por nome, e-mail, CPF/matrícula, unidade, papel ou atividade..."
            className="pl-8 h-10 text-base"
          />
        </div>
        <button
          onClick={() => setSearch(search === "@consultor.local" ? "" : "@consultor.local")}
          title="Filtrar usuários sem e-mail real (e-mail @consultor.local)"
          className={`px-3 py-1.5 rounded-lg border text-sm font-medium transition-colors shrink-0 ${
            search === "@consultor.local"
              ? "bg-orange-500 text-white border-orange-500"
              : "bg-card border-orange-500/50 text-orange-500 hover:bg-orange-500/10"
          }`}
        >
          ⚠️ Sem e-mail
        </button>
        <Button onClick={exportCSV} size="sm" variant="outline" className="gap-1">
          <Download className="w-4 h-4" /> CSV
        </Button>
        <Button onClick={exportReport} size="sm" variant="outline" className="gap-1">
          <FileText className="w-4 h-4" /> Relatório
        </Button>
      </div>

      {/* Filtro de inatividade */}
      <div className="flex gap-2 flex-wrap items-center">
        <span className="text-sm text-muted-foreground">Inativos há:</span>
        {([
          { id: "any", label: "Todos" },
          { id: "7", label: "7+ dias" },
          { id: "15", label: "15+ dias" },
          { id: "21", label: "21+ dias" },
          { id: "30", label: "30+ dias" },
        ] as { id: InactiveFilter; label: string }[]).map((opt) => (
          <button
            key={opt.id}
            onClick={() => setInactiveFilter(opt.id)}
            className={`px-3 py-1.5 rounded-lg border text-sm font-medium transition-colors ${
              inactiveFilter === opt.id
                ? "bg-primary text-primary-foreground border-primary"
                : "bg-card border-border text-muted-foreground hover:text-foreground"
            }`}
          >
            {opt.label}
          </button>
        ))}
      </div>

      {/* Lista */}
      <div className="space-y-2">
        {/* Barra de seleção em massa */}
        {paginated.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 bg-muted/30 border border-border rounded-lg px-3 py-2">
            <Checkbox
              checked={allOnPageSelected}
              onCheckedChange={togglePageSelection}
              aria-label="Selecionar página"
            />
            <span className="text-sm text-muted-foreground">
              {selectedIds.size > 0
                ? `${selectedIds.size} selecionado(s)`
                : "Selecionar página"}
            </span>
            {selectedIds.size < filtered.length && (
              <Button size="sm" variant="ghost" onClick={selectAllFiltered}>
                Selecionar todos ({filtered.length})
              </Button>
            )}
            {selectedIds.size > 0 && (
              <>
                <Button size="sm" variant="ghost" onClick={clearSelection}>
                  Limpar
                </Button>
                <div className="flex flex-wrap gap-2 ml-auto">
                  <Button
                    size="sm"
                    onClick={handleBulkApprove}
                    disabled={bulkApproving}
                    className="gap-1 bg-green-600 hover:bg-green-700 text-white"
                  >
                    {bulkApproving ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle className="w-4 h-4" />}
                    Aprovar ({selectedIds.size})
                  </Button>
                  <Button
                    size="sm"
                    onClick={handleBulkReset}
                    disabled={bulkResetting}
                    variant="outline"
                    className="gap-1"
                  >
                    {bulkResetting ? <Loader2 className="w-4 h-4 animate-spin" /> : <KeyRound className="w-4 h-4" />}
                    Resetar senha
                  </Button>
                  <Button
                    size="sm"
                    onClick={handleBulkDelete}
                    disabled={bulkDeleting}
                    variant="destructive"
                    className="gap-1"
                  >
                    {bulkDeleting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
                    Excluir ({selectedIds.size})
                  </Button>
                </div>
              </>
            )}
          </div>
        )}

        {paginated.map((u) => {
          const inactive = daysSince(u.last_active_at);
          return (
            <div
              key={u.id}
              className="bg-card border border-border rounded-xl p-4"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="pt-1">
                  <Checkbox
                    checked={selectedIds.has(u.user_id)}
                    onCheckedChange={() => toggleSelected(u.user_id)}
                    aria-label={`Selecionar ${u.display_name || u.email}`}
                  />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <p className="text-base font-semibold text-foreground truncate">
                      {u.display_name || "Sem nome"}
                    </p>
                    <span
                      className={`text-xs px-2 py-0.5 rounded-full font-medium ${
                        u.approved
                          ? "bg-green-500/10 text-green-500"
                          : "bg-yellow-500/10 text-yellow-500"
                      }`}
                    >
                      {u.approved ? "Aprovado" : "Pendente"}
                    </span>
                    {(rolesByUser[u.user_id] || []).map((r) => (
                      <span
                        key={r}
                        className="text-xs px-2 py-0.5 rounded-full font-medium bg-primary/10 text-primary"
                      >
                        {ROLE_LABELS_PT[r] || r}
                      </span>
                    ))}
                  </div>
                  {u.cpf && (
                    <p className="text-sm text-muted-foreground">
                      🆔 {u.cpf}
                    </p>
                  )}
                  {u.email && (
                    <p className={`text-sm break-all flex items-center gap-1 ${u.email.endsWith("@consultor.local") ? "text-orange-500 font-medium" : "text-muted-foreground"}`}>
                      ✉️ {u.email}
                      {u.email.endsWith("@consultor.local") && (
                        <span className="text-[10px] bg-orange-500/20 text-orange-500 border border-orange-500/30 rounded px-1 py-0.5 ml-1 shrink-0">e-mail não definido</span>
                      )}
                    </p>
                  )}
                  {u.phone && (
                    <p className="text-sm text-muted-foreground">
                      📱 {u.phone}
                    </p>
                  )}
                  {u.unit && (
                    <p className="text-sm text-muted-foreground">
                      📍 {u.unit}
                    </p>
                  )}
                  <p className="text-sm text-muted-foreground">
                    Cadastro: {formatDate(u.created_at)}
                  </p>
                  <p className="text-sm text-muted-foreground">
                    Última atividade: {formatDateTime(u.last_active_at)}
                    {inactive != null && (
                      <span
                        className={
                          inactive >= 30
                            ? " text-destructive font-semibold"
                            : inactive >= 15
                            ? " text-yellow-500 font-medium"
                            : inactive >= 7
                            ? " text-orange-500 font-medium"
                            : ""
                        }
                      >
                        {" "}
                        ({inactive}d)
                      </span>
                    )}
                  </p>
                </div>
                <div className="flex flex-col items-end gap-1 shrink-0">
                  <button
                    onClick={() => openDetails(u)}
                    className="p-1.5 text-primary hover:bg-primary/10 rounded"
                    title="Ver cursos e uso"
                  >
                    <Eye className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => openEdit(u)}
                    className="p-1.5 text-primary hover:bg-primary/10 rounded"
                    title="Editar e-mail e dados"
                  >
                    <Pencil className="w-4 h-4" />
                  </button>
                  {!u.approved ? (
                    <button
                      onClick={() => handleApprove(u.user_id, true)}
                      className="p-1.5 text-green-500 hover:bg-green-500/10 rounded"
                      title="Aprovar"
                    >
                      <CheckCircle className="w-4 h-4" />
                    </button>
                  ) : (
                    <button
                      onClick={() => handleApprove(u.user_id, false)}
                      className="p-1.5 text-destructive hover:bg-destructive/10 rounded"
                      title="Revogar"
                    >
                      <XCircle className="w-4 h-4" />
                    </button>
                  )}
                  <button
                    onClick={() => handleDelete(u)}
                    className="p-1.5 text-destructive hover:bg-destructive/10 rounded"
                    title="Excluir usuário (erro de cadastro)"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => handleResetPassword(u)}
                    className="p-1.5 text-primary hover:bg-primary/10 rounded"
                    title="Resetar senha para Mudar@123"
                  >
                    <KeyRound className="w-4 h-4" />
                  </button>
                  {u.approved && (
                    <button
                      onClick={() => handleConfirmEmail(u)}
                      className="p-1.5 text-green-500 hover:bg-green-500/10 rounded"
                      title="Liberar e-mail confirmado"
                    >
                      <MailCheck className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            </div>
          );
        })}
        {filtered.length === 0 && (
          <div className="text-center py-12 text-muted-foreground">
            <UsersIcon className="w-12 h-12 mx-auto mb-3 opacity-40" />
            <p className="text-sm">Nenhum usuário encontrado</p>
          </div>
        )}
      </div>

      {/* Paginação */}
      {filtered.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <span>
              {(currentPage - 1) * pageSize + 1}–
              {Math.min(currentPage * pageSize, filtered.length)} de {filtered.length}
            </span>
            <select
              value={pageSize}
              onChange={(e) => setPageSize(parseInt(e.target.value, 10))}
              className="bg-card border border-border rounded px-2 py-1 text-sm"
            >
              {[10, 20, 50, 100].map((n) => (
                <option key={n} value={n}>
                  {n}/pág
                </option>
              ))}
            </select>
          </div>
          <div className="flex items-center gap-1">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setPage(1)}
              disabled={currentPage === 1}
            >
              «
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={currentPage === 1}
            >
              ‹ Anterior
            </Button>
            <span className="text-sm px-2">
              {currentPage} / {totalPages}
            </span>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              disabled={currentPage === totalPages}
            >
              Próxima ›
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setPage(totalPages)}
              disabled={currentPage === totalPages}
            >
              »
            </Button>
          </div>
        </div>
      )}

      {/* Modal de detalhes */}
      <Dialog open={!!selected} onOpenChange={(o) => !o && setSelected(null)}>
        <DialogContent className="max-w-md max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{selected?.display_name || "Usuário"}</DialogTitle>
            <DialogDescription>
              Perfil do consultor
            </DialogDescription>
          </DialogHeader>

          {detailsLoading || !details ? (
            <div className="flex justify-center py-8">
              <Loader2 className="w-6 h-6 text-primary animate-spin" />
            </div>
          ) : (
            <div className="space-y-4">
              {/* Dados do consultor */}
              {selected && (
                <div className="bg-muted/30 rounded-lg p-3 space-y-1.5 text-xs">
                  <div className="flex justify-between gap-2">
                    <span className="text-muted-foreground">Nome</span>
                    <span className="font-medium text-right">{selected.display_name || "—"}</span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-muted-foreground">E-mail</span>
                    <span className="font-medium text-right break-all">{selected.email || "—"}</span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-muted-foreground">Unidade</span>
                    <span className="font-medium text-right">{selected.unit || "—"}</span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-muted-foreground">Papéis (acesso)</span>
                    <span className="font-medium text-right">
                      {(rolesByUser[selected.user_id] || []).map((r) => ROLE_LABELS_PT[r] || r).join(", ") || "—"}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-muted-foreground">Nível de carreira</span>
                    <span className="font-medium text-right">
                      {selected.category ? CAREER_LEVEL_LABELS[selected.category] || selected.category : "—"}
                    </span>
                  </div>
                  {selected.cpf && (
                    <div className="flex justify-between gap-2">
                      <span className="text-muted-foreground">CPF / Matrícula</span>
                      <span className="font-medium text-right">{selected.cpf}</span>
                    </div>
                  )}
                  {selected.phone && (
                    <div className="flex justify-between gap-2">
                      <span className="text-muted-foreground">Telefone</span>
                      <span className="font-medium text-right">{selected.phone}</span>
                    </div>
                  )}
                  <div className="flex justify-between gap-2">
                    <span className="text-muted-foreground">Data de cadastro</span>
                    <span className="font-medium text-right">{formatDate(selected.created_at)}</span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-muted-foreground">Último uso do app</span>
                    <span className="font-medium text-right">{formatDateTime(selected.last_active_at)}</span>
                  </div>
                </div>
              )}

              {/* Editar papéis */}
              {selected && (
                <div className="bg-muted/30 rounded-lg p-3">
                  <h4 className="text-sm font-semibold mb-2">Editar papéis</h4>
                  <div className="grid grid-cols-2 gap-2">
                    {ROLES.filter((r) => r.value !== "secretaria").map((r) => (
                      <label
                        key={r.value}
                        className="flex items-center gap-2 text-xs cursor-pointer"
                      >
                        <Checkbox
                          checked={editingRoles.includes(r.value)}
                          onCheckedChange={() => toggleEditingRole(r.value)}
                        />
                        <span>{ROLE_LABELS_PT[r.value] || r.label}</span>
                      </label>
                    ))}
                  </div>
                  <Button
                    size="sm"
                    className="mt-3 w-full"
                    onClick={saveRoles}
                    disabled={savingRoles}
                  >
                    {savingRoles ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      "Salvar papéis"
                    )}
                  </Button>
                </div>
              )}

              {/* Nível do Plano de Carreira */}
              {selected && (
                <div className="bg-muted/30 rounded-lg p-3">
                  <h4 className="text-sm font-semibold mb-2">Nível de carreira (Plano de Carreira)</h4>
                  <Select value={editingCategory} onValueChange={setEditingCategory}>
                    <SelectTrigger className="text-xs">
                      <SelectValue placeholder="Selecione o nível" />
                    </SelectTrigger>
                    <SelectContent>
                      {CAREER_LEVELS.map((l) => (
                        <SelectItem key={l.value} value={l.value}>
                          {l.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Button
                    size="sm"
                    className="mt-3 w-full"
                    onClick={saveCategory}
                    disabled={savingCategory || !editingCategory}
                  >
                    {savingCategory ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      "Salvar nível de carreira"
                    )}
                  </Button>
                </div>
              )}

              {/* Uso do app */}
              <div className="bg-muted/30 rounded-lg p-3">
                <div className="flex items-center gap-2 mb-2">
                  <Activity className="w-4 h-4 text-primary" />
                  <h4 className="text-sm font-semibold">Uso do app</h4>
                </div>
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div>
                    <p className="text-muted-foreground">Última atividade</p>
                    <p className="font-medium">
                      {formatDateTime(details.lastActive)}
                    </p>
                  </div>
                  <div>
                    <p className="text-muted-foreground">Dias inativo</p>
                    <p className="font-medium">
                      {daysSince(details.lastActive) ?? "—"}
                    </p>
                  </div>
                  <div>
                    <p className="text-muted-foreground">Planejamentos</p>
                    <p className="font-medium">{details.planejamentos}</p>
                  </div>
                  <div>
                    <p className="text-muted-foreground">Conteúdos concluídos</p>
                    <p className="font-medium">{details.progress}</p>
                  </div>
                </div>
              </div>

              {/* Certificados */}
              <div>
                <div className="flex items-center gap-2 mb-2">
                  <BookOpen className="w-4 h-4 text-primary" />
                  <h4 className="text-sm font-semibold">
                    Certificados ({details.certificates.length})
                  </h4>
                </div>
                {details.certificates.length === 0 ? (
                  <p className="text-xs text-muted-foreground">
                    Nenhum certificado emitido
                  </p>
                ) : (
                  <ul className="space-y-1">
                    {details.certificates.map((c, i) => (
                      <li
                        key={i}
                        className="text-xs flex justify-between gap-2 border-b border-border/50 py-1"
                      >
                        <span className="truncate">{c.title}</span>
                        <span className="text-muted-foreground shrink-0">
                          {formatDate(c.issued_at)}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              {/* Treinamentos criados */}
              <div>
                <div className="flex items-center gap-2 mb-2">
                  <BookOpen className="w-4 h-4 text-primary" />
                  <h4 className="text-sm font-semibold">
                    Treinamentos criados ({details.trainings.length})
                  </h4>
                </div>
                {details.trainings.length === 0 ? (
                  <p className="text-xs text-muted-foreground">Nenhum</p>
                ) : (
                  <ul className="space-y-1">
                    {details.trainings.map((t, i) => (
                      <li
                        key={i}
                        className="text-xs flex justify-between gap-2 border-b border-border/50 py-1"
                      >
                        <span className="truncate">{t.title}</span>
                        <span className="text-muted-foreground shrink-0">
                          {formatDate(t.created_at)}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Modal de edição de dados */}
      <Dialog open={!!editUser} onOpenChange={(o) => !o && !savingEdit && setEditUser(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Editar dados do usuário</DialogTitle>
            <DialogDescription>
              Corrija e-mail e demais informações. A alteração de e-mail é aplicada
              imediatamente no acesso (login).
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div>
              <Label>Nome completo *</Label>
              <Input
                value={editForm.display_name}
                onChange={(e) => setEditForm({ ...editForm, display_name: e.target.value })}
              />
            </div>
            <div>
              <Label>E-mail *</Label>
              <Input
                type="email"
                value={editForm.email}
                onChange={(e) => setEditForm({ ...editForm, email: e.target.value })}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>WhatsApp</Label>
                <Input
                  value={editForm.phone}
                  onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })}
                />
              </div>
              <div>
                <Label>Matrícula / CPF</Label>
                <Input
                  value={editForm.cpf}
                  onChange={(e) => setEditForm({ ...editForm, cpf: e.target.value })}
                />
              </div>
            </div>
            {editUser?.unit && (
              <div>
                <Label>Unidade</Label>
                <Input value={editUser.unit} disabled className="opacity-60" />
              </div>
            )}
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" onClick={() => setEditUser(null)} disabled={savingEdit}>
                Cancelar
              </Button>
              <Button onClick={saveEdit} disabled={savingEdit} className="gap-2">
                {savingEdit && <Loader2 className="w-4 h-4 animate-spin" />}
                Salvar
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default AdminUserApproval;