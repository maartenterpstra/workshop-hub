import { awardNominees } from "@/lib/awardNominees";
import { suggestionFor } from "@/lib/onlineSuggestion";
import { DECISION_LABEL, isAcceptedDecision, type AcceptedDecision, type Decision } from "@/lib/decisionFormats";
import { DecisionResponsePanel, type DecisionResponse } from "@/components/DecisionResponsePanel";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { reassignSession, type SessionAssignment } from "@/lib/sessionReassignment";
import { useCallback, useEffect, useMemo, useState } from "react";
import { FunctionsHttpError } from "@supabase/supabase-js";
import { ArrowDown, ArrowUp, CalendarCheck, Lock, LockOpen, Mail, Send, Sparkles, Loader2, Award } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import PublicationPanel from "./PublicationPanel";
import { isOwnAbstract, isRlsRefusal } from "@/lib/ownAbstract";
import { groupBySession } from "@/lib/groupBySession";
import { proposeSchedule, retime, sessionsFor, countTalks, timetableProblems, canPublish, PAPERS_PER_SESSION, MAX_PAPERS_PER_SESSION, PAPER_SLOT_MIN, type Slot } from "@/lib/proposeSchedule";

export interface WorkflowAbstract {
  id: string; title: string; topic: string | null; avgScore: number | null; status: string; firstAuthor: string; reviewCount: number;
}
interface DecisionRow {
  abstract_id: string; decision: Decision; note: string | null; confirmed_at: string | null;
  emailed_at: string | null;
}

const LABEL: Record<Decision, string> = { oral: "Accept (talk)", poster: "Accept (physical poster)", online: "Accept (online poster)", reject: "Reject" };
const selectCls = "h-9 rounded-md border border-input bg-background px-2 text-sm";

const errText = async (e: unknown) => (e instanceof FunctionsHttpError ? await e.context.text() : (e as Error)?.message ?? "Failed");

