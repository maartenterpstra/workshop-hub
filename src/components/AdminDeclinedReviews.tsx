import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { supabase } from "@/integrations/supabase/client";
import { formatAbstractNumber } from "@/lib/abstractNumber";
import ReassignmentHistory from "@/components/ReassignmentHistory";

type Row = { assignment_id: string; abstract_id: string; abstract_number: number | null; title: string; reviewer_email: string; reviewer_name: string | null; decline_reason: string | null; active_reviewers: number };

type Conflict = { assignment_id: string; abstract_id: string; abstract_number: number | null; title: string; reviewer_name: string | null; reviewer_email: string; has_review: boolean };

const AdminDeclinedReviews = () => {
  const [rows, setRows] = useState<Row[]>([]);
  const [conflicts, setConflicts] = useState<Conflict[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const [tick, setTick] = useState(0);
  const load = () => {
    supabase.rpc("admin_declined_reviews").then(({ data }) => setRows((data as Row[]) ?? []));
    supabase.rpc("admin_author_conflicts").then(({ data }) => setConflicts((data as Conflict[]) ?? []));
    setTick((t) => t + 1);
  };
  const fixConflict = async (id: string) => {
    setBusy(id);
    const { error } = await supabase.rpc("resolve_author_conflict", { _assignment_id: id });
    setBusy(null);
    if (error) toast.error(error.message); else { toast.success("Reviewer replaced."); load(); }
  };
  useEffect(() => { load(); }, []);
  const reassign = async (id: string) => {
    setBusy(id);
    const { error } = await supabase.rpc("reassign_review", { _assignment_id: id });
    setBusy(null);
    if (error) toast.error(error.message); else { toast.success("Assigned to another reviewer."); load(); }
  };
  return (
    <div className="space-y-6">
    <Card className={conflicts.length ? "border-accent" : undefined}>
      <CardHeader>
        <CardTitle>Reviewers who are authors</CardTitle>
        <CardDescription>Active assignments where the reviewer is the submitter or a listed author (same email or same name). These must be reassigned.</CardDescription>
      </CardHeader>
      <CardContent>
        {conflicts.length === 0 ? <p className="text-sm text-muted-foreground">No reviewer is an author of an abstract they review.</p> : (
          <table className="w-full text-sm">
            <thead className="bg-muted text-left"><tr><th className="p-2">Abstract</th><th className="p-2">Reviewer to replace</th><th className="p-2" /></tr></thead>
            <tbody>
              {conflicts.map((c) => (
                <tr key={c.assignment_id} className="border-t">
                  <td className="p-2"><span className="font-mono text-xs">{formatAbstractNumber(c.abstract_number, c.abstract_id)}</span> {c.title}</td>
                  <td className="p-2"><Badge className="bg-accent text-accent-foreground mr-2">Needs reassignment</Badge>{c.reviewer_name ?? "—"}<div className="text-xs text-muted-foreground">{c.reviewer_email}{c.has_review ? " · review already submitted" : ""}</div></td>
                  <td className="p-2"><Button size="sm" onClick={() => fixConflict(c.assignment_id)} disabled={busy === c.assignment_id || c.has_review}>Reassign</Button></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </CardContent>
    </Card>
    <Card>
      <CardHeader>
        <CardTitle>Declined reviews</CardTitle>
        <CardDescription>Reviewers who declined an abstract (e.g. conflict of interest). Reassign picks a topic-matched reviewer with the lowest load.</CardDescription>
      </CardHeader>
      <CardContent>
        {rows.length === 0 ? <p className="text-sm text-muted-foreground">No declined reviews.</p> : (
          <table className="w-full text-sm">
            <thead className="bg-muted text-left"><tr><th className="p-2">Abstract</th><th className="p-2">Declined by</th><th className="p-2">Reason</th><th className="p-2">Active reviewers</th><th className="p-2" /></tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.assignment_id} className="border-t">
                  <td className="p-2"><span className="font-mono text-xs">{formatAbstractNumber(r.abstract_number, r.abstract_id)}</span> {r.title}</td>
                  <td className="p-2">{r.reviewer_name ?? "—"}<div className="text-xs text-muted-foreground">{r.reviewer_email}</div></td>
                  <td className="p-2">{r.decline_reason ?? "—"}</td>
                  <td className="p-2">{r.active_reviewers < 5 ? <Badge variant="destructive">{r.active_reviewers} (&lt; 5)</Badge> : r.active_reviewers}</td>
                  <td className="p-2">{r.active_reviewers < 5 && <Badge className="bg-accent text-accent-foreground mb-1 block w-fit">Needs reassignment</Badge>}<Button size="sm" onClick={() => reassign(r.assignment_id)} disabled={busy === r.assignment_id}>Reassign</Button></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </CardContent>
    </Card>
    <ReassignmentHistory reloadKey={tick} />
    </div>
  );
};
export default AdminDeclinedReviews;
