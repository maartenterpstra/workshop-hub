import AbstractFigures from "@/components/AbstractFigures";
import { useEffect, useRef, useState } from "react";
import { mergeDraft, pickDraft, reviewState } from "@/lib/reviewDraft";
import ScoreInput from "@/components/ScoreInput";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Loader2, FileText } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useAppConfig } from "@/hooks/useAppConfig";
import { formatAmsterdam } from "@/lib/formatDate";
import { canCompleteReview } from "@/lib/lateReview";

interface Assignment {
  id: string;
  abstract: {
    id: string;
    title: string;
    background: string | null;
    methods: string | null;
    results: string | null;
    conclusion: string | null;
    file_path: string | null;
    abstract_number: number | null;
    figure_paths: string[] | null;
    topic: { name: string } | null;
  };
  existingReview?: ReviewRow;
}

interface ReviewRow {
  id?: string;
  score_technical: number | null;
  score_relevance: number | null;
  score_novelty: number | null;
  score_reproducibility: number | null;
  score_fit_session: number | null;
  recommendation: "accept_oral" | "accept_poster" | "reject" | "revise" | null; // poster blocked by DB constraint
  comments_for_authors: string | null;
  comments_for_soc: string | null;
  feedback_value: string | null;
  feedback_improve: string | null;
  feedback_tips: string | null;
}

const feedbackFields: { key: "feedback_value" | "feedback_improve" | "feedback_tips"; label: string; hint: string }[] = [
  { key: "feedback_value", label: "1. Where is the value?", hint: "What is the strongest part of this work?" },
  { key: "feedback_improve", label: "2. What could be done better to increase the impact?", hint: "Concrete, actionable suggestions." },
  { key: "feedback_tips", label: "3. Any tips?", hint: "E.g. references, analyses, or presentation advice." },
];

const emptyReview: ReviewRow = {
  score_technical: null,
  score_relevance: null,
  score_novelty: null,
  score_reproducibility: null,
  score_fit_session: null,
  recommendation: null,
  comments_for_authors: "",
  comments_for_soc: "",
  feedback_value: "",
  feedback_improve: "",
  feedback_tips: "",
};

const scoreFields: { key: keyof ReviewRow; label: string }[] = [
  { key: "score_technical", label: "Technical rigor" },
  { key: "score_relevance", label: "Clinical / translational relevance to RT" },
  { key: "score_novelty", label: "Novelty" },
  { key: "score_reproducibility", label: "Reproducibility (data + code)" },
  { key: "score_fit_session", label: "Fit to session" },
];

import { DEMO_ABSTRACT_ID } from "@/lib/demoAbstract";
import PdfViewerDialog from "@/components/PdfViewerDialog";
import { formatAbstractNumber } from "@/lib/abstractNumber";

