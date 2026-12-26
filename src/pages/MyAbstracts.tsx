import { PresenterPanel } from "@/components/PresenterPanel";
import { siteConfig } from "@/data/siteConfig";
import { formatAbstractNumber } from "@/lib/abstractNumber";
import EditAuthorsDialog from "@/components/EditAuthorsDialog";
import { groupAuthorLines, isFirstContactAuthor, type CoAuthorLine } from "@/lib/coAuthorList";
import ReviewFeedback from "@/components/ReviewFeedback";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { FilePenLine, FilePlus2, LockKeyhole, Undo2, XCircle } from "lucide-react";
import { toast } from "sonner";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useAppConfig } from "@/hooks/useAppConfig";
import { formatAmsterdam } from "@/lib/formatDate";
import { officialDecisionsMap } from "@/lib/officialDecisions";
import { AUTHOR_DECISION_LABEL, abstractStatusFor, isAcceptedDecision, type AcceptedDecision } from "@/lib/decisionFormats";
import { DecisionResponsePanel, type DecisionResponse } from "@/components/DecisionResponsePanel";

interface AbstractSummary {
  id: string;
  title: string;
  abstract_number: number | null;
  status: string;
  submitted_at: string;
  updated_at: string;
  figure_paths: string[] | null;
  file_path: string | null;
  topic: { name: string } | null;
}

interface CoAuthored {
  id: string;
  title: string;
  abstract_number: number | null;
  status: string;
  background: string | null;
  methods: string | null;
  results: string | null;
  conclusion: string | null;
  file_path: string | null;
  topic: { name: string } | null;
  authors: CoAuthorLine[];
}

const openPdf = async (path: string) => {
  // Download through the access-checked API instead of minting a reusable link.
  const win = window.open("", "_blank");
  const { data, error } = await supabase.storage.from("abstracts").download(path);
  if (error || !data) { win?.close(); return toast.error("Could not open the PDF."); }
  const url = URL.createObjectURL(new Blob([data], { type: "application/pdf" }));
  if (win) win.location.href = url; else window.open(url, "_blank");
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
};

