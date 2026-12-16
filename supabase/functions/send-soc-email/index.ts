import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { z } from "npm:zod@3.23.8";
import { remainingBudget, sentLast24h } from "../_shared/emailBudget.ts";

const FROM_ADDRESS = "AIinRT2027 <abstracts@aiinrt.org>";
const ALWAYS_CC = "m.maspero@umcutrecht.nl";
const GATEWAY_URL = "https://connector-gateway.lovable.dev/resend";
const BUCKET = "soc-files";
const MAX_TOTAL_BYTES = 35 * 1024 * 1024;

const json = (b: unknown, status = 200) =>
  new Response(JSON.stringify(b), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const html = (body: string, sender: string) => `<!doctype html><html><body style="margin:0;padding:0;background:#ffffff;font-family:Arial,Helvetica,sans-serif;">
<div style="max-width:600px;margin:0 auto;padding:24px;">
<div style="border-bottom:3px solid #005EB8;padding-bottom:12px;"><span style="font-size:20px;font-weight:bold;color:#005EB8;">AIinRT2027</span></div>
<div style="font-size:14px;color:#374151;line-height:1.6;margin-top:24px;white-space:pre-wrap;">${esc(body)}</div>
<p style="font-size:12px;color:#6b7280;margin-top:24px;">Sent to the AIinRT2027 Scientific Organizing Committee. Replies go to m.maspero@umcutrecht.nl.<br>Written and sent by ${esc(sender)} from the AIinRT2027 organisers' dashboard.</p>
</div></body></html>`;

const Email = z.object({
  to: z.array(z.string().email()).min(1).max(30),
  subject: z.string().trim().min(1).max(200),
  body: z.string().trim().min(1).max(10000),
  attachments: z.array(z.string().regex(/^[\w\-./ ]+$/).max(300)).max(5).default([]),
});
const Body = z.object({ dryRun: z.boolean().optional(), emails: z.array(Email).min(1).max(10) });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  try {
    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY");
    if (!LOVABLE_API_KEY || !RESEND_API_KEY) throw new Error("Email service is not configured.");
    const url = Deno.env.get("SUPABASE_URL")!;
    const admin0 = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const auth = req.headers.get("Authorization");
    if (!auth?.startsWith("Bearer ")) return json({ error: "Unauthorized." }, 401);
    const caller = createClient(url, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: auth } } });
    const { data: claims, error: cErr } = await caller.auth.getClaims(auth.replace("Bearer ", ""));
    if (cErr || !claims?.claims) return json({ error: "Unauthorized." }, 401);
    const uid = claims.claims.sub as string;
    const { data: roles } = await admin0.from("user_roles").select("role").eq("user_id", uid).eq("role", "admin");
    if (!roles?.length) return json({ error: "Forbidden." }, 403);
    const admin = admin0;
    // Every SOC email names the admin who wrote it, so a custom message cannot pass as anonymous official mail.
    const { data: me } = await admin.from("profiles").select("full_name").eq("id", uid).maybeSingle();
    const senderEmail = String(claims.claims.email ?? "");
    const sender = [me?.full_name?.trim(), senderEmail && `(${senderEmail})`].filter(Boolean).join(" ") || "an AIinRT2027 administrator";

    let raw: unknown;
    try { raw = await req.json(); } catch { return json({ error: "Invalid JSON body." }, 400); }
    const parsed = Body.safeParse(raw);
    if (!parsed.success) return json({ error: parsed.error.flatten() }, 400);
    const { dryRun, emails } = parsed.data;

    const { data: members } = await admin.from("soc_members").select("email");
    const allowed = new Set((members ?? []).map((m: any) => String(m.email).toLowerCase()));
    for (const e of emails) {
      const bad = e.to.filter((t) => !allowed.has(t.toLowerCase()));
      if (bad.length) return json({ error: `Not SOC members: ${bad.join(", ")}` }, 400);
    }
    const remaining = remainingBudget(await sentLast24h(admin), "bulk");
    if (dryRun) return json({ emails: emails.length, remaining });
    if (emails.length > remaining) return json({ error: `Daily email limit reached (${remaining} left).` }, 429);

    const results: any[] = [];
    for (const e of emails) {
      const attachments: { filename: string; path: string }[] = [];
      let total = 0;
      for (const p of e.attachments) {
        const dir = p.includes("/") ? p.slice(0, p.lastIndexOf("/")) : "";
        const name = p.slice(p.lastIndexOf("/") + 1);
        const { data: list } = await admin.storage.from(BUCKET).list(dir, { search: name });
        const obj = list?.find((o: any) => o.name === name);
        if (!obj) return json({ error: `Attachment not found: ${p}` }, 400);
        total += Number(obj.metadata?.size ?? 0);
        const { data: signed, error: sErr } = await admin.storage.from(BUCKET).createSignedUrl(p, 120) // fetched once by the mail service at send time; recipients get the file, not the link;
        if (sErr || !signed) throw sErr ?? new Error("Could not sign attachment.");
        attachments.push({ filename: name, path: signed.signedUrl });
      }
      if (total > MAX_TOTAL_BYTES) return json({ error: "Attachments exceed 35 MB." }, 400);
      const to = [...new Set(e.to.map((t) => t.toLowerCase()))];
      const cc = to.includes(ALWAYS_CC) ? [] : [ALWAYS_CC];
      const r = await fetch(`${GATEWAY_URL}/emails`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${LOVABLE_API_KEY}`, "X-Connection-Api-Key": RESEND_API_KEY },
        body: JSON.stringify({ from: FROM_ADDRESS, to, cc, reply_to: ALWAYS_CC, subject: e.subject.replace(/[\r\n]+/g, " "), html: html(e.body, sender), attachments }),
      });
      const text = await r.text();
      const error = r.ok ? null : `[${r.status}] ${text.slice(0, 300)}`;
      await admin.from("email_log").insert({ sent_by: uid, recipient_email: [...to, ...cc].join("; "), subject: e.subject, kind: "soc", status: r.ok ? "sent" : "failed", error });
      results.push({ to, ok: r.ok, id: r.ok ? JSON.parse(text).id : null, error });
      await new Promise((res) => setTimeout(res, 600));
    }
    return json({ results });
  } catch (err) {
    console.error("send-soc-email failed:", err);
    return json({ error: (err as Error).message }, 500);
  }
});
