import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

type Row = {
  email: string;
  display_name: string;
  phone?: string;
  unit?: string;
  activity?: string;
  matricula_cpf?: string;
  roles?: string[];
};

const activityToRole = (a?: string): "iniciante" | "autorizado" | "gestor" | "secretaria" => {
  const v = (a || "").toUpperCase().trim();
  if (v.includes("INICIANTE")) return "iniciante";
  if (v.includes("AUTORIZADO")) return "autorizado";
  if (v.includes("GESTOR")) return "gestor";
  if (v.includes("ADMINISTRATIVO")) return "secretaria";
  return "iniciante";
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!;

    // Validate caller is admin
    const authHeader = req.headers.get("Authorization") || "";
    const userClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: userData } = await userClient.auth.getUser();
    if (!userData?.user) {
      return new Response(JSON.stringify({ error: "Não autenticado" }), { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }
    const admin = createClient(supabaseUrl, serviceKey);
    const { data: roleRow } = await admin.from("user_roles").select("role").eq("user_id", userData.user.id).eq("role", "admin").maybeSingle();
    if (!roleRow) {
      return new Response(JSON.stringify({ error: "Apenas administradores" }), { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    const body = await req.json();
    const rows: Row[] = body.rows || [];
    const defaultPassword: string = body.password || "12345678";

    const results: Array<{ email: string; status: string; message?: string }> = [];

    // Pre-load existing users once (avoid calling listUsers per row, which times out on large imports)
    const existing = new Map<string, string>(); // email -> userId
    try {
      let page = 1;
      while (true) {
        const { data: list } = await admin.auth.admin.listUsers({ page, perPage: 1000 });
        const users = list?.users || [];
        for (const u of users) {
          if (u.email) existing.set(u.email.toLowerCase(), u.id);
        }
        if (users.length < 1000) break;
        page++;
        if (page > 20) break;
      }
    } catch (_) { /* ignore */ }

    for (const r of rows) {
      const email = (r.email || "").trim().toLowerCase();
      if (!email || !email.includes("@")) {
        results.push({ email: r.email, status: "skip", message: "e-mail inválido" });
        continue;
      }
      const role = activityToRole(r.activity);
      const extraRoles = Array.isArray(r.roles)
        ? r.roles.filter((x) => typeof x === "string" && x.length > 0)
        : [];

      let userId: string | undefined;
      let wasCreated = false;
      const existingId = existing.get(email);
      if (existingId) {
        userId = existingId;
        await admin.auth.admin.updateUserById(userId, { password: defaultPassword, email_confirm: true });
      } else {
        const { data: created, error: createErr } = await admin.auth.admin.createUser({
          email,
          password: defaultPassword,
          email_confirm: true,
          user_metadata: {
            display_name: r.display_name,
            phone: r.phone,
            unit: r.unit,
            cpf: r.matricula_cpf,
          },
        });
        userId = created?.user?.id;
        if (!userId) {
          results.push({ email, status: "error", message: createErr?.message || "falha ao criar" });
          continue;
        }
        wasCreated = true;
        existing.set(email, userId);
      }

      // Upsert profile
      await admin.from("profiles").upsert({
        user_id: userId,
        display_name: r.display_name,
        phone: r.phone,
        unit: r.unit,
        cpf: r.matricula_cpf,
        email: email,
        approved: true,
        must_change_password: true,
        last_active_at: new Date().toISOString(),
      }, { onConflict: "user_id" });

      // Insert roles (derived from activity + any extra roles selected by admin)
      const rolesToAssign = Array.from(new Set<string>([role, ...extraRoles]));
      for (const rr of rolesToAssign) {
        await admin.from("user_roles").upsert(
          { user_id: userId, role: rr },
          { onConflict: "user_id,role" },
        );
      }

      results.push({ email, status: wasCreated ? "created" : "updated" });
    }

    return new Response(JSON.stringify({ results }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    return new Response(JSON.stringify({ error: String(e?.message || e) }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});