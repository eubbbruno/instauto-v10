import { NextRequest, NextResponse } from "next/server";
import { Resend } from "resend";
import { supabaseAdmin } from "@/lib/supabase-admin";
import { getAdminUser } from "@/lib/api-auth";

/**
 * Lembrete por e-mail para oficinas com perfil incompleto (sem foto, cidade ou serviços).
 * - Roda 1x/dia via Vercel Cron (Authorization: Bearer CRON_SECRET) ou manualmente pelo admin.
 * - Máx. 3 lembretes por oficina, com intervalo mínimo de 3 dias; só após 6h do cadastro.
 * - ?dry=1 lista quem receberia, sem enviar.
 */
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const MAX_REMINDERS = 3;
const SITE = "https://www.instauto.com.br";

function esc(s: string) {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));
}

function buildEmail(name: string, missing: string[], n: number) {
  const nome = esc(name.trim() || "sua oficina");
  const items = missing.map((m) => `<li style="margin:6px 0">${m}</li>`).join("");
  const subject =
    n === 0
      ? `${name.trim() || "Sua oficina"}: falta pouco para receber clientes no Instauto`
      : `Lembrete: complete o perfil da ${name.trim() || "sua oficina"} no Instauto`;
  const html = `<!DOCTYPE html><html lang="pt-BR"><body style="margin:0;background:#f3f4f6;font-family:Arial,Helvetica,sans-serif;color:#1f2937">
<div style="max-width:560px;margin:24px auto;background:#fff;border-radius:16px;overflow:hidden">
  <div style="background:#0f1d3d;padding:28px 24px;text-align:center">
    <div style="font-size:28px;font-weight:800;color:#fff">Inst<span style="color:#facc15">auto</span></div>
  </div>
  <div style="padding:28px 24px;line-height:1.6">
    <h2 style="margin:0 0 12px;font-size:21px">Olá, ${nome}!</h2>
    <p style="margin:0 0 12px">Seu cadastro no Instauto está feito, mas o perfil da oficina ainda está incompleto. Falta:</p>
    <ul style="margin:0 0 16px;padding-left:20px;font-weight:bold">${items}</ul>
    <p style="margin:0 0 20px">Os motoristas escolhem a oficina pela foto, pela cidade e pelos serviços. Com o perfil completo, sua oficina aparece direito na busca da sua cidade. <b>Leva 2 minutos e dá para fazer pelo celular.</b></p>
    <div style="text-align:center;margin:24px 0">
      <a href="${SITE}/oficina" style="background:#facc15;color:#0f1d3d;text-decoration:none;font-weight:800;padding:14px 28px;border-radius:12px;display:inline-block">Completar meu perfil</a>
    </div>
    <p style="margin:0;color:#6b7280;font-size:14px">Lembrando: para a oficina, o Instauto é <b>grátis para sempre</b>, sem mensalidade e sem cartão.</p>
  </div>
  <div style="padding:16px 24px;background:#f9fafb;color:#9ca3af;font-size:12px;text-align:center">
    Você recebeu este e-mail porque cadastrou sua oficina no Instauto. Não quer mais lembretes? É só responder este e-mail.
  </div>
</div></body></html>`;
  return { subject, html };
}

async function authorized(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (secret && req.headers.get("authorization") === `Bearer ${secret}`) return true;
  const admin = await getAdminUser();
  return admin.ok;
}

export async function GET(req: NextRequest) {
  if (!(await authorized(req))) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const dry = req.nextUrl.searchParams.get("dry") === "1";

  const sixHoursAgo = new Date(Date.now() - 6 * 3600e3).toISOString();
  const threeDaysAgo = new Date(Date.now() - 3 * 24 * 3600e3).toISOString();

  const { data: rows, error } = await supabaseAdmin
    .from("workshops")
    .select("id, name, city, state, cover_url, specialties, profile_reminder_count, profile_reminder_sent_at, profiles!inner(email, role)")
    .lt("created_at", sixHoursAgo)
    .lt("profile_reminder_count", MAX_REMINDERS)
    .or(`profile_reminder_sent_at.is.null,profile_reminder_sent_at.lt.${threeDaysAgo}`)
    .limit(200);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  const targets = (rows || [])
    .map((w: any) => {
      const missing: string[] = [];
      if (!w.cover_url) missing.push("📸 Foto da fachada");
      if (!w.city || !w.state) missing.push("📍 Cidade e estado");
      if (!Array.isArray(w.specialties) || w.specialties.length === 0) missing.push("🔧 Serviços que a oficina faz");
      return { w, missing, email: w.profiles?.email as string | undefined, role: w.profiles?.role };
    })
    .filter((t) => t.missing.length > 0 && t.email && t.role !== "admin");

  if (dry) {
    return NextResponse.json({ dry: true, count: targets.length, targets: targets.map((t) => ({ name: t.w.name, missing: t.missing.length, sent: t.w.profile_reminder_count })) });
  }

  if (!process.env.RESEND_API_KEY) return NextResponse.json({ error: "RESEND_API_KEY ausente" }, { status: 500 });
  const resend = new Resend(process.env.RESEND_API_KEY);

  let sent = 0;
  const failed: string[] = [];
  // Lote por execução (limite de tempo da função); o restante vai na próxima
  for (const t of targets.slice(0, 40)) {
    const { subject, html } = buildEmail(t.w.name || "", t.missing, t.w.profile_reminder_count || 0);
    try {
      const r = await resend.emails.send({
        from: process.env.CONTACT_FROM_EMAIL || "Instauto <contato@instauto.com.br>",
        to: t.email!,
        subject,
        html,
      });
      if ((r as any).error) throw new Error((r as any).error.message);
      await supabaseAdmin
        .from("workshops")
        .update({ profile_reminder_count: (t.w.profile_reminder_count || 0) + 1, profile_reminder_sent_at: new Date().toISOString() })
        .eq("id", t.w.id);
      sent++;
      await new Promise((r) => setTimeout(r, 600)); // respeita o rate limit do Resend
    } catch (e: any) {
      failed.push(`${t.w.name}: ${e?.message || e}`);
      // Erro de chave/conta do Resend: não adianta tentar os demais
      if (/api key|unauthorized|forbidden|domain/i.test(String(e?.message || e))) break;
    }
  }
  return NextResponse.json({ sent, failed, remaining: Math.max(0, targets.length - 40) });
}
