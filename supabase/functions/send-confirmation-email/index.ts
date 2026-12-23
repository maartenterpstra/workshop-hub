import { emailReplyTo } from "../_shared/emailReplyTo.ts";
import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "npm:@supabase/supabase-js@2";
import { remainingBudget, sentLast24h } from "../_shared/emailBudget.ts";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";

// Sender address on the verified aiinrt.org Resend domain.
const FROM_ADDRESS = "AIinRT2027 <abstracts@aiinrt.org>";
const MY_ABSTRACTS_URL = "https://workshop-spark-25.lovable.app/my-abstracts";

const GATEWAY_URL = "https://connector-gateway.lovable.dev/resend";

interface Body {
  abstractId?: string;
  event?: "submitted" | "updated" | "withdrawn" | "restored";
}

const escapeHtml = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

type Ev = "submitted" | "updated" | "withdrawn" | "restored";
const ACTION: Record<Ev, string> = { submitted: "successfully submitted", updated: "successfully updated", withdrawn: "withdrawn", restored: "restored (withdrawal cancelled)" };
const HEAD: Record<Ev, string> = { submitted: "received", updated: "updated", withdrawn: "withdrawn", restored: "restored" };
const buildHtml = (title: string, event: Ev) => {
  const action = ACTION[event];
  return `<!doctype html>
<html><body style="margin:0;padding:0;background:#ffffff;font-family:Arial,Helvetica,sans-serif;">
  <div style="max-width:600px;margin:0 auto;padding:24px;">
    <div style="border-bottom:3px solid #005EB8;padding-bottom:12px;">
      <span style="font-size:20px;font-weight:bold;color:#005EB8;">AIinRT2027</span>
    </div>
    <h1 style="font-size:18px;color:#111827;margin:24px 0 8px;">Abstract ${HEAD[event]}</h1>
    <p style="font-size:14px;color:#374151;line-height:1.6;">
      Your abstract <strong>&ldquo;${escapeHtml(title)}&rdquo;</strong> was ${action}
      for AIinRT2027 (Utrecht, 1&ndash;2 April 2027).
    </p>
    <p style="font-size:14px;color:#374151;line-height:1.6;">
      The submitting author can review or revise the abstract until the submission deadline
      (1 December 2026, 12:00 Europe/Amsterdam) from their author area.
    </p>
    <p style="margin:24px 0;">
      <a href="${MY_ABSTRACTS_URL}" style="background:#FF8C00;color:#ffffff;text-decoration:none;padding:10px 20px;border-radius:6px;font-size:14px;font-weight:bold;">Open AIinRT2027</a>
    </p>
    <p style="font-size:12px;color:#6b7280;line-height:1.6;">
      You received this email because you are listed as an author of an abstract
      submitted to the AIinRT2027 workshop.
    </p>
  </div>
</body></html>`;
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY");
    if (!LOVABLE_API_KEY || !RESEND_API_KEY) {
      throw new Error("Email service is not configured.");
    }

    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(JSON.stringify({ error: "Missing authorization." }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    let body: Body;
    try {
      body = await req.json();
    } catch {
      return new Response(JSON.stringify({ error: "Invalid JSON body." }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    const { abstractId, event } = body;
    if (typeof abstractId !== "string" || !/^[0-9a-f-]{36}$/i.test(abstractId)) {
      return new Response(JSON.stringify({ error: "abstractId must be a UUID." }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    if (!event || !(event in ACTION)) {
      return new Response(JSON.stringify({ error: "event must be 'submitted' or 'updated'." }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

    const caller = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: userData, error: userError } = await caller.auth.getUser();
    if (userError || !userData.user) {
      return new Response(JSON.stringify({ error: "Unauthorized." }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const admin = createClient(supabaseUrl, serviceKey);
    const { data: abstract, error: abstractError } = await admin
      .from("abstracts")
      .select("id, abstract_number, title, submitted_by, authors:abstract_authors(email)")
      .eq("id", abstractId)
      .maybeSingle();
    if (abstractError || !abstract) {
      return new Response(JSON.stringify({ error: "Abstract not found." }), {
        status: 404,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const isOwner = abstract.submitted_by === userData.user.id;
    if (!isOwner) {
      const { data: roles } = await admin
        .from("user_roles")
        .select("role")
        .eq("user_id", userData.user.id)
        .in("role", ["admin", "soc"]);
      if (!roles?.length) {
        return new Response(JSON.stringify({ error: "Forbidden." }), {
          status: 403,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
    }

    // Recipients: the verified submitting account always; listed co-authors are
    // throttled because their addresses are user-supplied (anti-abuse):
    //  - at most MAX_COAUTHORS per abstract,
    //  - each co-author gets at most one confirmation per abstract per 24h,
    //  - non-staff callers may trigger at most DAILY_COAUTHOR_CAP co-author emails per 24h.
    const MAX_COAUTHORS = 15;
    const DAILY_COAUTHOR_CAP = 30;
    const since = new Date(Date.now() - 24 * 3600 * 1000).toISOString();
    const recipients = new Set<string>();
    const { data: submitter } = await admin.auth.admin.getUserById(abstract.submitted_by);
    const submitterEmail = submitter?.user?.email?.toLowerCase() ?? null;
    // Only email the submitting account once it has proven it controls that mailbox.
    let submitterVerified = false;
    if (submitterEmail) {
      const { data: v } = await admin.rpc("mailbox_verified_for", { _user_id: abstract.submitted_by, _email: submitterEmail });
      submitterVerified = v === true;
    }
    if (submitterEmail && submitterVerified) recipients.add(submitterEmail);
    const coauthors: string[] = [];
    for (const a of (abstract as any).authors ?? []) {
      const e = (a?.email ?? "").trim().toLowerCase();
      if (e && e.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e) && e !== submitterEmail && !coauthors.includes(e)) {
        coauthors.push(e);
      }
    }
    // Anti-abuse: author-triggered confirmations go ONLY to the submitting
    // account. Co-author addresses are user-supplied and account confirmation
    // does not prove inbox control, so they are only emailed when staff send.
    if (isOwner) coauthors.length = 0;
    if (coauthors.length) {
      const { data: recent } = await admin
        .from("email_log")
        .select("recipient_email")
        .eq("abstract_id", abstract.id)
        .eq("kind", "confirmation")
        .gte("sent_at", since);
      const recentlySent = new Set((recent ?? []).map((r: any) => String(r.recipient_email).toLowerCase()));
      let budget = MAX_COAUTHORS;
      if (isOwner) {
        const { count } = await admin
          .from("email_log")
          .select("id", { count: "exact", head: true })
          .eq("sent_by", userData.user.id)
          .eq("kind", "confirmation")
          .neq("recipient_email", submitterEmail ?? "")
          .gte("sent_at", since);
        budget = Math.min(budget, Math.max(0, DAILY_COAUTHOR_CAP - (count ?? 0)));
      }
      for (const e of coauthors) {
        if (budget <= 0) break;
        if (recentlySent.has(e)) continue;
        recipients.add(e);
        budget--;
      }
    }
    if (recipients.size === 0) {
      return new Response(JSON.stringify({ error: "No recipient email addresses." }), {
        status: 404,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const okJson = (b: unknown) => new Response(JSON.stringify(b), { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    // Save on daily quota: at most one "updated"/"withdrawn"/"restored" notice per abstract per 24h.
    if (event !== "submitted") {
      const { count: recentCount } = await admin.from("email_log").select("id", { count: "exact", head: true })
        .eq("abstract_id", abstract.id).eq("kind", "confirmation").eq("status", "sent").gte("sent_at", since);
      if ((recentCount ?? 0) > 0) return okJson({ sent: 0, skipped: true, reason: "recent" });
    }
    if (remainingBudget(await sentLast24h(admin), "confirmation") < recipients.size) {
      return okJson({ sent: 0, skipped: true, reason: "daily_limit" });
    }
    const to = Array.from(recipients);
    const subject = `AIinRT2027: abstract ${HEAD[event as Ev]} — AIinRT27-${String(abstract.abstract_number ?? 0).padStart(3, "0")} ${abstract.title}`;
    const html = buildHtml(abstract.title, event as Ev);

    // Send one email per recipient so each address is a direct "to:", not cc/bcc.
    const results: { email: string; ok: boolean; error?: string }[] = [];
    for (const email of to) {
      const r = await fetch(`${GATEWAY_URL}/emails`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${LOVABLE_API_KEY}`,
          "X-Connection-Api-Key": RESEND_API_KEY,
        },
        body: JSON.stringify({ from: FROM_ADDRESS, reply_to: emailReplyTo(), to: [email], subject, html }),
      });
      let errText: string | null = null;
      if (r.ok) {
        results.push({ email, ok: true });
      } else {
        const t = await r.text();
        console.error(`Resend failed [${r.status}] for a recipient`);
        errText = `[${r.status}] ${t.slice(0, 200)}`;
        results.push({ email, ok: false, error: errText });
      }
      const { error: logErr } = await admin.from("email_log").insert({
        sent_by: userData.user.id, abstract_id: abstract.id, recipient_email: email, subject,
        kind: "confirmation", status: r.ok ? "sent" : "failed", error: errText,
      });
      if (logErr) console.error("email_log insert failed:", logErr.message);
      // Stay under Resend's default ~2 req/s rate limit.
      await new Promise((res) => setTimeout(res, 600));
    }

    const sent = results.filter((r) => r.ok).length;
    return new Response(
      JSON.stringify({ sent, total: results.length, results }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  } catch (err) {
    console.error("send-confirmation-email failed:", err);
    return new Response(JSON.stringify({ error: (err as Error).message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
