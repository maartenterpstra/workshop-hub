import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { landingUrl, canRelease } from "../_shared/publication.ts";
import { averageScores, firstAuthorEmail, groupByRecipient, mergeSections } from "../_shared/decisionMail.ts";
import { groupRecipients, remainingBudget, sentLast24h } from "../_shared/emailBudget.ts";

const FROM_ADDRESS = "AIinRT2027 <abstracts@aiinrt.org>";
const GATEWAY_URL = "https://connector-gateway.lovable.dev/resend";

const json = (b: unknown, status = 200) =>
  new Response(JSON.stringify(b), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const html = (body: string, sender = "the AIinRT2027 organizers") => `<!doctype html>
<html><body style="margin:0;padding:0;background:#ffffff;font-family:Arial,Helvetica,sans-serif;">
  <div style="max-width:600px;margin:0 auto;padding:24px;">
    <div style="border-bottom:3px solid #005EB8;padding-bottom:12px;">
      <span style="font-size:20px;font-weight:bold;color:#005EB8;">AIinRT2027</span>
    </div>
    <div style="font-size:14px;color:#374151;line-height:1.6;margin-top:24px;white-space:pre-wrap;">${esc(body)}</div>
    <p style="font-size:12px;color:#6b7280;line-height:1.6;margin-top:24px;">
      This message was sent by ${esc(sender)} on behalf of the AIinRT2027 organizers. Questions? Reply to m.maspero@umcutrecht.nl.<br/>
      You received this email because you are listed as an author of an abstract submitted to the AIinRT2027 workshop.
    </p>
  </div>
</body></html>`;

const isEmail = (e: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e);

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

    let b: any;
    try { b = await req.json(); } catch { return json({ error: "Invalid JSON body." }, 400); }
    if (b?.mode === "decision") return await sendDecisions(admin, uid, b, LOVABLE_API_KEY, RESEND_API_KEY);
    const subject = typeof b.subject === "string" ? b.subject.replace(/[\r\n]+/g, " ").trim() : "";
    const body = typeof b.body === "string" ? b.body.trim() : "";
    const abstractId = b.abstractId ?? null;
    const includeWithdrawn = b.includeWithdrawn === true;
    const dryRun = b.dryRun === true;
    if (!dryRun && (!subject || subject.length > 200)) return json({ error: "Subject is required (max 200 characters)." }, 400);
    if (!dryRun && (!body || body.length > 5000)) return json({ error: "Message is required (max 5,000 characters)." }, 400);
    if (abstractId !== null && (typeof abstractId !== "string" || !/^[0-9a-f-]{36}$/i.test(abstractId)))
      return json({ error: "abstractId must be a UUID." }, 400);

    // Accountability: every custom message names the sending admin, replies go to them,
    // and the organizer mailbox gets a blind copy so no admin can mail authors unseen.
    const { data: prof } = await admin.from("profiles").select("full_name, email").eq("id", uid).maybeSingle();
    const senderEmail = isEmail(String(prof?.email ?? "")) ? String(prof!.email) : null;
    const senderName = String(prof?.full_name || senderEmail || "an AIinRT2027 admin").replace(/[\r\n]+/g, " ").slice(0, 120);
    const OVERSIGHT = "m.maspero@umcutrecht.nl";

    let q = admin.from("abstracts").select("id, title, status, submitted_by, authors:abstract_authors(email)").neq("id", "00000000-0000-4000-a000-000000000001");
    if (abstractId) q = q.eq("id", abstractId);
    else if (!includeWithdrawn) q = q.neq("status", "withdrawn");
    const { data: abstracts, error: aErr } = await q;
    if (aErr) throw aErr;

    // One email per abstract with all its authors in "To".
    const jobs: { abstractId: string; title: string; to: string[] }[] = [];
    let recipients = 0;
    for (const a of (abstracts ?? []) as any[]) {
      const { data: sub } = await admin.auth.admin.getUserById(a.submitted_by);
      for (const to of groupRecipients([sub?.user?.email, ...(a.authors ?? []).map((x: any) => x?.email)])) {
        jobs.push({ abstractId: a.id, title: a.title, to }); recipients += to.length;
      }
    }
    const remaining = remainingBudget(await sentLast24h(admin), "bulk");
    if (dryRun) return json({ abstracts: abstracts?.length ?? 0, recipients, emails: jobs.length, remaining });

    let sent = 0, skipped = 0;
    let budget = remaining;
    for (const j of jobs) {
      if (budget <= 0) { skipped++; continue; }
      budget--;
      const safeTitle = String(j.title).replace(/[\r\n]+/g, " ").slice(0, 300);
      const subj = subject.replaceAll("{title}", safeTitle).slice(0, 300);
      const r = await fetch(`${GATEWAY_URL}/emails`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${LOVABLE_API_KEY}`, "X-Connection-Api-Key": RESEND_API_KEY },
        body: JSON.stringify({ from: FROM_ADDRESS, to: j.to, subject: subj, html: html(body.replaceAll("{title}", safeTitle), senderName),
          ...(senderEmail ? { reply_to: senderEmail } : {}),
          ...(j.to.some((t) => t.toLowerCase() === OVERSIGHT) ? {} : { bcc: [OVERSIGHT] }) }),
      });
      let error: string | null = null;
      if (r.ok) sent++;
      else { error = `[${r.status}] ${(await r.text()).slice(0, 300)}`; console.error("Resend failed", r.status); }
      await admin.from("email_log").insert({
        sent_by: uid, abstract_id: j.abstractId, recipient_email: j.to.join("; "), subject: subj,
        kind: "manual", status: r.ok ? "sent" : "failed", error,
      });
      await new Promise((res) => setTimeout(res, 600));
    }
    return json({ sent, total: jobs.length, skipped, remaining: budget });
  } catch (err) {
    console.error("send-author-email failed:", err);
    return json({ error: (err as Error).message }, 500);
  }
});

// ---------- SOC decision emails ----------
const SESSIONS: Record<string, string> = {
  S1: "S1 Segmentation & Registration (Day 1, 1 April 2027)",
  S2: "S2 Reconstruction & Synthesis (Day 1, 1 April 2027)",
  S3: "S3 Foundation Models, Text, Explainability & Uncertainty (Day 1, 1 April 2027)",
  S4: "S4 Dose & Adaptive Workflows (Day 2, 2 April 2027)",
  S5: "S5 Clinical Predictions & Outcomes (Day 2, 2 April 2027)",
  S6: "S6 Implementation, QA & Ethics (Day 2, 2 April 2027)",
};
const STATUS: Record<string, string> = { oral: "accepted_oral", online: "accepted_online", reject: "rejected", };

function decisionEmail(kind: string, title: string, slot: any, note: string | null, feedback: any[] = [], scores?: ReturnType<typeof averageScores>) {
  const t = `"${title}"`;
  let subject = "", body = "";
  if (kind === "oral") {
    subject = `AIinRT2027: your abstract is accepted for an oral presentation`;
    body = `We are pleased to inform you that your abstract ${t} has been accepted for an ORAL presentation at AIinRT2027 (1–2 April 2027, Utrecht).\n\nSession: ${SESSIONS[slot?.session_id] ?? "to be confirmed"}\nTime: ${slot?.start_time ? `${slot.start_time}–${slot.end_time}` : "to be confirmed"}\nFormat: 9 minutes presentation + 3 minutes discussion.\n\nPlease make sure the presenting author registers for the workshop: https://aiinrt.org/registration`;
  } else if (kind === "online") {
    subject = `AIinRT2027: your abstract is accepted for online publication`;
    body = `Your abstract ${t} has been accepted for ONLINE publication in the AIinRT2027 abstract collection and abstract book. This is not a scheduled oral presentation.\n\nWe would be delighted to welcome you at the workshop: https://aiinrt.org/registration`;
  } else {
    subject = `AIinRT2027: decision on your abstract`;
    body = `Thank you for submitting your abstract ${t} to AIinRT2027. After careful peer review, the Scientific Organizing Committee regrets that it could not be included in the programme this year.\n\nWe would be delighted to welcome you at the workshop: https://aiinrt.org/registration`;
  }
  if (note?.trim()) body += `\n\nNote from the committee:\n${note.trim()}`;
  if (scores && scores.per.length) {
    body += `\n\nAverage reviewer scores (1–5, ${scores.reviewers} reviewer${scores.reviewers === 1 ? "" : "s"}):`;
    for (const p of scores.per) body += `\n- ${p.label}: ${p.avg.toFixed(1)}`;
    if (scores.overall !== null) body += `\nOverall average: ${scores.overall.toFixed(1)}`;
  }
  if (feedback.length) {
    body += `\n\nReviewer feedback (anonymous):`;
    feedback.forEach((f, i) => {
      body += `\n\nReviewer ${i + 1}\n- Where is the value? ${f.feedback_value}\n- What could be done better? ${f.feedback_improve}\n- Tips: ${f.feedback_tips}`;
      if (f.comments_for_authors?.trim()) body += `\n- Further comments: ${f.comments_for_authors.trim()}`;
    });
    body += `\n\nYou can also read this feedback at https://aiinrt.org/my-abstracts.`;
  }
  return { subject, body };
}

async function sendDecisions(admin: any, uid: string, b: any, lovKey: string, resendKey: string) {
  const dryRun = b.dryRun === true;
  const { data: cfg, error: cfgError } = await admin.from("app_config").select("review_closes_at").eq("id", true).single();
  if (cfgError) throw cfgError;
  const canSend = canRelease(cfg?.review_closes_at, Date.now(), true, true);
  if (!dryRun && !canSend) return json({ error: "Decision emails can only be sent after 15 December 2026, 12:00 Amsterdam time." }, 400);
  const resend = b.resend === true;
  const only = typeof b.abstractId === "string" && /^[0-9a-f-]{36}$/i.test(b.abstractId) ? b.abstractId : null;
  if (resend && !only) return json({ error: "Resending requires one abstract." }, 400);

  let q = admin.from("abstract_decisions")
    .select("abstract_id, decision, note, emailed_at, decided_by, confirmed_by, abstract:abstracts(id, title, status, submitted_by, authors:abstract_authors(email, author_order))")
    .not("confirmed_at", "is", null);
  if (only) q = q.eq("abstract_id", only);
  if (!resend) q = q.is("emailed_at", null);
  const { data: decs, error } = await q;
  if (error) throw error;
  const { data: slots } = await admin.from("schedule_slots").select("*");
  const slotMap = new Map((slots ?? []).map((s: any) => [s.abstract_id, s]));

  const items: any[] = [];
  let skippedOwn = 0;
  for (const d of (decs ?? []) as any[]) {
    const a = d.abstract;
    if (!a || a.status === "withdrawn") continue;
    // Nobody may accept their own work: skip if the caller, the decider or the confirmer is an author.
    const { data: own } = await admin.rpc("is_own_abstract_any", { _abstract_id: a.id, _uids: [uid, d.decided_by, d.confirmed_by].filter(Boolean) });
    if (own === true) { skippedOwn++; continue; }
    const slot = slotMap.get(d.abstract_id) as any;
    const kind = d.decision;
    const { data: sub } = await admin.auth.admin.getUserById(a.submitted_by);
    // Only the first author gets the decision email, to stay within the daily email budget.
    const first = firstAuthorEmail(a.authors ?? [], sub?.user?.email);
    const groups = first ? [[first]] : [];
    const { data: asg } = await admin.from("review_assignments")
      .select("status, reviews(score_novelty, score_technical, score_methods, score_reproducibility, score_relevance, score_fit_session, feedback_value, feedback_improve, feedback_tips, comments_for_authors, submitted_at)")
      .eq("abstract_id", a.id).neq("status", "declined_coi");
    const revs = (asg ?? []).flatMap((x: any) => x.reviews == null ? [] : Array.isArray(x.reviews) ? x.reviews : [x.reviews]);
    const scores = averageScores(revs);
    const feedback = revs.filter((r: any) => r.feedback_value || r.comments_for_authors?.trim())
      .sort((x: any, y: any) => String(x.submitted_at).localeCompare(String(y.submitted_at)));
    const mail = decisionEmail(kind, String(a.title).replace(/[\r\n]+/g, " "), slot, d.note, feedback, scores);
    if (["oral", "online"].includes(kind)) {
      const { data: publication } = await admin.from("abstract_publications").select("doi,slug,status").eq("abstract_id", a.id).eq("environment", "production").maybeSingle();
      if (publication?.doi) mail.body += `\n\n${publication.status === "published" ? "Publication DOI" : "Reserved DOI (not yet publicly registered)"}: ${publication.doi}`;
      if (publication?.status === "published") mail.body += `\nPublished abstract: ${landingUrl(publication.slug)}`;
      if (publication?.status !== "published") mail.body += `\n\nBefore public archiving with a DOI under Creative Commons Attribution 4.0, we need explicit publication permission from the authors. Please reply to m.maspero@umcutrecht.nl confirming that all authors agree to publication of the abstract PDF and author names under this licence.`;
    }
    items.push({ d, a, kind, slot, groups, recipients: groups.flat(), mail });
  }

  const mails = groupByRecipient(items.filter((it) => it.recipients.length).map((it) => ({ ...it, to: it.recipients[0] as string })))
    .map((g) => ({ ...g, mail: mergeSections(g.items.map((it) => ({ abstractId: it.a.id, kind: it.kind, ...it.mail }))) }));

  if (dryRun) {
    const byKind: Record<string, number> = {};
    const samples: Record<string, { subject: string; body: string }> = {};
    for (const g of mails) {
      for (const it of g.items) byKind[it.kind] = (byKind[it.kind] ?? 0) + 1;
      const key = g.items.length > 1 ? "merged" : g.items[0].kind;
      samples[key] ??= g.mail;
    }
    return json({ canSend, skippedOwn, abstracts: items.length, recipients: mails.length, emails: mails.length, merged: mails.filter((g) => g.items.length > 1).length, remaining: remainingBudget(await sentLast24h(admin), "bulk"), byKind, samples });
  }

  let sent = 0, failed = 0, skipped = 0;
  let budget = remainingBudget(await sentLast24h(admin), "bulk");
  for (const g of mails) {
    if (budget < 1) { skipped += g.items.length; continue; }
    budget--;
    const r = await fetch(`${GATEWAY_URL}/emails`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${lovKey}`, "X-Connection-Api-Key": resendKey },
      body: JSON.stringify({ from: FROM_ADDRESS, to: [g.to], subject: g.mail.subject, html: html(g.mail.body) }),
    });
    const err = r.ok ? null : `[${r.status}] ${(await r.text()).slice(0, 300)}`;
    if (r.ok) sent++; else failed++;
    for (const it of g.items) {
      await admin.from("email_log").insert({ sent_by: uid, abstract_id: it.a.id, recipient_email: g.to, subject: g.mail.subject, kind: "decision", status: r.ok ? "sent" : "failed", error: err });
      if (r.ok) {
        await admin.from("abstract_decisions").update({ emailed_at: new Date().toISOString() }).eq("abstract_id", it.a.id);
        await admin.from("abstracts").update({ status: STATUS[it.d.decision] }).eq("id", it.a.id);
      }
    }
    await new Promise((res) => setTimeout(res, 600));
  }
  return json({ sent, failed, skipped, skippedOwn, remaining: budget, abstracts: items.length, emails: mails.length });
}