const SocDecisionsWorkflow = ({ abstracts }: { abstracts: WorkflowAbstract[] }) => {
  const { hasRole, user } = useAuth();
  const isAdmin = hasRole("admin");
  const active = useMemo(() => abstracts.filter((a) => a.status !== "withdrawn"), [abstracts]);
  const byId = useMemo(() => new Map(abstracts.map((a) => [a.id, a])), [abstracts]);

  const [decisions, setDecisions] = useState<Map<string, DecisionRow>>(new Map());
  const [slots, setSlots] = useState<Slot[]>([]);
  const [publishedAt, setPublishedAt] = useState<string | null>(null);
  const [threshold, setThreshold] = useState(3.5);
  const [onlineThreshold, setOnlineThreshold] = useState(3.0);
  const [responseClosesAt, setResponseClosesAt] = useState<string | null>(null);
  const [responses, setResponses] = useState<Map<string, DecisionResponse>>(new Map());
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState<any>(null);
  const [responseEdit, setResponseEdit] = useState<string | null>(null);
  const [topics, setTopics] = useState<{ id: string; name: string }[]>([]);
  const [topicOf, setTopicOf] = useState<Map<string, SessionAssignment>>(new Map());
  // Abstracts the signed-in admin submitted or is listed on: the other admin decides those.
  const [ownIds, setOwnIds] = useState<Set<string>>(new Set());
  const [numberOf, setNumberOf] = useState<Map<string, number | null>>(new Map());
  const topicName = (id: string | null) => topics.find((t) => t.id === id)?.name ?? null;
  const sessionOf = (a: WorkflowAbstract) => (topicOf.has(a.id) ? topicName(topicOf.get(a.id)!.topic_id) : a.topic);
  useEffect(() => {
    supabase.from("topics").select("id, name").order("display_order").then(({ data }) => setTopics(data ?? []));
    supabase.from("abstracts").select("id, abstract_number, submitted_by, topic_id, original_topic_id, second_topic_id, authors:abstract_authors(email)").then(({ data }) => {
      setTopicOf(new Map((data ?? []).map((r) => [r.id, { topic_id: r.topic_id, original_topic_id: r.original_topic_id, second_topic_id: r.second_topic_id }])));
      setNumberOf(new Map((data ?? []).map((r) => [r.id, r.abstract_number])));
      // A super admin is exempt from the own-abstract rule (private.is_super_admin).
      supabase.rpc("is_super_admin").then(({ data: sudo }) =>
        setOwnIds(sudo ? new Set() : new Set((data ?? []).filter((r) => isOwnAbstract(r as any, user?.id, user?.email)).map((r) => r.id))));
    });
  }, [user?.id, user?.email]);
  const OWN_MSG = "You are an author of this abstract; the other admin must decide it.";
  const label = (id: string) => (numberOf.get(id) != null ? `#${numberOf.get(id)}` : "an unnumbered abstract");
  const waiting = active.filter((a) => ownIds.has(a.id) && !decisions.get(a.id)?.confirmed_at);
  const changeSession = async (id: string, topicId: string) => {
    const cur = topicOf.get(id);
    if (!cur || cur.topic_id === topicId) return;
    const next = reassignSession(cur, topicId);
    const { error } = await supabase.from("abstracts").update(next).eq("id", id);
    if (error) return toast.error(error.message);
    setTopicOf((m) => new Map(m).set(id, next));
    toast.success("Session updated; the decision is unchanged.");
  };

  const load = useCallback(async () => {
    const [{ data: d }, { data: s }, { data: c }, { data: r }] = await Promise.all([
      supabase.from("abstract_decisions").select("*"),
      supabase.from("schedule_slots").select("*"),
      supabase.from("app_config").select("schedule_published_at, online_score_threshold, online_poster_score_threshold, author_response_closes_at").eq("id", true).maybeSingle(),
      supabase.from("abstract_decision_responses").select("abstract_id, attendance, publication_consent, original_decision, responded_at"),
    ]);
    setDecisions(new Map((d ?? []).map((r: any) => [r.abstract_id, r as DecisionRow])));
    setSlots((s ?? []).map((r: any) => ({ abstractId: r.abstract_id, sessionId: r.session_id, kind: r.kind, position: r.position, startTime: r.start_time, endTime: r.end_time })));
    setPublishedAt((c as any)?.schedule_published_at ?? null);
    if ((c as any)?.online_score_threshold != null) setThreshold(Number((c as any).online_score_threshold));
    if ((c as any)?.online_poster_score_threshold != null) setOnlineThreshold(Number((c as any).online_poster_score_threshold));
    setResponseClosesAt((c as any)?.author_response_closes_at ?? null);
    setResponses(new Map((r ?? []).map((x: any) => [x.abstract_id, x as DecisionResponse])));
  }, []);
  useEffect(() => { load(); }, [load]);
  // Decision emails still waiting (unsent decisions and copies for submitters/presenters), from the same rule the sender uses.
  const [mailStatus, setMailStatus] = useState<{ emails: number; abstracts: number; pending: { to: string; abstracts: number[] }[]; lastFailed: { sent_at: string; error: string | null } | null; lastSentAt: string | null } | null>(null);
  const loadMailStatus = useCallback(async () => {
    if (!isAdmin) return;
    const { data, error } = await supabase.functions.invoke("send-author-email", { body: { mode: "decision", status: true } });
    if (!error && data) setMailStatus(data);
  }, [isAdmin]);
  useEffect(() => { loadMailStatus(); }, [loadMailStatus]);

  type ReminderStatus = {
    emails: number; abstracts: number; unanswered: number; suppressed: number;
    pending: { to: string; abstracts: number[] }[];
    lastFailed: { sent_at: string; error: string | null } | null;
    lastSentAt: string | null;
  };
  const [reminderStatus, setReminderStatus] = useState<ReminderStatus | null>(null);
  const [reminderPreview, setReminderPreview] = useState<any>(null);
  const [reminderBusy, setReminderBusy] = useState(false);
  const loadReminderStatus = useCallback(async () => {
    if (!isAdmin) return;
    const { data, error } = await supabase.functions.invoke("send-author-email", { body: { mode: "response-reminder", status: true } });
    if (!error && data) setReminderStatus(data);
  }, [isAdmin]);
  useEffect(() => { loadReminderStatus(); }, [loadReminderStatus]);

  const nominees = useMemo(() => awardNominees(active.map((a) => ({
    id: a.id, session: sessionOf(a), score: a.avgScore,
    decision: decisions.get(a.id)?.decision, status: a.status,
  }))), [active, decisions, topicOf, topics]);

  const allDecided = active.length > 0 && active.every((a) => decisions.has(a.id));
  const responseSummary = useMemo(() => {
    const accepted = active.filter((a) => decisions.get(a.id)?.decision && decisions.get(a.id)?.decision !== "reject" && decisions.get(a.id)?.emailed_at);
    const answered = accepted.filter((a) => responses.has(a.id)).length;
    const convertedTalks = accepted.filter((a) => decisions.get(a.id)?.decision === "online" && responses.get(a.id)?.original_decision === "oral").length;
    return { accepted: accepted.length, answered, pending: accepted.length - answered, convertedTalks };
  }, [active, decisions, responses]);
  const allConfirmed = allDecided && active.every((a) => decisions.get(a.id)?.confirmed_at);

  // ---- Step 1: decisions ----
  const saveDecision = async (id: string, patch: Partial<DecisionRow>) => {
    if (ownIds.has(id)) return toast.error(OWN_MSG);
    const cur = decisions.get(id);
    const row = { abstract_id: id, decision: patch.decision ?? cur?.decision ?? "oral", note: patch.note !== undefined ? patch.note : cur?.note ?? null };
    const { error } = await supabase.from("abstract_decisions").upsert(row);
    if (error) return toast.error(isRlsRefusal(error) ? OWN_MSG : error.message);
    setDecisions((m) => new Map(m).set(id, { ...(cur ?? { confirmed_at: null, emailed_at: null }), ...row } as DecisionRow));
  };

  const confirmAll = async () => {
    setBusy(true);
    const now = new Date().toISOString();
    let confirmed = 0;
    let failed = false;
    const left: string[] = [];
    for (const a of active) {
      const d = decisions.get(a.id);
      if (!d || d.confirmed_at) continue;
      if (ownIds.has(a.id)) { left.push(label(a.id)); continue; }
      const { data, error } = await supabase.from("abstract_decisions").update({
        confirmed_at: now,
      }).eq("abstract_id", a.id).select("abstract_id");
      if (error) { toast.error(error.message); failed = true; break; }
      // The database silently skips rows this admin may not change.
      if (data?.length) confirmed += 1; else left.push(label(a.id));
    }
    setBusy(false);
    if (!failed) {
      if (left.length) toast.warning(`${confirmed} decisions confirmed. ${left.length} left for the other admin: ${left.join(", ")}.`);
      else toast.success(`${confirmed} decisions confirmed and locked.`);
    }
    load();
  };

  const unlockAll = async () => {
    setBusy(true);
    const { error } = await supabase.from("abstract_decisions").update({ confirmed_at: null }).not("confirmed_at", "is", null);
    setBusy(false);
    if (error) toast.error(error.message); else { toast.success("Decisions unlocked."); load(); }
  };

  // ---- Step 2: schedule ----
  const propose = () => {
    const cands = active.flatMap((a) => {
      const d = decisions.get(a.id);
      return d?.confirmed_at && d.decision === "oral"
        ? [{ abstractId: a.id, topic: sessionOf(a), score: a.avgScore, decision: "oral" as const }] : [];
    });
    setSlots(proposeSchedule(cands));
    toast.info("Schedule proposed — review it, then save.");
  };
  const move = (id: string, patch: Partial<Slot>) =>
    setSlots((ss) => retime(ss.map((s) => (s.abstractId === id ? { ...s, ...patch, position: patch.position ?? (patch.sessionId ? 999 : s.position) } : s))));
  const shift = (s: Slot, dir: -1 | 1) => {
    const peers = slots.filter((x) => x.sessionId === s.sessionId).sort((a, b) => a.position - b.position);
    const other = peers.find((x) => x.position === s.position + dir);
    if (!other) return;
    setSlots((ss) => retime(ss.map((x) => x.abstractId === s.abstractId ? { ...x, position: other.position } : x.abstractId === other.abstractId ? { ...x, position: s.position } : x)));
  };
  const saveSchedule = async () => {
    setBusy(true);
    const ids = slots.map((s) => s.abstractId);
    const del = supabase.from("schedule_slots").delete();
    const { error: dErr } = ids.length ? await del.not("abstract_id", "in", `(${ids.join(",")})`) : await del.neq("session_id", "");
    const { error } = slots.length ? await supabase.from("schedule_slots").upsert(slots.map((s) => ({
      abstract_id: s.abstractId, session_id: s.sessionId, kind: s.kind, position: s.position,
      start_time: s.startTime, end_time: s.endTime, updated_at: new Date().toISOString(),
    }))) : { error: null };
    setBusy(false);
    if (dErr || error) toast.error((dErr || error)!.message); else toast.success("Schedule saved.");
  };
  const setPublished = async (on: boolean) => {
    if (on) await saveSchedule();
    const { error } = await supabase.from("app_config").update({ schedule_published_at: on ? new Date().toISOString() : null }).eq("id", true);
    if (error) return toast.error(error.message);
    setPublishedAt(on ? new Date().toISOString() : null);
    toast.success(on ? "Schedule published on the Program page." : "Schedule hidden from the website.");
  };

  // ---- Step 3: emails ----
  const runEmails = async (dryRun: boolean) => {
    setBusy(true);
    const { data, error } = await supabase.functions.invoke("send-author-email", { body: { mode: "decision", dryRun } });
    setBusy(false);
    if (error) return toast.error(await errText(error));
    if (dryRun) setPreview(data);
    else { setPreview(null); toast.success(`Sent ${data.sent} emails${data.failed ? `, ${data.failed} failed` : ""}${data.skipped ? `. ${data.skipped} abstracts held back by the daily limit — they are sent automatically within the hour once the limit allows` : ""}.`); load(); loadMailStatus(); }
  };

  const runReminders = async (dryRun: boolean) => {
    setReminderBusy(true);
    const { data, error } = await supabase.functions.invoke("send-author-email", { body: { mode: "response-reminder", dryRun } });
    setReminderBusy(false);
    if (error) return toast.error(await errText(error));
    if (dryRun) { setReminderPreview(data); return; }
    setReminderPreview(null);
    toast.success(data.emails === 0
      ? "No participation reminders to send."
      : `Sent ${data.sent} participation reminder${data.sent === 1 ? "" : "s"}${data.failed ? `, ${data.failed} failed` : ""}${data.skipped ? `. ${data.skipped} held back by the daily limit` : ""}.`);
    load();
    loadReminderStatus();
  };

  const talkCounts = useMemo(() => countTalks(slots), [slots]);
  const sessions = useMemo(() => sessionsFor(talkCounts), [talkCounts]);
  const problems = timetableProblems(talkCounts);
  const unsent = active.filter((a) => decisions.get(a.id)?.confirmed_at && !decisions.get(a.id)?.emailed_at).length;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2"><CalendarCheck className="h-5 w-5 text-primary" />Decisions, schedule & notifications</CardTitle>
        <CardDescription>1) Record talk, physical-poster, online-poster and rejection drafts · 2) Confirm · 3) Propose and publish the talk schedule · 4) Preview and send decision emails.</CardDescription>
        <div className="mt-2 flex flex-wrap gap-4">
          <label className="flex items-center gap-2 text-sm">Physical poster threshold (average score)
            <Input aria-label="Physical poster threshold" type="number" step="0.1" min="1" max="5" className="h-8 w-20" disabled={!isAdmin} key={threshold} defaultValue={threshold}
              onBlur={async (e) => { const v = Number(e.target.value); if (!(v >= 1 && v <= 5) || v === threshold) return;
                const { error } = await supabase.from("app_config").update({ online_score_threshold: v }).eq("id", true);
                if (error) return toast.error(error.message); setThreshold(v); toast.success("Physical poster threshold saved."); }} />
          </label>
          <label className="flex items-center gap-2 text-sm">Online poster threshold (average score)
            <Input aria-label="Online poster threshold" type="number" step="0.1" min="1" max="5" className="h-8 w-20" disabled={!isAdmin} key={onlineThreshold} defaultValue={onlineThreshold}
              onBlur={async (e) => { const v = Number(e.target.value); if (!(v >= 1 && v <= 5) || v === onlineThreshold) return;
                const { error } = await supabase.from("app_config").update({ online_poster_score_threshold: v }).eq("id", true);
                if (error) return toast.error(error.message); setOnlineThreshold(v); toast.success("Online poster threshold saved."); }} />
          </label>
        </div>
      </CardHeader>
      <CardContent>
        <Tabs defaultValue="decisions">
          <TabsList className="flex-wrap h-auto">
            <TabsTrigger value="decisions">Decisions</TabsTrigger>
            <TabsTrigger value="schedule" disabled={!allConfirmed}>Schedule</TabsTrigger>
            <TabsTrigger value="emails" disabled={!allConfirmed}>Emails</TabsTrigger>
            {isAdmin && <TabsTrigger value="publications">DOIs & publication</TabsTrigger>}
          </TabsList>

          <TabsContent value="decisions" className="space-y-4">
            <p className="text-sm text-muted-foreground">Outstanding Presentation Award: highest-scoring accepted talk per session; audience votes during the workshop. Exact ties are joint nominees. Tags are prospective until decisions are confirmed.</p>
            {responseSummary.accepted > 0 && (
              <div className="flex flex-wrap gap-2 rounded-md border border-border bg-muted/30 p-3 text-sm" role="status">
                <Badge variant="secondary">{responseSummary.answered} responses received</Badge>
                <Badge variant={responseSummary.pending ? "outline" : "secondary"}>{responseSummary.pending} pending</Badge>
                <span className="text-muted-foreground">Attendance and abstract-only CC BY 4.0 permission · deadline 15 January 2027, 23:59 Amsterdam time</span>
                {responseSummary.convertedTalks > 0 && <Badge variant="destructive">{responseSummary.convertedTalks} talk{responseSummary.convertedTalks === 1 ? "" : "s"} converted online — retime the programme</Badge>}
                {isAdmin && responseSummary.pending > 0 && (
                  <Button size="sm" variant="outline" onClick={() => runReminders(true)} disabled={reminderBusy} data-testid="preview-participation-reminders">
                    {reminderBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Mail className="h-4 w-4" />}Preview participation reminders
                  </Button>
                )}
                {isAdmin && reminderStatus && (
                  <span className="w-full text-xs text-muted-foreground" data-testid="participation-reminder-status">
                    {reminderStatus.lastSentAt ? `Last reminder sent ${new Date(reminderStatus.lastSentAt).toLocaleString("en-GB", { timeZone: "Europe/Amsterdam" })}.` : "No participation reminder sent yet."}
                    {reminderStatus.suppressed > 0 ? ` ${reminderStatus.suppressed} recipient${reminderStatus.suppressed === 1 ? "" : "s"} already reminded in the last 24 hours.` : ""}
                    {reminderStatus.lastFailed && (!reminderStatus.lastSentAt || reminderStatus.lastFailed.sent_at > reminderStatus.lastSentAt) ? ` Last attempt ${new Date(reminderStatus.lastFailed.sent_at).toLocaleString("en-GB", { timeZone: "Europe/Amsterdam" })} was refused by the email service.` : ""}
                  </span>
                )}
              </div>
            )}
            {isAdmin && waiting.length > 0 && (
              <p className="rounded-md border border-secondary/40 bg-secondary/10 px-3 py-2 text-sm" data-testid="own-abstracts-note">
                {waiting.length} abstract{waiting.length === 1 ? "" : "s"} where you are an author wait{waiting.length === 1 ? "s" : ""} for the other admin: {waiting.map((a) => label(a.id)).join(", ")}.
              </p>
            )}
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="text-left text-muted-foreground">
                  <tr><th className="py-2 pr-2">Abstract</th><th className="pr-2">Session</th><th className="pr-2">Avg</th><th className="pr-2">Decision</th><th className="pr-2">Note to authors</th><th>Author response</th></tr>
                </thead>
                <tbody>
                  {groupBySession(active, (a) => topicOf.get(a.id)?.topic_id, topics.map((t) => t.id)).map((g) => {
                    const ds = g.items.map((a) => decisions.get(a.id)?.decision);
                    const talks = ds.filter((x) => x === "oral").length;
                    return [
                      <tr key={`h-${g.sessionId ?? "none"}`} className="bg-muted/60">
                        <td colSpan={6} className="py-2 px-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-semibold">{g.sessionId ? topicName(g.sessionId) : "No session"}</span>
                            <span className="text-xs text-muted-foreground">{g.items.length} abstracts</span>
                            <Badge variant={talks > MAX_PAPERS_PER_SESSION ? "destructive" : talks > PAPERS_PER_SESSION ? "secondary" : "outline"}>{talks} talks</Badge>
                            <Badge variant="outline">{ds.filter((x) => x === "poster").length} physical posters</Badge>
                            <Badge variant="outline">{ds.filter((x) => x === "online").length} online posters</Badge>
                            <Badge variant="outline">{ds.filter((x) => x === "reject").length} rejected</Badge>
                            <Badge variant="outline">{ds.filter((x) => !x).length} undecided</Badge>
                            {talks === MAX_PAPERS_PER_SESSION && <span className="text-xs text-secondary">{talks} talks: session extended by {PAPER_SLOT_MIN} min</span>}
                            {talks > MAX_PAPERS_PER_SESSION && <span className="text-xs text-destructive">More than {MAX_PAPERS_PER_SESSION} talks</span>}
                          </div>
                        </td>
                      </tr>,
                      ...g.items.map((a, i) => {
                    const d = decisions.get(a.id);
                    const response = responses.get(a.id);
                    const responseOverdue = Boolean(d?.emailed_at && d.decision !== "reject" && !response && responseClosesAt && new Date(responseClosesAt).getTime() < Date.now());
                    const locked = Boolean(d?.confirmed_at);
                    const own = isAdmin && ownIds.has(a.id);
                    return (
                      <tr key={a.id} className={`align-top ${i === PAPERS_PER_SESSION ? "border-t-2 border-dashed border-secondary" : "border-t border-border"}`}>
                        <td className="py-2 pr-2">
                          <div className="font-medium"><span className="mr-1 text-muted-foreground">#{i + 1}</span>{a.title}
                            {i < PAPERS_PER_SESSION && <Badge variant="secondary" className="ml-2 text-[10px]">Top {PAPERS_PER_SESSION}</Badge>}</div>
                          {nominees.has(a.id) && <Badge variant="outline" className="mt-1 gap-1 border-secondary text-secondary" data-testid="award-nominee">
                            <Award className="h-3 w-3 shrink-0" aria-hidden="true" />Outstanding presentation nominee{nominees.get(a.id)!.tied ? " (joint)" : ""}
                          </Badge>}
                          <div className="text-xs text-muted-foreground">{a.firstAuthor} · {a.reviewCount} reviews</div>
                          {own && <Badge variant="outline" className="mt-1 border-secondary text-secondary">Your abstract: decided by the other admin</Badge>}
                        </td>
                        <td className="py-2 pr-2">
                          <select className={`${selectCls} max-w-[14rem]`} aria-label="Session"
                            value={topicOf.get(a.id)?.topic_id ?? ""} onChange={(e) => changeSession(a.id, e.target.value)}>
                            <option value="" disabled>No session</option>
                            {topics.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
                          </select>
                          {topicOf.get(a.id)?.original_topic_id && (
                            <div className="mt-1 text-xs text-secondary">Moved from {topicName(topicOf.get(a.id)!.original_topic_id)}</div>
                          )}
                        </td>
                        <td className="py-2 pr-2 font-semibold">{a.avgScore?.toFixed(2) ?? "—"}</td>
                        <td className="py-2 pr-2">
                          <select className={selectCls} disabled={locked || !isAdmin || own} aria-label="Decision" value={d?.decision ?? ""}
                            onChange={(e) => saveDecision(a.id, { decision: e.target.value as Decision })}>
                            <option value="" disabled>Choose…</option>
                            {(Object.keys(LABEL) as Decision[]).map((k) => <option key={k} value={k}>{LABEL[k]}</option>)}
                          </select>
                          {d?.emailed_at && <Badge variant="outline" className="ml-1 mt-1">emailed</Badge>}
                          {d?.decision === "online" && <span className="mt-1 block text-xs text-muted-foreground">No physical space; discussion PCs available during breaks.</span>}
                          {!locked && isAdmin && !own && suggestionFor(a.avgScore, d?.decision, threshold, onlineThreshold) && (
                            <button type="button" className="mt-1 block text-xs text-secondary hover:underline" onClick={() => { const suggestion = suggestionFor(a.avgScore, d?.decision, threshold, onlineThreshold); if (suggestion) saveDecision(a.id, { decision: suggestion }); }}>
                              Suggested: {DECISION_LABEL[suggestionFor(a.avgScore, d?.decision, threshold, onlineThreshold)!]} · apply
                            </button>)}
                          {responses.get(a.id)?.original_decision !== d?.decision && responses.has(a.id) && (
                            <span className="mt-1 block text-xs text-secondary">Originally {DECISION_LABEL[responses.get(a.id)!.original_decision]}; converted after the author’s attendance response.</span>
                          )}
                        </td>
                        <td className="py-2 pr-2">
                          <Input disabled={locked || !d || !isAdmin || own} defaultValue={d?.note ?? ""} placeholder="Optional"
                            onBlur={(e) => d && e.target.value !== (d.note ?? "") && saveDecision(a.id, { note: e.target.value || null })} />
                        </td>
                        <td className="py-2 text-xs">
                          {d?.decision === "reject" ? <span className="text-muted-foreground">Not required</span> : response ? (
                            <div className="space-y-1"><Badge variant={response.attendance === "attending" ? "secondary" : "outline"}>{response.attendance === "attending" ? "Attending" : "Not attending"}</Badge><p className="text-muted-foreground">Abstract CC BY permission recorded</p></div>
                          ) : responseOverdue ? <Badge variant="destructive">Response overdue</Badge> : <span className="text-muted-foreground">{d?.emailed_at ? "No response yet" : "Available after email"}</span>}
                          {isAdmin && d?.emailed_at && isAcceptedDecision(d.decision) && <Button size="sm" variant="ghost" className="mt-1 h-7 px-1 text-xs" onClick={() => setResponseEdit(a.id)}>{response ? "Correct response" : "Record response"}</Button>}
                        </td>
                      </tr>
                    );
                      }),
                    ];
                  })}
                </tbody>
              </table>
            </div>
            <div className="flex flex-wrap gap-2 text-xs">
              {topics.map((t) => {
                const n = active.filter((a) => topicOf.get(a.id)?.topic_id === t.id && decisions.get(a.id)?.decision === "oral").length;
                return <Badge key={t.id} variant={n > MAX_PAPERS_PER_SESSION ? "destructive" : n > PAPERS_PER_SESSION ? "secondary" : "outline"}>{t.name}: {n} accepted</Badge>;
              })}
            </div>
            <div className="flex flex-wrap items-end gap-3">
              {!allConfirmed && (
                <>
                  <Button onClick={confirmAll} disabled={!isAdmin || !allDecided || busy}><Lock className="h-4 w-4" />Confirm all decisions</Button>
                  {!isAdmin && <span className="text-sm text-muted-foreground">Only admins set and confirm decisions.</span>}
                  {!allDecided && <span className="text-sm text-muted-foreground">Every active abstract needs a decision first.</span>}
                </>
              )}
              {allConfirmed && <Badge className="h-7">All decisions confirmed</Badge>}
              {isAdmin && [...decisions.values()].some((d) => d.confirmed_at) && (
                <Button variant="outline" onClick={unlockAll} disabled={busy}><LockOpen className="h-4 w-4" />Unlock (admin)</Button>
              )}
            </div>
          </TabsContent>

          <TabsContent value="schedule" className="space-y-4">
            {responseSummary.convertedTalks > 0 && <p className="rounded-md border border-destructive/40 bg-destructive/5 p-3 text-sm text-destructive">{responseSummary.convertedTalks} talk{responseSummary.convertedTalks === 1 ? " was" : "s were"} converted to online posters after non-attendance. Propose, save and republish the timetable to close the gaps.</p>}
            <div className="flex flex-wrap gap-2 items-center">
              <Button variant="outline" onClick={propose}><Sparkles className="h-4 w-4" />Propose schedule</Button>
              <Button variant="outline" onClick={saveSchedule} disabled={busy}>Save</Button>
              {isAdmin ? (
                publishedAt
                  ? <Button variant="outline" onClick={() => setPublished(false)}>Hide from website</Button>
                  : <Button onClick={() => setPublished(true)} disabled={!canPublish(slots)}>Publish schedule</Button>
              ) : <span className="text-sm text-muted-foreground">An admin publishes the schedule.</span>}
              {publishedAt && <Badge>Live on the Program page</Badge>}
            </div>
            {problems.map((p) => <p key={p} className="text-sm text-destructive">{p} Change a decision or move a talk before publishing.</p>)}
            <div className="grid md:grid-cols-2 gap-4">
              {sessions.map((s) => {
                const inS = slots.filter((x) => x.sessionId === s.id);
                return (
                  <div key={s.id} className="rounded-lg border border-border p-3">
                    <div className="font-semibold text-primary text-sm mb-2"><span className="font-mono mr-1">{s.id}</span>{s.title} <span className="text-muted-foreground font-normal">· {s.time}</span></div>
                    <div className="mb-2">
                      {inS.sort((a, b) => a.position - b.position).map((x) => (
                        <div key={x.abstractId} className="flex items-center gap-2 py-1 text-sm border-t border-border first:border-0">
                          <span className={`font-mono text-xs w-20 shrink-0 ${x.overCapacity ? "text-destructive font-semibold" : "text-muted-foreground"}`}>{x.startTime ? `${x.startTime}–${x.endTime}` : "over capacity"}</span>
                          <span className="min-w-0 flex-1 truncate" title={byId.get(x.abstractId)?.title}>{byId.get(x.abstractId)?.title}</span>
                          <span className="text-xs font-semibold">{byId.get(x.abstractId)?.avgScore?.toFixed(2) ?? "—"}</span>
                          <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => shift(x, -1)} aria-label="Move up"><ArrowUp className="h-3 w-3" /></Button>
                          <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => shift(x, 1)} aria-label="Move down"><ArrowDown className="h-3 w-3" /></Button>
                          <select className={`${selectCls} h-7 text-xs`} value={x.sessionId} onChange={(e) => move(x.abstractId, { sessionId: e.target.value })} aria-label="Session">
                            {sessions.map((o) => <option key={o.id} value={o.id}>{o.id}</option>)}
                          </select>
                        </div>
                      ))}
                      {inS.length === MAX_PAPERS_PER_SESSION && (
                        <p className="text-xs text-secondary">Sixth talk: this session runs {PAPER_SLOT_MIN} min longer and later items that day start {PAPER_SLOT_MIN} min later.</p>
                      )}
                      {inS.length > MAX_PAPERS_PER_SESSION && (
                        <p className="text-xs text-destructive">More than {MAX_PAPERS_PER_SESSION} talks — move the extra talk to another session or change its decision before publishing.</p>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </TabsContent>

          <TabsContent value="emails" className="space-y-3">
            <p className="text-sm text-muted-foreground">
              The first author, the submitter and the presenting author each get the decision, average scores and anonymous feedback once, merged into one email across their abstracts. Every acceptance includes the 15 January response request, abstract-only CC BY 4.0 permission and the phiRO VSI invitation. Save the talk schedule first.
              {" "}{unsent} abstract{unsent === 1 ? "" : "s"} not yet emailed.
            </p>
            {isAdmin && mailStatus && (
              <div className="rounded-md border p-3 text-sm" data-testid="decision-mail-status">
                <p className="font-medium">
                  {mailStatus.emails === 0 ? "No decision emails are waiting." : `${mailStatus.emails} decision email${mailStatus.emails === 1 ? "" : "s"} waiting, for ${mailStatus.abstracts} abstract${mailStatus.abstracts === 1 ? "" : "s"}.`}
                </p>
                {mailStatus.emails > 0 && <p className="text-muted-foreground">They are sent automatically every hour as soon as the email quota allows; nobody receives the same decision twice.</p>}
                {mailStatus.pending.length > 0 && (
                  <ul className="mt-2 max-h-40 overflow-auto text-xs text-muted-foreground">
                    {mailStatus.pending.map((p) => <li key={p.to}>{p.to} — abstract{p.abstracts.length === 1 ? "" : "s"} {p.abstracts.map((n) => `#${n}`).join(", ")}</li>)}
                  </ul>
                )}
                <p className="mt-2 text-xs text-muted-foreground">
                  {mailStatus.lastSentAt ? `Last decision email sent ${new Date(mailStatus.lastSentAt).toLocaleString("en-GB", { timeZone: "Europe/Amsterdam" })}.` : "No decision email sent yet."}
                  {mailStatus.emails > 0 && mailStatus.lastFailed && (!mailStatus.lastSentAt || mailStatus.lastFailed.sent_at > mailStatus.lastSentAt) ? ` Last attempt ${new Date(mailStatus.lastFailed.sent_at).toLocaleString("en-GB", { timeZone: "Europe/Amsterdam" })} was refused by the email service.` : ""}
                </p>
              </div>
            )}
            {isAdmin ? (
              <Button onClick={() => runEmails(true)} disabled={busy || (unsent === 0 && !mailStatus?.emails)}>
                {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Mail className="h-4 w-4" />}Preview decision emails
              </Button>
            ) : <p className="text-sm">An admin sends the decision emails.</p>}
          </TabsContent>
          {isAdmin && <TabsContent value="publications"><PublicationPanel /></TabsContent>}
        </Tabs>
      </CardContent>

      <Dialog open={Boolean(responseEdit)} onOpenChange={(open) => !open && setResponseEdit(null)}>
        <DialogContent className="max-w-2xl">
          <DialogHeader><DialogTitle>Record or correct the author response</DialogTitle><DialogDescription>Use this for a response received from the author or an agreed correction. The same attendance and publication rules apply.</DialogDescription></DialogHeader>
          {responseEdit && isAcceptedDecision(decisions.get(responseEdit)?.decision) && (
            <DecisionResponsePanel abstractId={responseEdit} decision={decisions.get(responseEdit)!.decision as AcceptedDecision}
              response={responses.get(responseEdit)} closesAt={responseClosesAt} allowClosed
              onSaved={() => { setResponseEdit(null); load(); loadReminderStatus(); }} />
          )}
        </DialogContent>
      </Dialog>

      <AlertDialog open={Boolean(reminderPreview)} onOpenChange={(o) => !o && setReminderPreview(null)}>
        <AlertDialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
          <AlertDialogHeader>
            <AlertDialogTitle>
              {reminderPreview?.emails > 0
                ? `Send ${reminderPreview.emails} participation reminder${reminderPreview.emails === 1 ? "" : "s"} for ${reminderPreview.abstracts} abstract${reminderPreview.abstracts === 1 ? "" : "s"}?`
                : "No participation reminders to send"}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {reminderPreview?.unanswered ?? 0} accepted abstract{(reminderPreview?.unanswered ?? 0) === 1 ? "" : "s"} still have no response. {reminderPreview?.suppressed > 0 ? `${reminderPreview.suppressed} recipient${reminderPreview.suppressed === 1 ? "" : "s"} already reminded in the last 24 hours will be skipped. ` : ""}
              {reminderPreview?.remaining ?? 0} emails left today. Only unanswered accepted abstracts are included; a response of either “attending” or “not attending” stops reminders.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div className="space-y-3">
            {reminderPreview?.pending?.length > 0 && (
              <div className="rounded-md border border-border p-3 text-sm">
                <h3 className="font-semibold">Recipients</h3>
                <ul className="mt-2 max-h-40 overflow-auto text-xs text-muted-foreground">
                  {reminderPreview.pending.map((p: { to: string; abstracts: number[] }) => (
                    <li key={p.to}>{p.to} — abstract{p.abstracts.length === 1 ? "" : "s"} {p.abstracts.map((n) => `#${n}`).join(", ")}</li>
                  ))}
                </ul>
              </div>
            )}
            {reminderPreview?.sample && (
              <div className="rounded-md border border-border p-3 text-sm" data-testid="participation-reminder-sample">
                <div className="font-semibold">{reminderPreview.sample.subject}</div>
                <pre className="mt-2 whitespace-pre-wrap font-sans text-muted-foreground">{reminderPreview.sample.body}</pre>
              </div>
            )}
            {!reminderPreview?.sample && <p className="text-sm text-muted-foreground">Everyone eligible has already received a reminder in the last 24 hours, or no eligible abstract is waiting.</p>}
          </div>
          <AlertDialogFooter>
            <AlertDialogCancel>Close</AlertDialogCancel>
            <AlertDialogAction disabled={reminderBusy || !reminderPreview?.canSend || (reminderPreview?.remaining ?? 0) < 1} onClick={() => runReminders(false)}>
              <Send className="h-4 w-4" />Confirm and send
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={Boolean(preview)} onOpenChange={(o) => !o && setPreview(null)}>
        <AlertDialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
          <AlertDialogHeader>
            <AlertDialogTitle>Send {preview?.emails} emails for {preview?.abstracts} abstracts{preview?.merged ? ` (${preview.merged} merged for authors with several abstracts)` : ""}?</AlertDialogTitle>
            <AlertDialogDescription>
              {preview?.canSend === false && "Sending opens after 15 December 2026, 12:00 Amsterdam time. "}{preview?.remaining} emails left today{preview && preview.emails > preview.remaining ? " — some abstracts will be held back until tomorrow" : ""}. 
              {Object.entries(preview?.byKind ?? {}).map(([k, n]) => `${LABEL[k as Decision] ?? k}: ${n}`).join(" · ")}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div className="space-y-3">
            {preview?.nominees?.length > 0 && (
              <div className="space-y-2">
                <h3 className="font-semibold">Outstanding Presentation Award notifications ({preview.nominees.length})</h3>
                {preview.nominees.map((nominee: any) => (
                  <details key={nominee.abstractId} className="rounded-md border border-secondary/40 p-3 text-sm">
                    <summary className="cursor-pointer font-medium">{nominee.title} · {nominee.session}{nominee.tied ? " (joint nominee)" : ""}</summary>
                    <pre className="mt-2 whitespace-pre-wrap font-sans text-muted-foreground">{nominee.body}</pre>
                  </details>
                ))}
              </div>
            )}
            {Object.entries(preview?.samples ?? {}).map(([k, m]: any) => (
              <div key={k} className="rounded-md border border-border p-3 text-sm">
                <div className="font-semibold">{m.subject}</div>
                <pre className="mt-2 whitespace-pre-wrap font-sans text-muted-foreground">{m.body}</pre>
              </div>
            ))}
          </div>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction disabled={preview?.canSend === false} onClick={() => runEmails(false)}><Send className="h-4 w-4" />Confirm and send</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Card>
  );
};

export default SocDecisionsWorkflow;