const Review = () => {
  const { user } = useAuth();
  const { submissionClosed, reviewOpen, reviewClosed, reviewClosesAt, debug, loading: cfgLoading } = useAppConfig();
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [drafts, setDrafts] = useState<Record<string, ReviewRow>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState<string | null>(null);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [activeId, setActiveId] = useState<string | null>(null);
  const [draftSavedAt, setDraftSavedAt] = useState<Record<string, Date>>({});
  const [submittedAt, setSubmittedAt] = useState<Record<string, Date>>({});
  const [latePermissions, setLatePermissions] = useState<Record<string, string>>({});
  const [clock, setClock] = useState(Date.now());
  useEffect(() => {
    const timer = setInterval(() => setClock(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  const dirty = useRef<Set<string>>(new Set());
  const timers = useRef<Record<string, ReturnType<typeof setTimeout>>>({});
  const draftsRef = useRef(drafts);
  draftsRef.current = drafts;
  const userId = user?.id;
  const scoreRefs = useRef<(HTMLInputElement | null)[]>([]);
  const recRef = useRef<HTMLDivElement | null>(null);
  const topRef = useRef<HTMLDivElement | null>(null);
  const isDemo = (a: Assignment) => a.abstract?.id === DEMO_ABSTRACT_ID;
  const canReview = (a: Assignment) => isDemo(a) || canCompleteReview(reviewOpen, latePermissions[a.id], !!a.existingReview, Date.now());

  useEffect(() => {
    if (!userId) { setLoading(false); return; }
    const previewOnly = !submissionClosed && !debug;
    (async () => {
     try {
      const { data: assigns, error: assignErr } = await supabase
        .from("review_assignments")
        .select(`id, status, abstract:abstracts(id, abstract_number, title, background, methods, results, conclusion, file_path, figure_paths, topic:topics!abstracts_topic_id_fkey(name))`)
        .eq("reviewer_id", userId);
      if (assignErr) throw assignErr;
      const { data: lateRows, error: lateError } = await supabase.from("review_late_permissions")
        .select("assignment_id, expires_at").eq("reviewer_id", userId);
      if (lateError) throw lateError;
      setLatePermissions(Object.fromEntries((lateRows ?? []).map((r) => [r.assignment_id, r.expires_at])));
      const { data: draftRows } = await supabase.from("review_drafts").select("assignment_id, draft, updated_at").eq("reviewer_id", userId);
      const savedDrafts = new Map((draftRows ?? []).map((r: any) => [r.assignment_id, r.draft]));
      const nextDraftAt: Record<string, Date> = {};
      for (const r of (draftRows ?? []) as any[]) nextDraftAt[r.assignment_id] = new Date(r.updated_at);
      const nextSubmittedAt: Record<string, Date> = {};

      const rows = ((assigns ?? []) as any[]).filter((a) => a.status !== "declined_coi").filter((a) => !previewOnly || a.abstract?.id === DEMO_ABSTRACT_ID)
        .sort((x, y) => Number(x.abstract?.id === DEMO_ABSTRACT_ID) - Number(y.abstract?.id === DEMO_ABSTRACT_ID));
      const enriched: Assignment[] = [];
      const nextDrafts: Record<string, ReviewRow> = {};

      for (const a of rows) {
        const { data: existing } = await supabase
          .from("reviews")
          .select("*")
          .eq("assignment_id", a.id)
          .maybeSingle();

        enriched.push({ ...a, existingReview: existing ?? undefined });
        if (existing?.submitted_at) nextSubmittedAt[a.id] = new Date(existing.submitted_at);
        nextDrafts[a.id] = existing
          ? {
              id: existing.id,
              score_technical: existing.score_technical,
              score_relevance: existing.score_relevance,
              score_novelty: existing.score_novelty,
              score_reproducibility: existing.score_reproducibility,
              score_fit_session: existing.score_fit_session,
              recommendation: existing.recommendation,
              comments_for_authors: existing.comments_for_authors,
              comments_for_soc: existing.comments_for_soc,
              feedback_value: existing.feedback_value ?? "",
              feedback_improve: existing.feedback_improve ?? "",
              feedback_tips: existing.feedback_tips ?? "",
            }
          : { ...emptyReview };
        nextDrafts[a.id] = mergeDraft(nextDrafts[a.id] as any, savedDrafts.get(a.id) as any) as ReviewRow;
      }
      setAssignments(enriched);
      setDraftSavedAt(nextDraftAt);
      setSubmittedAt(nextSubmittedAt);
      // Never overwrite what the reviewer is typing right now.
      setDrafts((prev) => ({ ...nextDrafts, ...Object.fromEntries([...dirty.current].filter((k) => prev[k]).map((k) => [k, prev[k]])) }));
      const { data: noteRows } = await supabase
        .from("reviewer_notes").select("assignment_id, notes").eq("reviewer_id", userId);
      setNotes(Object.fromEntries((noteRows ?? []).map((n) => [n.assignment_id, n.notes ?? ""])));
     } catch (e: any) {
      console.error("Review page failed to load", e);
      toast.error("Your assigned abstracts could not load. Please reload the page.");
     } finally {
      setLoading(false);
     }
    })();
    // Reload only when a different person signs in, not on a session refresh (tab switch).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId, submissionClosed, debug]);

  const [pdf, setPdf] = useState<{ path: string; title: string; number?: string } | null>(null);
  const openAbstractPdf = (filePath: string, title: string, number?: string) => setPdf({ path: filePath, title, number });

  const saveDraft = async (aid: string, manual = false) => {
    clearTimeout(timers.current[aid]);
    const a = assignments.find((x) => x.id === aid);
    if (!userId || !a || isDemo(a)) { if (manual) toast.info("This example is not saved."); return; }
    if (!canReview(a)) return;
    if (!manual && !dirty.current.has(aid)) return;
    const d = draftsRef.current[aid];
    if (!d) return;
    const { error } = await supabase.from("review_drafts").upsert({
      assignment_id: aid, reviewer_id: userId, draft: pickDraft(d as any) as any, updated_at: new Date().toISOString(),
    });
    if (error) { toast.error("Draft could not be saved."); return; }
    dirty.current.delete(aid);
    setDraftSavedAt((p) => ({ ...p, [aid]: new Date() }));
    if (manual) toast.success("Draft saved. You can submit later.");
  };

  const discardDraft = async (a: Assignment) => {
    clearTimeout(timers.current[a.id]);
    dirty.current.delete(a.id);
    await supabase.from("review_drafts").delete().eq("assignment_id", a.id);
    const e: any = a.existingReview;
    if (e) setDrafts((p) => ({ ...p, [a.id]: mergeDraft({ ...emptyReview, id: e.id } as any, e) as ReviewRow }));
    setDraftSavedAt((p) => { const n = { ...p }; delete n[a.id]; return n; });
    toast.success("Changes discarded; the submitted review is shown.");
  };

  const setField = (aid: string, patch: Partial<ReviewRow>) => {
    dirty.current.add(aid);
    setDrafts((prev) => ({ ...prev, [aid]: { ...prev[aid], ...patch } }));
    clearTimeout(timers.current[aid]);
    timers.current[aid] = setTimeout(() => saveDraft(aid), 2000);
  };

  const saveNotes = async (aid: string) => {
    if (!user || assignments.find((x) => x.id === aid && isDemo(x))) return;
    const { error } = await supabase.from("reviewer_notes").upsert({
      assignment_id: aid, reviewer_id: user.id, notes: notes[aid] ?? "", updated_at: new Date().toISOString(),
    });
    if (error) toast.error("Notes could not be saved.");
  };

  const submitReview = async (a: Assignment) => {
    if (!canReview(a)) {
      toast.error("The review period is closed.");
      return;
    }
    const d = drafts[a.id];
    if (!d) return;
    for (const f of scoreFields) {
      if (!d[f.key]) { toast.error(`Please score: ${f.label}`); return; }
    }
    if (!d.recommendation) { toast.error("Please pick a recommendation."); return; }
    for (const f of feedbackFields) {
      if (!(d[f.key] ?? "").trim()) { toast.error(`Please answer: ${f.label}`); return; }
    }

    if (isDemo(a)) {
      toast.success("Looks good! This was the example abstract, so nothing was saved.");
      return;
    }
    setSaving(a.id);
    try {
      const payload = {
        assignment_id: a.id,
        score_technical: d.score_technical,
        score_relevance: d.score_relevance,
        score_novelty: d.score_novelty,
        score_reproducibility: d.score_reproducibility,
        score_fit_session: d.score_fit_session,
        recommendation: d.recommendation,
        feedback_value: d.feedback_value!.trim(),
        feedback_improve: d.feedback_improve!.trim(),
        feedback_tips: d.feedback_tips!.trim(),
        comments_for_authors: [
          `Where is the value? ${d.feedback_value!.trim()}`,
          `What could be done better? ${d.feedback_improve!.trim()}`,
          `Tips: ${d.feedback_tips!.trim()}`,
        ].join("\n"),
        comments_for_soc: d.comments_for_soc,
        submitted_at: new Date().toISOString(),
      };
      const { data: saved, error } = d.id
        ? await supabase.from("reviews").update(payload).eq("id", d.id).select("*").single()
        : await supabase.from("reviews").insert(payload).select("*").single();
      if (error) throw error;
      setDrafts((p) => ({ ...p, [a.id]: { ...p[a.id], id: saved.id } }));
      setAssignments((xs) => xs.map((x) => (x.id === a.id ? { ...x, existingReview: saved as any } : x)));
      setSubmittedAt((p) => ({ ...p, [a.id]: new Date(saved.submitted_at) }));
      setDraftSavedAt((p) => { const n = { ...p }; delete n[a.id]; return n; });
      await supabase.from("review_assignments").update({ status: "done" }).eq("id", a.id);
      clearTimeout(timers.current[a.id]);
      dirty.current.delete(a.id);
      await supabase.from("review_drafts").delete().eq("assignment_id", a.id);
      toast.success(d.id ? "Review updated." : reviewOpen ? "Review submitted. You can still change it until the deadline." : "Review submitted. This late review is now read-only.");
    } catch (err: any) {
      toast.error(err.message ?? "Save failed.");
    } finally {
      setSaving(null);
    }
  };

  const declineReview = async (a: Assignment) => {
    const reason = window.prompt("Decline this review? It will be passed to another reviewer.\nOptional reason (only visible to organisers), e.g. 'my own abstract' or 'conflict of interest':", "");
    if (reason === null) return;
    const { error } = await supabase.rpc("decline_review", { _assignment_id: a.id, _reason: reason });
    if (error) { toast.error(error.message); return; }
    setAssignments((xs) => xs.filter((x) => x.id !== a.id));
    setActiveId(null);
    toast.success("Review declined. The organisers will reassign it.");
  };

  if (cfgLoading || loading) {
    return <div className="container py-16 text-center text-muted-foreground">Loading…</div>;
  }

  if (!submissionClosed && !debug && assignments.length === 0) {
    return (
      <div className="container max-w-2xl py-16 text-center space-y-4">
        <h1 className="text-3xl font-bold">Reviews open after submission closes</h1>
        <p className="text-muted-foreground">You'll see your assigned abstracts here once the submission window has closed.</p>
      </div>
    );
  }

  return (
    <div ref={topRef} className="container max-w-4xl py-12 space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Reviewer dashboard</h1>
        <p className="text-muted-foreground mt-2">
          {assignments.length} abstract{assignments.length === 1 ? "" : "s"} assigned. Authors are
          blinded. Abstracts appear here once the organisers have confirmed your review panel.
        </p>
        {(() => {
          const real = assignments.filter((x) => !isDemo(x));
          const states = real.map((x) => reviewState(submittedAt[x.id], draftSavedAt[x.id]));
          const sub = states.filter((st) => st === "submitted" || st === "submitted_with_draft").length;
          const dr = states.filter((st) => st === "draft").length;
          return real.length ? <p className="mt-2 text-sm font-medium">{sub} of {real.length} submitted · {dr} draft{dr === 1 ? "" : "s"}</p> : null;
        })()}
        {reviewClosesAt && (
          <p className="mt-2 text-sm font-medium text-foreground">
            Reviews can be submitted and updated until {formatAmsterdam(reviewClosesAt)}.
          </p>
        )}

        {reviewClosed && (
          <p className="mt-2 text-sm text-destructive">The general review period has closed. Submitted reviews are read-only; any authorised late review shows its own cutoff below.</p>
        )}
      </div>

      <Card className="border-secondary/40 bg-secondary/5">
        <CardHeader><CardTitle className="text-lg">Reviewer guide</CardTitle></CardHeader>
        <CardContent className="space-y-2 text-sm text-muted-foreground">
          <p>Besides the five scores, please answer three short questions for the authors: <strong>Where is the value?</strong>, <strong>What could be done better to increase the impact?</strong> and <strong>Any tips?</strong></p>
          <p>Be specific, constructive and respectful — write as you would like to receive feedback. Never try to identify the authors, and don't reveal your own identity. Use "Confidential comments to chairs" for anything only the committee should see.</p>
          <p>If you recognise an abstract as your own (e.g. submitted with another email) or have a conflict of interest, use <strong>Decline review</strong> — it will be passed to another reviewer.</p>
        </CardContent>
      </Card>

      {assignments.length === 0 && (
        <Card><CardContent className="py-10 text-center text-muted-foreground">No assignments.</CardContent></Card>
      )}

      {assignments.length > 1 && (
        <div className="flex flex-wrap gap-2" role="tablist" aria-label="Assigned abstracts">
          {assignments.map((a, i) => {
            const active = (activeId ?? assignments[0].id) === a.id;
            const st = reviewState(submittedAt[a.id], draftSavedAt[a.id]);
            return (
              <Button key={a.id} role="tab" aria-selected={active} size="sm" variant={active ? "default" : "outline"} onClick={() => setActiveId(a.id)} className="max-w-xs">
                <span className="truncate">{formatAbstractNumber(a.abstract.abstract_number, a.abstract.id)} · {a.abstract.title}</span>
                <span className="ml-2 text-xs opacity-80">{isDemo(a) ? "practice" : st === "not_started" ? "to do" : st === "draft" ? "draft" : st === "submitted_with_draft" ? "submitted · changes" : "submitted"}</span>
              </Button>
            );
          })}
        </div>
      )}

      {assignments.filter((a) => (activeId ?? assignments[0]?.id) === a.id).map((a) => {
        const d = drafts[a.id];
        const open = isDemo(a) || canCompleteReview(reviewOpen, latePermissions[a.id], !!a.existingReview, clock);
        return (
          <Card key={a.id}>
            <CardHeader>
              <div className="text-xs uppercase tracking-wide text-secondary font-semibold">
                {a.abstract.topic?.name ?? "—"}
              </div>
              <CardTitle><span className="mr-2 font-mono text-sm text-muted-foreground">{formatAbstractNumber(a.abstract.abstract_number, a.abstract.id)}</span>{a.abstract.title}</CardTitle>
              <CardDescription>Assignment {a.id.slice(0, 8)}</CardDescription>
              {latePermissions[a.id] && !a.existingReview && (
                <p className="mt-2 text-sm font-medium" role="status">
                  {open ? "Late review authorised until " : "Late review window closed at "}{formatAmsterdam(latePermissions[a.id])}. Submitted reviews cannot be changed after the general deadline.
                </p>
              )}
              {isDemo(a) && (
                <p className="mt-2 rounded-md border border-accent/40 bg-accent/10 p-3 text-sm text-foreground">
                  <strong>Example – not scored.</strong> This fictional abstract lets you try the review form. Nothing you enter here is saved or sent.
                </p>
              )}
            </CardHeader>
            <CardContent
              className="space-y-6"
              onKeyDown={(e) => {
                if (!(e.ctrlKey || e.metaKey)) return;
                if (e.key.toLowerCase() === "s") { e.preventDefault(); if (!isDemo(a)) saveDraft(a.id, true); }
                if (e.key === "Enter") { e.preventDefault(); submitReview(a); }
              }}
            >
              {a.abstract.file_path && (
                <div className="flex items-center gap-2 rounded-md border p-3 text-sm bg-muted">
                  <FileText className="h-4 w-4" /> Abstract PDF
                  <Button
                    type="button"
                    variant="link"
                    className="ml-auto h-auto p-0"
                    onClick={() => openAbstractPdf(a.abstract.file_path!, a.abstract.title, formatAbstractNumber(a.abstract.abstract_number, a.abstract.id))}
                  >
                    Open securely
                  </Button>
                </div>
              )}

              <AbstractFigures paths={a.abstract.figure_paths} />

              <p className="text-sm text-muted-foreground">Score each criterion from 1 (low / poor) to 5 (high / excellent).</p>
              <div className="grid gap-4 md:grid-cols-2">
                {scoreFields.map((f, i) => (
                  <div key={f.key} className="space-y-1">
                    <Label>{f.label} (1 = low, 5 = high)</Label>
                    <ScoreInput
                      ref={(el) => (scoreRefs.current[i] = el)}
                      label={f.label}
                      value={(d[f.key] as number | null) ?? null}
                      disabled={!open}
                      onChange={(v) => setField(a.id, { [f.key]: v } as any)}
                      onAdvance={() => (i < scoreFields.length - 1 ? scoreRefs.current[i + 1]?.focus() : recRef.current?.querySelector("button")?.focus())}
                    />
                  </div>
                ))}
                <div className="space-y-1">
                  <Label>Recommendation</Label>
                  <div
                    ref={recRef}
                    role="radiogroup"
                    aria-label="Recommendation"
                    className="flex gap-2"
                    onKeyDown={(e) => {
                      if (!open) return;
                      const k = e.key.toLowerCase();
                      if (k === "o") setField(a.id, { recommendation: "accept_oral" });
                      if (k === "r") setField(a.id, { recommendation: "reject" });
                    }}
                  >
                    {([["accept_oral", "Accept oral (O)"], ["reject", "Reject (R)"]] as const).map(([v, l]) => (
                      <Button key={v} type="button" size="sm" role="radio" aria-checked={d.recommendation === v} disabled={!open}
                        variant={d.recommendation === v ? "default" : "outline"} onClick={() => setField(a.id, { recommendation: v })}>
                        {l}
                      </Button>
                    ))}
                  </div>
                </div>
                {(() => {
                  const vals = scoreFields.map((f) => d[f.key] as number | null).filter((x): x is number => !!x);
                  return vals.length ? (
                    <p className="text-sm text-muted-foreground md:col-span-2">Your average: <strong className="text-foreground">{(vals.reduce((x, y) => x + y, 0) / vals.length).toFixed(1)}</strong> ({vals.length}/5 scored)</p>
                  ) : null;
                })()}
              </div>
              <p className="text-xs text-muted-foreground">Tip: click in the first score box and type the five scores (e.g. 4 3 5 4 4), then O or R. Ctrl/⌘+S saves the draft, Ctrl/⌘+Enter submits.</p>

              <div className="space-y-3 rounded-md border p-4">
                <div>
                  <div className="font-semibold">Constructive feedback for the authors</div>
                  <p className="text-xs text-muted-foreground">Required. 1–3 sentences each. Shared anonymously with the authors with their decision.</p>
                </div>
                {feedbackFields.map((f) => (
                  <div key={f.key} className="space-y-1">
                    <Label>{f.label}</Label>
                    <p className="text-xs text-muted-foreground">{f.hint}</p>
                    <Textarea disabled={!open} rows={2} maxLength={2000} value={d[f.key] ?? ""} onChange={(e) => setField(a.id, { [f.key]: e.target.value } as any)} onBlur={() => saveDraft(a.id)} />
                  </div>
                ))}
              </div>
              <div className="space-y-1">
                <Label>Confidential comments to chairs</Label>
                <p className="text-xs text-muted-foreground">Only visible to the scientific committee.</p>
                <Textarea disabled={!open} rows={3} value={d.comments_for_soc ?? ""} onChange={(e) => setField(a.id, { comments_for_soc: e.target.value })} onBlur={() => saveDraft(a.id)} />
              </div>
              <div className="space-y-1">
                <Label>Personal notes</Label>
                <p className="text-xs text-muted-foreground">Private to you — not shared, not scored. Saved automatically when you leave the box.</p>
                <Textarea
                  rows={3}
                  value={notes[a.id] ?? ""}
                  onChange={(e) => setNotes((p) => ({ ...p, [a.id]: e.target.value }))}
                  onBlur={() => saveNotes(a.id)}
                />
              </div>

              <Button onClick={() => submitReview(a)} disabled={saving === a.id || !open}>
                {saving === a.id ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Saving…</> : isDemo(a) ? "Try it (not saved)" : d.id ? "Update review" : "Submit review"}
              </Button>
              {d.id && (() => {
                const next = assignments.find((x) => x.id !== a.id && !isDemo(x) && reviewState(submittedAt[x.id], draftSavedAt[x.id]) !== "submitted");
                return next ? (
                  <Button variant="default" className="ml-2" onClick={() => { setActiveId(next.id); topRef.current?.scrollIntoView({ behavior: "smooth" }); }}>
                    Next abstract to do →
                  </Button>
                ) : null;
              })()}
              {!isDemo(a) && open && (
                <Button variant="secondary" className="ml-2" onClick={() => saveDraft(a.id, true)}>
                  Save draft
                </Button>
              )}
              {!isDemo(a) && !d.id && (
                <Button variant="outline" className="ml-2" onClick={() => declineReview(a)}>
                  Decline review (conflict of interest / my own abstract)
                </Button>
              )}
              {!isDemo(a) && (() => {
                const st = reviewState(submittedAt[a.id], draftSavedAt[a.id]);
                const t = (x: Date) => formatAmsterdam(x);
                return (
                  <div className="space-y-1 text-sm" aria-live="polite">
                    <p className="font-medium">
                      {st === "not_started" && "Not started — your answers are saved as a private draft while you type, and open on any device you sign in with."}
                      {st === "draft" && `Draft last saved ${t(draftSavedAt[a.id])} — not submitted yet.`}
                      {st === "submitted" && `Submitted ${t(submittedAt[a.id])}.`}
                      {st === "submitted_with_draft" && `Submitted ${t(submittedAt[a.id])} · unsaved changes in draft, last saved ${t(draftSavedAt[a.id])}. Click "Update review" to apply them.`}
                    </p>
                    {d.id && open && reviewClosesAt && (
                      <p className="text-xs text-muted-foreground">You can change this review until {formatAmsterdam(reviewClosesAt)}.</p>
                    )}
                    {st === "submitted_with_draft" && open && (
                      <Button size="sm" variant="ghost" className="px-0" onClick={() => discardDraft(a)}>Discard changes</Button>
                    )}
                  </div>
                );
              })()}
            </CardContent>
          </Card>
        );
      })}
      <PdfViewerDialog path={pdf?.path ?? null} title={pdf?.title} number={pdf?.number} onClose={() => setPdf(null)} />
    </div>
  );
};

export default Review;
