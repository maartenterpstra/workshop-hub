import { useEffect, useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { supabase } from "@/integrations/supabase/client";
import { formatAbstractNumber } from "@/lib/abstractNumber";

type Row = { id: string; abstract_id: string; abstract_number: number | null; title: string; old_reviewer: string | null; new_reviewer: string | null; reason: string; changed_by: string | null; changed_at: string };

const fmt = (d: string) => new Date(d).toLocaleString("en-GB", { timeZone: "Europe/Amsterdam", day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });

const ReassignmentHistory = ({ reloadKey = 0 }: { reloadKey?: number }) => {
  const [rows, setRows] = useState<Row[]>([]);
  useEffect(() => { supabase.rpc("get_reassignment_history").then(({ data }) => setRows((data as Row[]) ?? [])); }, [reloadKey]);
  return (
    <Card>
      <CardHeader>
        <CardTitle>Reassignment history</CardTitle>
        <CardDescription>Every reviewer change on an abstract, newest first (Amsterdam time).</CardDescription>
      </CardHeader>
      <CardContent>
        {rows.length === 0 ? <p className="text-sm text-muted-foreground">No reassignments yet.</p> : (
          <ul className="space-y-1 text-sm">
            {rows.map((r) => (
              <li key={r.id} className="border-t pt-1">
                <span className="text-muted-foreground">{fmt(r.changed_at)}</span> — <span className="font-mono text-xs">{formatAbstractNumber(r.abstract_number, r.abstract_id)}</span>{" "}
                <strong>{r.old_reviewer ?? "—"}</strong> → <strong>{r.new_reviewer ?? <span className="text-accent">not yet reassigned</span>}</strong>
                {" "}(reason: {r.reason}){r.changed_by ? ` by ${r.changed_by}` : ""}
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
};
export default ReassignmentHistory;
