import { emailReplyTo } from "../_shared/emailReplyTo.ts";
import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { landingUrl, canRelease } from "../_shared/publication.ts";
import { awardNominees, nominationScore } from "../_shared/awardNominees.ts";
import { averageScores, decisionEmail, decisionRecipients, firstAuthorEmail, firstAuthorName, groupByRecipient, mergeSections, pendingRecipients } from "../_shared/decisionMail.ts";
import { RESPONSE_REMINDER_KIND, recentReminderRecipients, responseReminderEmail, unansweredReminderTargets } from "../_shared/decisionReminder.ts";
import { authenticateCronRequest } from "../_shared/cron-auth.ts";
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

    const url = Deno.env.get("SUPABASE_URL")!;
    // The hourly catch-up job signs in with the scheduling secret and may only send pending decision emails.
    if (authenticateCronRequest(req) === null) {
      const service = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
      return await sendDecisions(service, null, { catchUp: true }, LOVABLE_API_KEY, RESEND_API_KEY);
    }
    const auth = req.headers.get("Authorization");
    if (!auth?.startsWith("Bearer ")) return json({ error: "Unauthorized." }, 401);
    const caller = createClient(url, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: auth } } });
    const { data: claims, error: cErr } = await caller.auth.getClaims(auth.replace("Bearer ", ""));
    if (cErr || !claims?.claims) return json({ error: "Unauthorized." }, 401);
    const uid = claims.claims.sub as string;

    const admin = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const { data: roles } = await admin.from("user_roles").select("role").eq("user_id", uid).eq("role", "admin");
    if (!roles?.length) return json({ error: "Forbidden." }, 403);

    let b: any;
    try { b = await req.json(); } catch { return json({ error: "Invalid JSON body." }, 400); }
    if (b?.mode === "response-reminder") return await sendResponseReminders(admin, uid, b, LOVABLE_API_KEY, RESEND_API_KEY);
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
          reply_to: emailReplyTo(senderEmail),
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
const STATUS: Record<string, string> = { oral: "accepted_oral", poster: "accepted_poster", online: "accepted_online", reject: "rejected", };
const lower = (e?: string | null) => (e ?? "").trim().toLowerCase();
const sameName = (a: unknown, b: unknown) => String(a ?? "").trim().toLowerCase().split(/\s+/).sort().join(" ") === String(b ?? "").trim().toLowerCase().split(/\s+/).sort().join(" ");

async function pagedRows(build: (from: number, to: number) => any): Promise<any[]> {
  const rows: any[] = [];
  for (let offset = 0; ; ) {
    const { data, error } = await build(offset, offset + 499);
    if (error) throw error;
    if (!data?.length) break;
    rows.push(...data);
    offset += data.length;
  }
  return rows;
}

/** Delivery result in Resend for decision emails already sent (admin check). */
async function deliveryReport(admin: any, lovKey: string, resendKey: string) {
  const logs = await pagedRows((f, t) => admin.from("email_log").select("id, recipient_email, sent_at").eq("kind", "decision").eq("status", "sent").order("id").range(f, t));
  if (!logs.length) return json({ checked: 0, byEvent: {}, problems: [], complete: true });
  const wanted = new Set(logs.map((l) => lower(l.recipient_email)));
  const oldest = Math.min(...logs.map((l) => Date.parse(l.sent_at))) - 3600_000;
  const byEvent: Record<string, number> = {};
  const problems: { to: string; event: string; subject: string; sent: string }[] = [];
  const seen = new Set<string>();
  let after: string | null = null, complete = false;
  for (let page = 0; page < 25 && !complete; page++) {
    const r = await fetch(`${GATEWAY_URL}/emails?limit=100${after ? `&after=${after}` : ""}`, { headers: { Authorization: `Bearer ${lovKey}`, "X-Connection-Api-Key": resendKey } });
    if (!r.ok) return json({ error: "Provider request failed", status: r.status, details: (await r.text()).slice(0, 300) }, r.status);
    const body = await r.json();
    const data: any[] = body?.data ?? [];
    for (const e of data) {
      if (Date.parse(String(e.created_at).replace(" ", "T")) < oldest) { complete = true; continue; }
      const to = lower(e.to?.[0]);
      if (!String(e.from ?? "").includes("abstracts@aiinrt.org") || !wanted.has(to) || !/^AIinRT2027: (your abstract|decision)/.test(String(e.subject ?? ""))) continue;
      seen.add(to);
      const ev = String(e.last_event ?? "unknown");
      byEvent[ev] = (byEvent[ev] ?? 0) + 1;
      if (!["delivered", "opened", "clicked"].includes(ev)) problems.push({ to, event: ev, subject: String(e.subject), sent: String(e.created_at) });
    }
    if (!body?.has_more || !data.length) complete = true;
    after = data[data.length - 1]?.id ?? null;
    await new Promise((res) => setTimeout(res, 550));
  }
  return json({ checked: seen.size, expected: wanted.size, byEvent, problems, notFound: [...wanted].filter((w) => !seen.has(w)), complete });
}