const MyAbstracts = () => {
  const { user } = useAuth();
  const { submissionOpen, closesAt, authorResponseClosesAt, loading: configLoading } = useAppConfig();
  const [abstracts, setAbstracts] = useState<AbstractSummary[]>([]);
  const [loadError, setLoadError] = useState(false);
  const [loading, setLoading] = useState(true);
  const [coAuthored, setCoAuthored] = useState<CoAuthored[]>([]);
  const [mailboxVerified, setMailboxVerified] = useState(true);
  const [sendingVerify, setSendingVerify] = useState(false);
  useEffect(() => {
    if (!user) return;
    const token = new URLSearchParams(window.location.search).get("verify");
    (async () => {
      if (token) {
        const { data, error } = await supabase.functions.invoke("verify-mailbox", { body: { action: "confirm", token } });
        window.history.replaceState(null, "", window.location.pathname);
        if (error || !data?.verified) toast.error("This confirmation link is invalid or expired. Request a new one below.");
        else { toast.success("Email confirmed."); window.location.reload(); return; }
      }
      const { data: v } = await supabase.rpc("my_mailbox_verified");
      setMailboxVerified(Boolean(v));
    })();
  }, [user]);
  const sendVerify = async () => {
    setSendingVerify(true);
    const { data, error } = await supabase.functions.invoke("verify-mailbox", { body: { action: "send" } });
    setSendingVerify(false);
    if (error || !data?.sent) toast.error("Could not send the link. Wait a few minutes and try again.");
    else toast.success("Check your inbox for the confirmation link.");
  };
  const [busyId, setBusyId] = useState<string | null>(null);
  const [decisions, setDecisions] = useState<Record<string, { decision: string; note: string | null }>>({});
  const [responses, setResponses] = useState<Record<string, DecisionResponse>>({});
  const loadDecisions = () => {
    if (!user) return;
    supabase.from("abstract_decisions").select("abstract_id, decision, note, emailed_at").not("emailed_at", "is", null)
      .then(({ data }) => setDecisions(officialDecisionsMap(data)));
    supabase.from("abstract_decision_responses").select("abstract_id, attendance, publication_consent, original_decision, responded_at")
      .then(({ data, error }) => { if (!error) setResponses(Object.fromEntries((data ?? []).map((r) => [r.abstract_id, r as DecisionResponse]))); });
  };
  useEffect(() => { loadDecisions(); }, [user]);
  const responseSaved = (abstractId: string, decision: AcceptedDecision, response: DecisionResponse) => {
    setDecisions((current) => ({ ...current, [abstractId]: { ...current[abstractId], decision } }));
    setResponses((current) => ({ ...current, [abstractId]: response }));
    setAbstracts((current) => current.map((a) => a.id === abstractId ? { ...a, status: abstractStatusFor(decision) } : a));
  };

  const toggleWithdraw = async (abstract: AbstractSummary, restore: boolean) => {
    setBusyId(abstract.id);
    const { data, error } = await supabase.rpc("withdraw_abstract", { _abstract_id: abstract.id, _restore: restore });
    setBusyId(null);
    if (error) {
      toast.error(error.message);
      return;
    }
    setAbstracts((xs) => xs.map((x) => (x.id === abstract.id ? { ...x, status: data as string } : x)));
    toast.success(restore ? "Abstract restored." : "Abstract withdrawn.");
    supabase.functions
      .invoke("send-confirmation-email", { body: { abstractId: abstract.id, event: restore ? "restored" : "withdrawn" } })
      .catch(() => {});
  };

  useEffect(() => {
    if (!user) {
      setLoading(false);
      return;
    }
    let active = true;
    supabase
      .from("abstracts")
      .select("id, abstract_number, title, status, submitted_at, updated_at, figure_paths, file_path, topic:topics!abstracts_topic_id_fkey(name)")
      .eq("submitted_by", user.id)
      .order("updated_at", { ascending: false })
      .then(({ data, error }) => {
        if (!active) return;
        if (error) {
          console.error("Failed to load abstracts", error);
          setLoadError(true);
        }
        setAbstracts((data ?? []) as AbstractSummary[]);
        setLoading(false);
      });
    supabase
      .rpc("my_coauthored_abstract_ids" as never)
      .then(async ({ data: rows }) => {
        const ids = [...new Set(((rows ?? []) as unknown as (string | { my_coauthored_abstract_ids: string })[]).map((r) => (typeof r === "string" ? r : r.my_coauthored_abstract_ids)))];
        if (!ids.length || !active) return;
        const { data } = await supabase
          .from("abstracts")
          .select("id, abstract_number, title, status, background, methods, results, conclusion, file_path, topic:topics!abstracts_topic_id_fkey(name)")
          .in("id", ids)
          .neq("submitted_by", user.id);
        // Co-authors get names, order and presenter only; emails and affiliations stay with the submitter.
        const { data: lines } = await supabase.rpc("get_coauthored_author_lists");
        const byAbstract = groupAuthorLines((lines ?? []) as (CoAuthorLine & { abstract_id: string })[]);
        if (active) setCoAuthored(((data ?? []) as unknown as Omit<CoAuthored, "authors">[]).map((a) => ({ ...a, authors: byAbstract[a.id] ?? [] })));
      });
    return () => {
      active = false;
    };
  }, [user]);


  if (loading || configLoading) {
    return <div className="container py-16 text-center text-muted-foreground">Loading…</div>;
  }

  return (
    <div className="container max-w-4xl space-y-6 py-12">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold">My abstracts</h1>
          <p className="mt-2 text-muted-foreground">
            {closesAt
              ? `Submissions and revisions close ${formatAmsterdam(closesAt)}.`
              : "The submission deadline will be announced soon."}
          </p>
        </div>
        {submissionOpen && (
          <Button asChild>
            <Link to="/submit"><FilePlus2 />New abstract</Link>
          </Button>
        )}
      </div>

      {Object.values(decisions).some((d) => isAcceptedDecision(d.decision)) && (
        <div className="rounded-md border border-secondary/40 bg-secondary/5 p-4 text-sm">
          For every accepted abstract, confirm attendance and abstract-only CC BY 4.0 publication permission by <strong>15 January 2027, 23:59 Amsterdam time</strong>. With permission, the abstract text and original author PDF with figures appear after 15 January; DOI links become available after 2 April 2027. If nobody will present a talk or physical poster, it becomes an online poster. Online posters may use the discussion PCs during breaks.
        </div>
      )}

      {!submissionOpen && (
        <div className="flex items-center gap-2 rounded-md border border-border bg-muted p-4 text-sm text-muted-foreground">
          <LockKeyhole className="h-4 w-4" />
          The submission period is closed. Your abstracts are now read-only. Decisions will be communicated {siteConfig.abstractDecisionsOn}.
        </div>
      )}

      {abstracts.length === 0 && (
        <Card>
          <CardContent className="py-10 text-center text-muted-foreground">
            You have not submitted an abstract yet.
          </CardContent>
        </Card>
      )}

      {abstracts.map((abstract) => (
        <Card key={abstract.id}>
          <CardHeader className="pb-3">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-xs font-semibold uppercase text-secondary">{abstract.topic?.name ?? "No topic"}</p>
                <CardTitle className="mt-1"><span className="mr-2 font-mono text-sm text-muted-foreground">{formatAbstractNumber(abstract.abstract_number)}</span>{abstract.title}</CardTitle>
              </div>
              <Badge variant="outline">{abstract.status.replace(/_/g, " ")}</Badge>
            </div>
            <div className="mt-2 flex flex-wrap gap-2 text-xs">
              <Badge variant={abstract.file_path ? "secondary" : "destructive"}>{abstract.file_path ? "PDF ✓" : "No PDF"}</Badge>
              <Badge variant={abstract.figure_paths?.length ? "secondary" : "destructive"}>{abstract.figure_paths?.length ? `${abstract.figure_paths.length} figure${abstract.figure_paths.length === 1 ? "" : "s"} ✓` : "No figures"}</Badge>
            </div>
          </CardHeader>
          {decisions[abstract.id]?.decision === "oral" && responses[abstract.id]?.attendance !== "not_attending" && <PresenterPanel abstractId={abstract.id} />}
          {abstract.status === "submitted" && !(abstract.figure_paths?.length) && (
            <div className="mx-6 mb-3 rounded-md border border-destructive/40 bg-destructive/5 p-3 text-sm">
              This abstract has no figure or table image. At least one is required — please edit the abstract and add one{submissionOpen ? "" : " (contact the organizers)"}.
            </div>
          )}
          {decisions[abstract.id] && (
            <div className="mx-6 mb-3 rounded-md border border-primary/30 bg-primary/5 p-3 text-sm">
              <span className="font-semibold text-foreground">Committee decision: </span>
              {AUTHOR_DECISION_LABEL[decisions[abstract.id].decision as keyof typeof AUTHOR_DECISION_LABEL]}
              {decisions[abstract.id].note && <p className="mt-1 text-muted-foreground">{decisions[abstract.id].note}</p>}
              <ReviewFeedback abstractId={abstract.id} />
            </div>
          )}
          {isAcceptedDecision(decisions[abstract.id]?.decision) && (
            <DecisionResponsePanel abstractId={abstract.id} decision={decisions[abstract.id].decision as AcceptedDecision}
              response={responses[abstract.id]} closesAt={authorResponseClosesAt}
              onSaved={(decision, response) => responseSaved(abstract.id, decision, response)} />
          )}
          <CardContent className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-muted-foreground">
              Last saved {formatAmsterdam(new Date(abstract.updated_at))}
            </p>
            <div className="flex flex-wrap gap-2">
              {abstract.status !== "withdrawn" && submissionOpen && <EditAuthorsDialog abstractId={abstract.id} title={abstract.title} />}
              {submissionOpen && abstract.status === "submitted" && (
                <>
                  <Button asChild variant="outline" size="sm">
                    <Link to={`/submit/${abstract.id}`}><FilePenLine />Edit abstract</Link>
                  </Button>
                  <AlertDialog>
                    <AlertDialogTrigger asChild>
                      <Button variant="outline" size="sm" disabled={busyId === abstract.id}>
                        <XCircle />Withdraw abstract
                      </Button>
                    </AlertDialogTrigger>
                    <AlertDialogContent>
                      <AlertDialogHeader>
                        <AlertDialogTitle>Withdraw "{abstract.title}"?</AlertDialogTitle>
                        <AlertDialogDescription>
                          It will no longer be reviewed. You can restore it until the submission deadline, but not after.
                        </AlertDialogDescription>
                      </AlertDialogHeader>
                      <AlertDialogFooter>
                        <AlertDialogCancel>Cancel</AlertDialogCancel>
                        <AlertDialogAction onClick={() => toggleWithdraw(abstract, false)}>Withdraw</AlertDialogAction>
                      </AlertDialogFooter>
                    </AlertDialogContent>
                  </AlertDialog>
                </>
              )}
              {submissionOpen && abstract.status === "withdrawn" && (
                <Button variant="outline" size="sm" disabled={busyId === abstract.id} onClick={() => toggleWithdraw(abstract, true)}>
                  <Undo2 />Restore abstract
                </Button>
              )}
            </div>
          </CardContent>
        </Card>
      ))}
      {!mailboxVerified && (
        <Card>
          <CardContent className="flex flex-wrap items-center justify-between gap-3 py-5 text-sm">
            <span>Listed as a co-author on someone else's abstract? Confirm your email address to view it (read-only).</span>
            <Button size="sm" onClick={sendVerify} disabled={sendingVerify}>Send confirmation link</Button>
          </CardContent>
        </Card>
      )}
      {coAuthored.length > 0 && (
        <section className="space-y-4 pt-4">
          <div>
            <h2 className="text-2xl font-semibold">Abstracts where you are co-author</h2>
            <p className="mt-1 text-sm text-muted-foreground">Read-only except for the verified first author’s attendance and publication response. Only the submitting author can edit or withdraw these abstracts.</p>
          </div>
          {coAuthored.map((a) => (
            <Card key={a.id}>
              <CardHeader className="pb-3">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-semibold uppercase text-secondary">{a.topic?.name ?? "No topic"}</p>
                    <CardTitle className="mt-1"><span className="mr-2 font-mono text-sm text-muted-foreground">{formatAbstractNumber(a.abstract_number)}</span>{a.title}</CardTitle>
                    <p className="mt-2 text-sm text-muted-foreground">
                      {[...a.authors].sort((x, y) => x.author_order - y.author_order).map((au) => au.name + (au.is_presenting ? " (presenting)" : "")).join(", ")}
                    </p>
                  </div>
                  <Badge variant="outline">{a.status.replace(/_/g, " ")}</Badge>
                </div>
              </CardHeader>
              {decisions[a.id] && (
                <div className="mx-6 mb-3 rounded-md border border-primary/30 bg-primary/5 p-3 text-sm">
                  <span className="font-semibold text-foreground">Committee decision: </span>
                  {AUTHOR_DECISION_LABEL[decisions[a.id].decision as keyof typeof AUTHOR_DECISION_LABEL]}
                  {decisions[a.id].note && <p className="mt-1 text-muted-foreground">{decisions[a.id].note}</p>}
                </div>
              )}
              {decisions[a.id]?.decision === "oral" && responses[a.id]?.attendance !== "not_attending" && <PresenterPanel abstractId={a.id} />}
              {isAcceptedDecision(decisions[a.id]?.decision) && mailboxVerified && (() => {
                return isFirstContactAuthor(a.authors) ? (
                  <DecisionResponsePanel abstractId={a.id} decision={decisions[a.id].decision as AcceptedDecision}
                    response={responses[a.id]} closesAt={authorResponseClosesAt}
                    onSaved={(decision, response) => {
                      setDecisions((current) => ({ ...current, [a.id]: { ...current[a.id], decision } }));
                      setResponses((current) => ({ ...current, [a.id]: response }));
                    }} />
                ) : null;
              })()}
              <CardContent className="space-y-3 text-sm">
                <details>
                  <summary className="cursor-pointer font-medium">Show abstract text</summary>
                  {(["background", "methods", "results", "conclusion"] as const).map((k) => a[k] && (
                    <div key={k} className="mt-2">
                      <p className="font-semibold capitalize">{k}</p>
                      <p className="whitespace-pre-wrap text-muted-foreground">{a[k]}</p>
                    </div>
                  ))}
                </details>
                {a.file_path && (
                  <Button variant="outline" size="sm" onClick={() => openPdf(a.file_path!)}>Open PDF</Button>
                )}
              </CardContent>
            </Card>
          ))}
        </section>
      )}
    </div>
  );
};

export default MyAbstracts;