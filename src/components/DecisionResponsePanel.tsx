import { useEffect, useState } from "react";
import { CalendarCheck, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import { DECISION_LABEL, type AcceptedDecision } from "@/lib/decisionFormats";
import { formatAmsterdam } from "@/lib/formatDate";

export type DecisionResponse = {
  abstract_id: string;
  attendance: "attending" | "not_attending";
  publication_consent: boolean;
  original_decision: AcceptedDecision;
  responded_at: string;
};

export function DecisionResponsePanel({ abstractId, decision, response, closesAt, allowClosed = false, onSaved }: {
  abstractId: string;
  decision: AcceptedDecision;
  response?: DecisionResponse;
  closesAt: string | null;
  allowClosed?: boolean;
  onSaved: (decision: AcceptedDecision, response: DecisionResponse) => void;
}) {
  const [attending, setAttending] = useState<boolean | null>(response ? response.attendance === "attending" : null);
  const [consent, setConsent] = useState(response?.publication_consent ?? false);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    setAttending(response ? response.attendance === "attending" : null);
    setConsent(response?.publication_consent ?? false);
  }, [response]);
  const closed = !allowClosed && (!closesAt || new Date(closesAt).getTime() <= Date.now());
  const original = response?.original_decision ?? decision;

  const save = async () => {
    if (attending === null) return toast.error("Choose whether a presenter will attend.");
    if (!consent) return toast.error("Confirm the authors' permission for abstract publication under CC BY 4.0.");
    setBusy(true);
    const { data, error } = await supabase.rpc("respond_to_decision", {
      _abstract_id: abstractId,
      _attending: attending,
      _publication_consent: consent,
    });
    setBusy(false);
    if (error) return toast.error(error.message);
    const row = Array.isArray(data) ? data[0] : data;
    const nextDecision = (row?.decision ?? decision) as AcceptedDecision;
    const nextResponse: DecisionResponse = {
      abstract_id: abstractId,
      attendance: attending ? "attending" : "not_attending",
      publication_consent: true,
      original_decision: original,
      responded_at: row?.responded_at ?? new Date().toISOString(),
    };
    onSaved(nextDecision, nextResponse);
    toast.success(nextDecision !== decision
      ? `Response saved. New format: ${DECISION_LABEL[nextDecision]}.`
      : "Attendance and publication permission saved.");
  };

  return (
    <section className="mx-6 mb-4 space-y-4 rounded-md border border-secondary/40 bg-secondary/5 p-4" aria-label="Decision response">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 font-semibold"><CalendarCheck className="h-4 w-4 text-secondary" />Your response is required</h3>
        {response && <Badge variant="outline">Saved {formatAmsterdam(new Date(response.responded_at))}</Badge>}
      </div>
      <p className="text-sm text-muted-foreground">
        Respond by {closesAt ? formatAmsterdam(new Date(closesAt)) : "15 January 2027, 23:59 Amsterdam time"}.
        {decision !== "online" && " If nobody attends, this contribution becomes an online poster."}
      </p>
      <fieldset disabled={closed || busy} className="space-y-2">
        <legend className="mb-2 text-sm font-medium">
          {decision === "online" ? "Do you expect to attend and use a discussion PC during the breaks?" : "Will you or a co-author present this work in Utrecht?"}
        </legend>
        <label className="flex items-center gap-2 text-sm"><input type="radio" name={`attendance-${abstractId}`} checked={attending === true} onChange={() => setAttending(true)} />{decision === "online" ? "Yes, I expect to attend" : "Yes, a presenter will attend"}</label>
        <label className="flex items-center gap-2 text-sm"><input type="radio" name={`attendance-${abstractId}`} checked={attending === false} onChange={() => setAttending(false)} />No, nobody will present in Utrecht</label>
      </fieldset>
      <label className="flex items-start gap-2 text-sm">
        <Checkbox disabled={closed || busy} checked={consent} onCheckedChange={(v) => setConsent(v === true)} />
        <span>I confirm that all authors permit publication of the abstract PDF, title and author names under <strong>CC BY 4.0</strong>, including archival on Zenodo with a DOI. This concerns the abstract only; poster files will be collected separately later.</span>
      </label>
      {response && response.original_decision !== decision && (
        <p className="text-sm text-secondary">Originally accepted as: {response ? DECISION_LABEL[response.original_decision] : DECISION_LABEL[original]}.</p>
      )}
      {closed ? <p className="text-sm text-destructive">The response deadline has passed. Contact the organisers for a correction.</p> : (
        <Button size="sm" onClick={save} disabled={busy}>{busy && <Loader2 className="h-4 w-4 animate-spin" />}{response ? "Update response" : "Save response"}</Button>
      )}
    </section>
  );
}