/** Admin-only participation reminders for accepted abstracts with no response. */
async function sendResponseReminders(admin: any, uid: string, b: any, lovKey: string, resendKey: string) {
  const dryRun = b.dryRun === true;
  const statusOnly = b.status === true;
  const decisions = await pagedRows((f, t) => admin.from("abstract_decisions")
    .select("abstract_id, decision, confirmed_at, emailed_at, abstract:abstracts(id, abstract_number, title, status, submitted_by, authors:abstract_authors(name, email, author_order, is_presenting))")
    .not("confirmed_at", "is", null).not("emailed_at", "is", null)
    .in("decision", ["oral", "poster", "online"]).order("abstract_id").range(f, t));
  const responses = await pagedRows((f, t) => admin.from("abstract_decision_responses")
    .select("abstract_id, attendance").order("abstract_id").range(f, t));
  const responseByAbstract = new Map<string, { attendance: "attending" | "not_attending" }>(
    (responses ?? []).map((r: any) => [r.abstract_id, { attendance: r.attendance }]),
  );

  const accountEmail = new Map<string, string>();
  for (let page = 1; ; page++) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 1000 });
    if (error) throw error;
    for (const u of data?.users ?? []) if (u.email) accountEmail.set(u.id, u.email);
    if ((data?.users ?? []).length < 1000) break;
  }
  const profileName = new Map<string, string>();
  for (const p of await pagedRows((f, t) => admin.from("profiles").select("id, full_name").order("id").range(f, t))) {
    if (p.full_name) profileName.set(p.id, p.full_name);
  }

  const candidates = (decisions ?? []).filter((d: any) => d.abstract).map((d: any) => ({
    id: d.abstract_id,
    abstractNumber: d.abstract.abstract_number ?? null,
    title: String(d.abstract.title ?? ""),
    kind: d.decision,
    authors: d.abstract.authors ?? [],
    submitterEmail: accountEmail.get(d.abstract.submitted_by) ?? null,
    submitterName: profileName.get(d.abstract.submitted_by) ?? null,
    confirmed: !!d.confirmed_at,
    emailed: !!d.emailed_at,
    withdrawn: d.abstract.status === "withdrawn",
    response: responseByAbstract.get(d.abstract_id) ?? null,
  }));
  const allTargets = unansweredReminderTargets(candidates);
  const since = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
  const recentLogs = await pagedRows((f, t) => admin.from("email_log")
    .select("id, recipient_email, sent_at, status, kind").eq("kind", RESPONSE_REMINDER_KIND)
    .gte("sent_at", since).order("id").range(f, t));
  const recent = recentReminderRecipients(recentLogs);
  const targets = allTargets.filter((t) => !recent.has(lower(t.to)));
  const mails = groupByRecipient(targets).map((g) => ({
    ...g,
    mail: responseReminderEmail(g.items.map((it) => ({
      abstractId: it.abstractId,
      abstractNumber: it.abstractNumber,
      title: it.title,
      kind: it.kind,
      firstName: it.name,
      copy: it.copy,
    }))),
  }));
  const pending = mails.map((g) => ({
    to: g.to,
    abstracts: g.items.map((it) => it.abstractNumber).filter((n): n is number => n != null).sort((x, y) => x - y),
  }));
  const abstracts = new Set(targets.map((t) => t.abstractId)).size;
  const unanswered = new Set(allTargets.map((t) => t.abstractId)).size;
  const suppressed = new Set(allTargets.filter((t) => recent.has(lower(t.to))).map((t) => lower(t.to))).size;
  const { data: lastFailed } = await admin.from("email_log").select("sent_at, error")
    .eq("kind", RESPONSE_REMINDER_KIND).eq("status", "failed").order("sent_at", { ascending: false }).limit(1);
  const { data: lastSent } = await admin.from("email_log").select("sent_at")
    .eq("kind", RESPONSE_REMINDER_KIND).eq("status", "sent").order("sent_at", { ascending: false }).limit(1);
  const lastSentAt = lastSent?.[0]?.sent_at ?? null;
  const lastFailure = lastFailed?.[0] ?? null;

  if (statusOnly) return json({ emails: mails.length, abstracts, unanswered, suppressed, pending, lastFailed: lastFailure, lastSentAt });
  if (dryRun) {
    return json({
      canSend: mails.length > 0,
      emails: mails.length,
      abstracts,
      unanswered,
      suppressed,
      pending,
      sample: mails[0]?.mail ?? null,
      remaining: remainingBudget(await sentLast24h(admin), "bulk"),
      lastFailed: lastFailure,
      lastSentAt,
    });
  }

  let sent = 0, failed = 0, skipped = 0, quota = false;
  let budget = remainingBudget(await sentLast24h(admin), "bulk");
  for (const g of mails) {
    if (budget < 1 || quota) { skipped++; continue; }
    const r = await fetch(`${GATEWAY_URL}/emails`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${lovKey}`, "X-Connection-Api-Key": resendKey },
      body: JSON.stringify({ from: FROM_ADDRESS, reply_to: emailReplyTo(), to: [g.to], subject: g.mail.subject, html: html(g.mail.body) }),
    });
    const error = r.ok ? null : `[${r.status}] ${(await r.text()).slice(0, 300)}`;
    if (r.status === 429) {
      quota = true;
      skipped++;
      console.error("Participation reminder refused for quota:", error);
      await admin.from("email_log").insert({ sent_by: uid, abstract_id: null, recipient_email: g.to, subject: g.mail.subject, kind: RESPONSE_REMINDER_KIND, status: "failed", error });
      continue;
    }
    budget--;
    if (r.ok) sent++; else { failed++; console.error("Participation reminder failed:", error); }
    for (const it of g.items) {
      await admin.from("email_log").insert({
        sent_by: uid,
        abstract_id: it.abstractId,
        recipient_email: g.to,
        subject: g.mail.subject,
        kind: RESPONSE_REMINDER_KIND,
        status: r.ok ? "sent" : "failed",
        error,
      });
    }
    await new Promise((res) => setTimeout(res, 600));
  }
  return json({ sent, failed, skipped, quota, remaining: budget, abstracts, emails: mails.length, unanswered, suppressed });
}

async function sendDecisions(admin: any, uid: string | null, b: any, lovKey: string, resendKey: string) {
  if (uid && b.delivery === true) return await deliveryReport(admin, lovKey, resendKey);
  const dryRun = b.dryRun === true;
  const statusOnly = b.status === true;
  const { data: cfg, error: cfgError } = await admin.from("app_config").select("review_closes_at").eq("id", true).single();
  if (cfgError) throw cfgError;
  const canSend = canRelease(cfg?.review_closes_at, Date.now(), true, true);
  if (!dryRun && !statusOnly && !canSend) return json({ error: "Decision emails can only be sent after 15 December 2026, 12:00 Amsterdam time." }, 400);
  const resend = b.resend === true;
  const only = typeof b.abstractId === "string" && /^[0-9a-f-]{36}$/i.test(b.abstractId) ? b.abstractId : null;
  if (resend && !only) return json({ error: "Resending requires one abstract." }, 400);

  const allDecisions = await pagedRows((f, t) => admin.from("abstract_decisions")
    .select("abstract_id, decision, note, emailed_at, decided_by, confirmed_by, abstract:abstracts(id, abstract_number, title, status, submitted_by, topic_id, topic:topics!abstracts_topic_id_fkey(name), authors:abstract_authors(name, email, author_order, is_presenting))")
    .not("confirmed_at", "is", null).order("abstract_id").range(f, t));

  // Who already has a successful decision email, per abstract.
  const sentTo = new Map<string, Set<string>>();
  for (const l of await pagedRows((f, t) => admin.from("email_log").select("id, abstract_id, recipient_email").eq("kind", "decision").eq("status", "sent").order("id").range(f, t))) {
    if (!l.abstract_id) continue;
    if (!sentTo.has(l.abstract_id)) sentTo.set(l.abstract_id, new Set());
    sentTo.get(l.abstract_id)!.add(lower(l.recipient_email));
  }
  const accountEmail = new Map<string, string>();
  for (let page = 1; ; page++) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 1000 });
    if (error) throw error;
    for (const u of data?.users ?? []) if (u.email) accountEmail.set(u.id, u.email);
    if ((data?.users ?? []).length < 1000) break;
  }
  const profileName = new Map<string, string>();
  for (const p of await pagedRows((f, t) => admin.from("profiles").select("id, full_name").order("id").range(f, t))) if (p.full_name) profileName.set(p.id, p.full_name);

  // One target per abstract and person still waiting for the decision.
  const targets: any[] = [];
  let skippedOwn = 0;
  for (const d of allDecisions) {
    const a = d.abstract;
    if (!a || a.status === "withdrawn" || (only && d.abstract_id !== only)) continue;
    const submitter = accountEmail.get(a.submitted_by);
    const everyone = decisionRecipients(a.authors ?? [], submitter);
    const first = firstAuthorEmail(a.authors ?? [], submitter);
    const done = new Set(sentTo.get(a.id) ?? []);
    // Emailed before recipients were logged: the first author has it.
    if (d.emailed_at && !done.size && first) done.add(first);
    const to = resend ? everyone : pendingRecipients(everyone, done);
    if (!to.length) continue;
    // Nobody may accept their own work: skip if the caller, the decider or the confirmer is an author.
    const uids = [uid, d.decided_by, d.confirmed_by].filter(Boolean);
    if (uids.length) {
      const { data: own } = await admin.rpc("is_own_abstract_any", { _abstract_id: a.id, _uids: uids });
      if (own === true) { skippedOwn++; continue; }
    }
    for (const address of to) {
      const author = (a.authors ?? []).find((x: any) => lower(x.email) === address && x.name?.trim());
      const name = author?.name?.trim() ?? (lower(submitter) === address ? profileName.get(a.submitted_by) : undefined) ?? (address === first ? firstAuthorName(a.authors ?? []) : "author");
      targets.push({ d, a, to: address, name: String(name).replace(/[\r\n]+/g, " ").slice(0, 200), copy: address === first ? false : sameName(name, firstAuthorName(a.authors ?? [])) ? "self" : true });
    }
  }
  const pending = groupByRecipient(targets).map((g) => ({ to: g.to, abstracts: g.items.map((it) => it.a.abstract_number).sort((x: number, y: number) => x - y) }));

  if (statusOnly) {
    const { data: lastFailed } = await admin.from("email_log").select("sent_at, error").eq("kind", "decision").eq("status", "failed").order("sent_at", { ascending: false }).limit(1);
    const { data: lastSent } = await admin.from("email_log").select("sent_at").eq("kind", "decision").eq("status", "sent").order("sent_at", { ascending: false }).limit(1);
    return json({ emails: pending.length, abstracts: new Set(targets.map((t) => t.a.id)).size, pending, skippedOwn, lastFailed: lastFailed?.[0] ?? null, lastSentAt: lastSent?.[0]?.sent_at ?? null });
  }
  if (b.catchUp === true && !pending.length) return json({ sent: 0, failed: 0, skipped: 0, pending: 0 });

  // Rank against every confirmed talk, including already-emailed ones and single-abstract resends.
  const reviewMap = new Map<string, any[]>();
  for (const d of allDecisions) {
    if (!d.abstract || d.abstract.status === "withdrawn") continue;
    const rows = await pagedRows((f, t) => admin.from("review_assignments")
      .select("id, reviews(score_novelty, score_technical, score_methods, score_reproducibility, score_relevance, score_fit_session, feedback_value, feedback_improve, feedback_tips, comments_for_authors, submitted_at)")
      .eq("abstract_id", d.abstract_id).neq("status", "declined_coi").order("id").range(f, t));
    reviewMap.set(d.abstract_id, rows.flatMap((x: any) => x.reviews == null ? [] : Array.isArray(x.reviews) ? x.reviews : [x.reviews]));
  }
  const nominees = awardNominees(allDecisions.filter((d) => d.abstract && d.abstract_id !== "00000000-0000-4000-a000-000000000001").map((d) => ({
    id: d.abstract_id, session: d.abstract.topic_id, score: nominationScore(reviewMap.get(d.abstract_id) ?? []),
    decision: d.decision, status: d.abstract.status,
  })));
  const { data: slots } = await admin.from("schedule_slots").select("*");
  const slotMap = new Map((slots ?? []).map((s: any) => [s.abstract_id, s]));

  const mailFor = new Map<string, { subject: string; body: string }>();
  for (const t of targets) {
    if (mailFor.has(t.a.id)) continue;
    const { d, a } = t;
    const revs = reviewMap.get(a.id) ?? [];
    const feedback = revs.filter((r: any) => r.feedback_value?.trim() || r.feedback_improve?.trim() || r.feedback_tips?.trim() || r.comments_for_authors?.trim())
      .sort((x: any, y: any) => String(x.submitted_at).localeCompare(String(y.submitted_at)));
    const mail = decisionEmail(d.decision, String(a.title).replace(/[\r\n]+/g, " "), slotMap.get(d.abstract_id), d.note, feedback, averageScores(revs), nominees.has(a.id) ? { ...nominees.get(a.id)!, session: a.topic?.name ?? "your session" } : undefined);
    if (["oral", "poster", "online"].includes(d.decision)) {
      const { data: publication } = await admin.from("abstract_publications").select("doi,slug,status").eq("abstract_id", a.id).eq("environment", "production").maybeSingle();
      if (publication?.doi) mail.body += `\n\n${publication.status === "published" ? "Publication DOI" : "Reserved DOI (not yet publicly registered)"}: ${publication.doi}`;
      if (publication?.status === "published") mail.body += `\nPublished abstract: ${landingUrl(publication.slug)}`;
    }
    mailFor.set(a.id, mail);
  }
  const items = targets.map((t) => ({ ...t, kind: t.d.decision, mail: mailFor.get(t.a.id)! }));
  const mails = groupByRecipient(items)
    .map((g) => ({ ...g, mail: mergeSections(g.items.map((it) => ({ abstractId: it.a.id, kind: it.kind, firstName: it.name, copy: it.copy, ...it.mail }))) }));
  const abstractCount = new Set(items.map((it) => it.a.id)).size;

  if (dryRun) {
    const byKind: Record<string, number> = {};
    const samples: Record<string, { subject: string; body: string }> = {};
    for (const g of mails) {
      for (const it of g.items) byKind[it.kind] = (byKind[it.kind] ?? 0) + 1;
      const key = g.items.length > 1 ? "merged" : g.items[0].copy ? `copy of ${g.items[0].kind}` : g.items[0].kind;
      samples[key] ??= g.mail;
    }
    const shown = new Set<string>();
    return json({ canSend, skippedOwn, abstracts: abstractCount, recipients: mails.length, emails: mails.length, merged: mails.filter((g) => g.items.length > 1).length, remaining: remainingBudget(await sentLast24h(admin), "bulk"), byKind, samples, pending, nominees: items.filter((it) => nominees.has(it.a.id) && !shown.has(it.a.id) && shown.add(it.a.id)).map((it) => ({ abstractId: it.a.id, title: it.a.title, session: it.a.topic?.name, tied: nominees.get(it.a.id)!.tied, subject: it.mail.subject, body: it.mail.body })) });
  }

  let sent = 0, failed = 0, skipped = 0, quota = false;
  let budget = remainingBudget(await sentLast24h(admin), "bulk");
  for (const g of mails) {
    if (budget < 1 || quota) { skipped++; continue; }
    const r = await fetch(`${GATEWAY_URL}/emails`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${lovKey}`, "X-Connection-Api-Key": resendKey },
      body: JSON.stringify({ from: FROM_ADDRESS, reply_to: emailReplyTo(), to: [g.to], subject: g.mail.subject, html: html(g.mail.body) }),
    });
    const err = r.ok ? null : `[${r.status}] ${(await r.text()).slice(0, 300)}`;
    if (r.status === 429) {
      // The email service refused for quota reasons: keep everything pending and try again later.
      quota = true; skipped++;
      console.error("Decision email refused for quota:", err);
      await admin.from("email_log").insert({ sent_by: uid, abstract_id: null, recipient_email: g.to, subject: g.mail.subject, kind: "decision", status: "failed", error: err });
      continue;
    }
    budget--;
    if (r.ok) sent++; else { failed++; console.error("Decision email failed:", err); }
    for (const it of g.items) {
      await admin.from("email_log").insert({ sent_by: uid, abstract_id: it.a.id, recipient_email: g.to, subject: g.mail.subject, kind: "decision", status: r.ok ? "sent" : "failed", error: err });
      if (r.ok && !it.d.emailed_at) {
        it.d.emailed_at = new Date().toISOString();
        await admin.from("abstract_decisions").update({ emailed_at: it.d.emailed_at }).eq("abstract_id", it.a.id);
        const { error: sErr } = await admin.from("abstracts").update({ status: STATUS[it.d.decision] }).eq("id", it.a.id);
        if (sErr) console.error("Status update failed:", it.a.id, sErr.message);
      }
    }
    await new Promise((res) => setTimeout(res, 600));
  }
  return json({ sent, failed, skipped, quota, skippedOwn, remaining: budget, abstracts: abstractCount, emails: mails.length });
}
