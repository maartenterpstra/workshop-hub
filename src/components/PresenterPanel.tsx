import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";

type Author = { id: string; name: string; affiliation: string | null; is_presenting: boolean; is_substitute: boolean; on_behalf_of_name: string | null; author_order: number };

/** Lets the submitter or presenting author of an accepted talk choose who presents it. */
export function PresenterPanel({ abstractId }: { abstractId: string }) {
  const [authors, setAuthors] = useState<Author[]>([]);
  const [pick, setPick] = useState("");
  const [person, setPerson] = useState({ name: "", affiliation: "", email: "" });
  const [busy, setBusy] = useState(false);
  const load = async () => {
    const { data } = await supabase.from("abstract_authors").select("id, name, affiliation, is_presenting, is_substitute, on_behalf_of_name, author_order").eq("abstract_id", abstractId).order("author_order");
    setAuthors((data ?? []) as Author[]);
  };
  useEffect(() => { load(); }, [abstractId]);
  const current = authors.find((a) => a.is_presenting);
  const save = async () => {
    setBusy(true);
    const args = pick === "other"
      ? { _abstract_id: abstractId, _person: person }
      : { _abstract_id: abstractId, _author_id: pick };
    const { error } = await supabase.rpc("set_presenter", args as never);
    setBusy(false);
    if (error) return toast.error(error.message);
    toast.success("Presenter updated. The programme shows the change.");
    setPick(""); setPerson({ name: "", affiliation: "", email: "" }); load();
  };
  return (
    <div className="mx-6 mb-3 space-y-2 rounded-md border border-border p-3 text-sm">
      <p><span className="font-semibold">Presenter: </span>{current ? `${current.name}${current.on_behalf_of_name && current.is_substitute ? ` on behalf of ${current.on_behalf_of_name}` : ""}${current.affiliation ? ` · ${current.affiliation}` : ""}` : "—"}</p>
      <div className="flex flex-wrap items-center gap-2">
        <select aria-label="New presenter" className="h-9 rounded-md border border-input bg-background px-2" value={pick} onChange={(e) => setPick(e.target.value)}>
          <option value="">Change presenter…</option>
          {authors.filter((a) => !a.is_substitute && !a.is_presenting).map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
          <option value="other">Someone not on the author list…</option>
        </select>
        {pick && pick !== "other" && <Button size="sm" disabled={busy} onClick={save}>Save</Button>}
      </div>
      {pick === "other" && (
        <div className="grid gap-2 sm:grid-cols-3">
          <Input placeholder="Name" value={person.name} onChange={(e) => setPerson({ ...person, name: e.target.value })} />
          <Input placeholder="Affiliation" value={person.affiliation} onChange={(e) => setPerson({ ...person, affiliation: e.target.value })} />
          <Input placeholder="Email (optional)" type="email" value={person.email} onChange={(e) => setPerson({ ...person, email: e.target.value })} />
          <Button size="sm" className="sm:col-span-3 w-fit" disabled={busy || person.name.trim().length < 2} onClick={save}>Save presenter</Button>
        </div>
      )}
      <p className="text-xs text-muted-foreground">Changes are possible until 1 March 2027. The programme will show "presenter on behalf of original presenter".</p>
    </div>
  );
}
