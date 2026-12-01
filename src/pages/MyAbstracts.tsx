import { siteConfig } from "@/data/siteConfig";
import { formatAbstractNumber } from "@/lib/abstractNumber";
import EditAuthorsDialog from "@/components/EditAuthorsDialog";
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
  authors: { name: string; author_order: number; is_presenting: boolean }[];
}

const openPdf = async (path: string) => {
  const { data, error } = await supabase.storage.from("abstracts").createSignedUrl(path, 60);
  if (error || !data) return toast.error("Could not open the PDF.");
  window.open(data.signedUrl, "_blank", "noopener");
};

const MyAbstracts = () => {
  const { user } = useAuth();
  const { submissionOpen, closesAt, loading: configLoading } = useAppConfig();
  const [abstracts, setAbstracts] = useState<AbstractSummary[]>([]);
  const [loadError, setLoadError] = useState(false);
  const [loading, setLoading] = useState(true);
  const [coAuthored, setCoAuthored] = useState<CoAuthored[]>([]);
  const [mailboxVerified, setMailboxVerified] = useState(true);
  const [pendingCoauthor, setPendingCoauthor] = useState(0);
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
      const [{ data: v }, { data: n }] = await Promise.all([supabase.rpc("my_mailbox_verified"), supabase.rpc("my_coauthor_count")]);
      setMailboxVerified(Boolean(v));
      setPendingCoauthor(n ?? 0);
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
  const [decisions, setDecisions] = useState<Record<string, { decision: string; note: string | null; revision_due_at: string | null }>>({});
  useEffect(() => {
    if (!user) return;
    supabase.from("abstract_decisions").select("abstract_id, decision, note, revision_due_at")
      .then(({ data }) => setDecisions(Object.fromEntries((data ?? []).map((d) => [d.abstract_id, d]))));
  }, [user]);
  const revisionOpen = (id: string) => {
    const d = decisions[id];
    return d?.decision === "revise" && !!d.revision_due_at && new Date(d.revision_due_at) > new Date();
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
      .from("abstract_authors")
      .select("abstract_id")
      .ilike("email", user.email ?? "__none__")
      .then(async ({ data: rows }) => {
        const ids = [...new Set((rows ?? []).map((r) => r.abstract_id))];
        if (!ids.length || !active) return;
        const { data } = await supabase
          .from("abstracts")
          .select("id, abstract_number, title, status, background, methods, results, conclusion, file_path, topic:topics!abstracts_topic_id_fkey(name), authors:abstract_authors(name, author_order, is_presenting)")
          .in("id", ids)
          .neq("submitted_by", user.id);
        if (active) setCoAuthored((data ?? []) as CoAuthored[]);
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
          {abstract.status === "submitted" && !(abstract.figure_paths?.length) && (
            <div className="mx-6 mb-3 rounded-md border border-destructive/40 bg-destructive/5 p-3 text-sm">
              This abstract has no figure or table image. At least one is required — please edit the abstract and add one{submissionOpen ? "" : " (contact the organizers)"}.
            </div>
          )}
          {decisions[abstract.id] && (
            <div className="mx-6 mb-3 rounded-md border border-primary/30 bg-primary/5 p-3 text-sm">
              <span className="font-semibold text-foreground">Committee decision: </span>
              {({ oral: "accepted for an oral presentation", revise: "minor revision requested", reject: "not accepted" } as Record<string, string>)[decisions[abstract.id].decision]}
              {revisionOpen(abstract.id) && ` — please update your abstract before ${formatAmsterdam(new Date(decisions[abstract.id].revision_due_at!))}.`}
              {decisions[abstract.id].note && <p className="mt-1 text-muted-foreground">{decisions[abstract.id].note}</p>}
              <ReviewFeedback abstractId={abstract.id} />
            </div>
          )}
          <CardContent className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-muted-foreground">
              Last saved {formatAmsterdam(new Date(abstract.updated_at))}
            </p>
            <div className="flex flex-wrap gap-2">
              {abstract.status !== "withdrawn" && <EditAuthorsDialog abstractId={abstract.id} title={abstract.title} />}
              {!submissionOpen && abstract.status === "submitted" && revisionOpen(abstract.id) && (
                <Button asChild size="sm">
                  <Link to={`/submit/${abstract.id}`}><FilePenLine />Revise abstract</Link>
                </Button>
              )}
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
      {!mailboxVerified && pendingCoauthor > 0 && (
        <Card>
          <CardContent className="flex flex-wrap items-center justify-between gap-3 py-5 text-sm">
            <span>You are listed as co-author on {pendingCoauthor} abstract{pendingCoauthor === 1 ? "" : "s"}. Confirm your email address to view {pendingCoauthor === 1 ? "it" : "them"} (read-only).</span>
            <Button size="sm" onClick={sendVerify} disabled={sendingVerify}>Send confirmation link</Button>
          </CardContent>
        </Card>
      )}
      {coAuthored.length > 0 && (
        <section className="space-y-4 pt-4">
          <div>
            <h2 className="text-2xl font-semibold">Abstracts where you are co-author</h2>
            <p className="mt-1 text-sm text-muted-foreground">Read-only. Only the submitting author can edit or withdraw these abstracts.</p>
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
                  {({ oral: "accepted for an oral presentation", revise: "minor revision requested", reject: "not accepted" } as Record<string, string>)[decisions[a.id].decision]}
                  {decisions[a.id].note && <p className="mt-1 text-muted-foreground">{decisions[a.id].note}</p>}
                </div>
              )}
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