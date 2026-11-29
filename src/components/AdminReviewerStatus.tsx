import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Loader2, Mail } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";

type Row = { reviewer_id: string; email: string; full_name: string | null; last_sign_in_at: string | null; must_change_password: boolean; assigned: number; reviewed: number };

const AdminReviewerStatus = () => {
  const [rows, setRows] = useState<Row[]>([]);
  const [preview, setPreview] = useState<number | null>(null);
  const [mode, setMode] = useState<"all" | "failed" | "single">("all");
  const [email, setEmail] = useState("");
  const [failedCount, setFailedCount] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);

  const [remaining, setRemaining] = useState<number | null>(null);
  const load = () => supabase.rpc("admin_reviewer_status").then(({ data, error }) => {
    if (error) toast.error("Reviewer status could not be loaded.");
    setRows((data as Row[]) ?? []);
  });
  const refreshFailed = () => supabase.functions.invoke("invite-reviewers", { body: { dryRun: true, mode: "failed" } })
    .then(({ data }) => setFailedCount(typeof data?.failedCount === "number" ? data.failedCount : null));
  useEffect(() => { load(); refreshFailed(); }, []);

  const call = async (dryRun: boolean, m = mode) => {
    setMode(m);
    setBusy(true);
    const { data, error } = await supabase.functions.invoke("invite-reviewers", { body: { dryRun, mode: m, email: m === "single" ? email : undefined } });
    setBusy(false);
    if (error || data?.error) { toast.error(data?.error ?? "Request failed."); return; }
    if (dryRun) { setPreview(data.count); setRemaining(data.remaining ?? null); }
    else { toast.success(`Sent ${data.sent} invitation(s)${data.failed ? `, ${data.failed} failed` : ""}${data.skipped ? `, ${data.skipped} held back by the daily limit (send again tomorrow)` : ""}.`); setPreview(null); load(); refreshFailed(); }
  };
  const [notify, setNotify] = useState<{ kind: "open" | "reminder"; email?: string; count: number; remaining: number | null } | null>(null);
  const callNotify = async (kind: "open" | "reminder", dryRun: boolean, one?: string) => {
    setBusy(true);
    const { data, error } = await supabase.functions.invoke("notify-reviewers", { body: { kind, dryRun, email: one || undefined } });
    setBusy(false);
    if (error || data?.error) { toast.error(data?.error ?? "Request failed."); return; }
    if (dryRun) setNotify({ kind, email: one, count: data.count, remaining: data.remaining ?? null });
    else { toast.success(`Sent ${data.sent} email(s)${data.failed ? `, ${data.failed} failed` : ""}${data.skipped ? `, ${data.skipped} held back by the daily limit (send again tomorrow)` : ""}.`); setNotify(null); }
  };
  const resendInvite = async (addr: string) => {
    setBusy(true);
    const { data, error } = await supabase.functions.invoke("invite-reviewers", { body: { dryRun: false, mode: "single", email: addr } });
    setBusy(false);
    if (error || data?.error) toast.error(data?.error ?? "Request failed.");
    else toast.success(data.sent ? `Invitation sent to ${addr}.` : `Invitation to ${addr} failed.`);
    load(); refreshFailed();
  };

  const label = mode === "failed" ? "whose last invitation failed" : mode === "single" ? `(${email})` : "who haven't signed in and weren't invited in the last 24 hours";

  const signedIn = rows.filter((r) => r.last_sign_in_at).length;
  return (
    <Card>
      <CardHeader>
        <CardTitle>Reviewer status</CardTitle>
        <CardDescription>{rows.length} reviewers · {signedIn} signed in · {rows.filter((r) => !r.must_change_password).length} password set</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          {preview === null ? (
            <>
              <Button onClick={() => call(true, "all")} disabled={busy}>
                {busy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Mail className="mr-2 h-4 w-4" />}Send reviewer invitations
              </Button>
              <Button variant="secondary" onClick={() => call(true, "failed")} disabled={busy || !failedCount}>
                Resend to failed only{failedCount !== null ? ` (${failedCount})` : ""}
              </Button>
              <Input className="w-64" type="email" placeholder="reviewer@email" value={email} onChange={(e) => setEmail(e.target.value)} />
              <Button variant="outline" onClick={() => call(true, "single")} disabled={busy || !email.includes("@")}>Send to one reviewer</Button>
            </>
          ) : (
            <>
              <span className="text-sm">Invite {preview} reviewer(s) {label} (password link, deadline, guide)?{remaining !== null && ` ${remaining} emails left today${preview > remaining ? `; only ${remaining} will be sent now` : ""}.`}</span>
              <Button onClick={() => call(false)} disabled={busy || preview === 0}>{busy && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Confirm and send</Button>
              <Button variant="outline" onClick={() => setPreview(null)} disabled={busy}>Cancel</Button>
            </>
          )}
        </div>
        <div className="rounded border p-3 space-y-2">
          <div className="text-sm font-medium">Email reviewers with a confirmed panel</div>
          {notify === null ? (
            <div className="flex flex-wrap items-center gap-2">
              <Button onClick={() => callNotify("open", true)} disabled={busy}><Mail className="mr-2 h-4 w-4" />Reviews are open</Button>
              <Button variant="secondary" onClick={() => callNotify("reminder", true)} disabled={busy}>Reminder (unfinished reviews only)</Button>
              <Button variant="outline" onClick={() => callNotify("open", true, email)} disabled={busy || !email.includes("@")}>"Reviews are open" to the email above</Button>
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm">Send "{notify.kind === "open" ? "Reviews are open" : "Reminder"}" to {notify.count} reviewer(s){notify.email ? ` (${notify.email})` : ""}? Each email gives their number of abstracts, the 15 December 12:00 deadline and a link to aiinrt.org/review.{notify.remaining !== null && ` ${notify.remaining} emails left today${notify.count > notify.remaining ? `; only ${notify.remaining} will be sent now` : ""}.`}</span>
              <Button onClick={() => callNotify(notify.kind, false, notify.email)} disabled={busy || notify.count === 0}>{busy && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Confirm and send</Button>
              <Button variant="outline" onClick={() => setNotify(null)} disabled={busy}>Cancel</Button>
            </div>
          )}
        </div>
        <div className="max-h-96 overflow-auto rounded border">
          <table className="w-full text-sm">
            <thead className="bg-muted text-left"><tr><th className="p-2">Reviewer</th><th className="p-2">Signed in</th><th className="p-2">Password set</th><th className="p-2">Assigned</th><th className="p-2">Reviews</th></tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.reviewer_id} className="border-t">
                  <td className="p-2"><div className="font-medium">{r.full_name ?? "—"}</div><div className="text-xs text-muted-foreground">{r.email}</div></td>
                  <td className="p-2">{r.last_sign_in_at ? <Badge>Yes</Badge> : <span className="flex items-center gap-2"><Badge variant="outline">No</Badge><Button size="sm" variant="ghost" onClick={() => resendInvite(r.email)} disabled={busy}>Send again</Button></span>}</td>
                  <td className="p-2">{r.must_change_password ? <Badge variant="outline">No</Badge> : <Badge>Yes</Badge>}</td>
                  <td className="p-2">{r.assigned}</td>
                  <td className="p-2">{r.reviewed}/{r.assigned}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </CardContent>
    </Card>
  );
};
export default AdminReviewerStatus;
