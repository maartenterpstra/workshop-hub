import { emailReplyTo } from "../_shared/emailReplyTo.ts";
import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { z } from "npm:zod@3";
import { remainingBudget, sentLast24h } from "../_shared/emailBudget.ts";

// Emails reviewers whose panels are confirmed: "reviews are open" or a reminder (pending reviews only).
const FROM_ADDRESS = "AIinRT2027 <abstracts@aiinrt.org>";
const GATEWAY_URL = "https://connector-gateway.lovable.dev/resend";
const DEMO_ABSTRACT_ID = "00000000-0000-4000-a000-000000000001";
const SUBJECTS = {
  open: "AIinRT2027: your abstracts are ready to review (deadline 15 December, 12:00)",
  reminder: "AIinRT2027 reminder: reviews close 15 December, 12:00",
} as const;
const json = (b: unknown, status = 200) =>
  new Response(JSON.stringify(b), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const html = (kind: "open" | "reminder", name: string, assigned: number, pending: number) => `<!doctype html><html><body style="margin:0;padding:0;background:#ffffff;font-family:Arial,Helvetica,sans-serif;">
<div style="max-width:600px;margin:0 auto;padding:24px;">
  <div style="border-bottom:3px solid #005EB8;padding-bottom:12px;"><span style="font-size:20px;font-weight:bold;color:#005EB8;">AIinRT2027</span></div>
  <div style="font-size:14px;color:#374151;line-height:1.6;margin-top:24px;">
    <p>Dear ${esc(name || "reviewer")},</p>
    ${kind === "open"
      ? `<p>Abstract submission has closed and your review panel is confirmed. You have <strong>${assigned} abstract${assigned === 1 ? "" : "s"}</strong> to review.</p>`
      : `<p>A friendly reminder: you still have <strong>${pending} of ${assigned} review${assigned === 1 ? "" : "s"}</strong> to complete.</p>`}
    <p>Reviews can be submitted and updated until <strong>15 December 2026, 12:00</strong> (Amsterdam time).</p>
    <p style="margin:20px 0;"><a href="https://aiinrt.org/review" style="background:#005EB8;color:#ffffff;padding:12px 20px;border-radius:6px;text-decoration:none;font-weight:bold;">Open my reviews</a></p>
    <p style="font-size:12px;color:#6b7280;">Can't sign in? Use "Forgot your password?" at <a href="https://aiinrt.org/login">aiinrt.org/login</a> with this email address.</p>
    <p>Please score each criterion (1–5) and answer the three short questions for the authors. Review is double-blind.</p>
    <p>Kind regards,<br/>The AIinRT2027 Scientific Organizing Committee</p>
  </div>
  <p style="font-size:12px;color:#6b7280;margin-top:24px;">Questions? Reply to m.maspero@umcutrecht.nl.</p>
</div></body></html>`;

const Body = z.object({
  kind: z.enum(["open", "reminder"]),
  dryRun: z.boolean().optional(),
  email: z.string().trim().toLowerCase().email().max(254).optional(),
});

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  try {
    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY");
    if (!LOVABLE_API_KEY || !RESEND_API_KEY) throw new Error("Email service is not configured.");
    const auth = req.headers.get("Authorization");
    if (!auth?.startsWith("Bearer ")) return json({ error: "Unauthorized." }, 401);
    const url = Deno.env.get("SUPABASE_URL")!;
    const caller = createClient(url, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: auth } } });
    const { data: claims, error: cErr } = await caller.auth.getClaims(auth.replace("Bearer ", ""));
    if (cErr || !claims?.claims) return json({ error: "Unauthorized." }, 401);
    const uid = claims.claims.sub as string;
    const admin = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const { data: roles } = await admin.from("user_roles").select("role").eq("user_id", uid).eq("role", "admin");
    if (!roles?.length) return json({ error: "Forbidden." }, 403);

    let raw: unknown = {};
    try { raw = await req.json(); } catch { /* empty */ }
    const parsed = Body.safeParse(raw);
    if (!parsed.success) return json({ error: "Invalid request.", details: parsed.error.flatten().fieldErrors }, 400);
    const { kind, dryRun = false, email: single } = parsed.data;
    const SUBJECT = SUBJECTS[kind];

    const { data: asg, error: aErr } = await admin.from("review_assignments")
      .select("reviewer_id, status, abstracts!inner(id, status, reviewers_confirmed_at)")
      .neq("abstract_id", DEMO_ABSTRACT_ID).neq("status", "declined_coi")
      .not("abstracts.reviewers_confirmed_at", "is", null).neq("abstracts.status", "withdrawn");
    if (aErr) throw new Error(`Assignments could not be loaded: ${aErr.message}`);
    const per = new Map<string, { assigned: number; pending: number }>();
    for (const a of asg ?? []) {
      const p = per.get(a.reviewer_id) ?? { assigned: 0, pending: 0 };
      p.assigned++; if (a.status === "pending") p.pending++;
      per.set(a.reviewer_id, p);
    }
    const { data: list } = await admin.auth.admin.listUsers({ page: 1, perPage: 1000 });
    const emails = new Map((list?.users ?? []).filter((u) => u.email).map((u) => [u.id, u.email!.toLowerCase()]));
    const { data: profiles } = await admin.from("profiles").select("id, full_name");
    const names = new Map((profiles ?? []).map((p: any) => [p.id, p.full_name ?? ""]));
    const since = new Date(Date.now() - 24 * 3600 * 1000).toISOString();
    const { data: recent } = await admin.from("email_log").select("recipient_email").eq("subject", SUBJECT).eq("status", "sent").gte("sent_at", since);
    const recentSet = new Set((recent ?? []).map((r: any) => String(r.recipient_email).toLowerCase()));

    let targets = [...per.entries()]
      .map(([id, c]) => ({ id, email: emails.get(id), ...c }))
      .filter((t): t is { id: string; email: string; assigned: number; pending: number } => !!t.email)
      .filter((t) => kind === "open" || t.pending > 0);
    if (single) {
      targets = targets.filter((t) => t.email === single);
      if (!targets.length) return json({ error: "That reviewer has no confirmed abstracts" + (kind === "reminder" ? " still to review." : ".") }, 404);
    } else targets = targets.filter((t) => !recentSet.has(t.email));

    let budget = remainingBudget(await sentLast24h(admin), "bulk");
    if (dryRun) return json({ count: targets.length, subject: SUBJECT, remaining: budget, withPanels: per.size });

    let sent = 0, failed = 0, skipped = 0;
    for (const t of targets) {
      if (budget <= 0) { skipped++; continue; }
      budget--;
      let error: string | null = null;
      const r = await fetch(`${GATEWAY_URL}/emails`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${LOVABLE_API_KEY}`, "X-Connection-Api-Key": RESEND_API_KEY },
        body: JSON.stringify({ from: FROM_ADDRESS, reply_to: emailReplyTo(), to: [t.email], subject: SUBJECT, html: html(kind, names.get(t.id) ?? "", t.assigned, t.pending) }),
      });
      if (!r.ok) { error = `[${r.status}] ${(await r.text()).slice(0, 300)}`; console.error("Resend failed for a reviewer", r.status); }
      if (error) failed++; else sent++;
      await admin.from("email_log").insert({ sent_by: uid, abstract_id: null, recipient_email: t.email, subject: SUBJECT, kind: "manual", status: error ? "failed" : "sent", error });
      await new Promise((res) => setTimeout(res, 600));
    }
    return json({ sent, failed, skipped, remaining: budget });
  } catch (e) {
    console.error(e);
    return json({ error: e instanceof Error ? e.message : "Unknown error" }, 500);
  }
});
