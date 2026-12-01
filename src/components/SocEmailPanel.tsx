import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Loader2, Mail, Paperclip, Send } from "lucide-react";
import { toast } from "sonner";
import { FunctionsHttpError } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";

const ALWAYS_CC = "m.maspero@umcutrecht.nl";
const SESSIONS = ["S1", "S2", "S3", "S4", "S5", "S6"];

const SocEmailPanel = () => {
  const { data: members = [] } = useQuery({
    queryKey: ["soc_members"],
    queryFn: async () => {
      const { data, error } = await supabase.from("soc_members").select("id, name, email, sessions").order("name");
      if (error) throw error;
      return data ?? [];
    },
  });
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [sending, setSending] = useState(false);

  if (!members.length) return null; // admins only (RLS)

  const toggle = (email: string) =>
    setSelected((s) => { const n = new Set(s); n.has(email) ? n.delete(email) : n.add(email); return n; });
  const pick = (emails: string[]) => setSelected(new Set(emails));

  const send = async () => {
    if (!selected.size || !subject.trim() || !body.trim()) { toast.error("Choose recipients, a subject and a message."); return; }
    if (file && file.size > 35 * 1024 * 1024) { toast.error("Attachment must be under 35 MB."); return; }
    if (!confirm(`Send to ${selected.size} SOC member(s), CC ${ALWAYS_CC}?`)) return;
    setSending(true);
    try {
      const attachments: string[] = [];
      if (file) {
        const path = `uploads/${crypto.randomUUID()}/${file.name.replace(/[^\w\-. ]/g, "_")}`;
        const { error } = await supabase.storage.from("soc-files").upload(path, file);
        if (error) throw error;
        attachments.push(path);
      }
      const { data, error } = await supabase.functions.invoke("send-soc-email", {
        body: { emails: [{ to: [...selected], subject, body, attachments }] },
      });
      if (error) throw new Error(error instanceof FunctionsHttpError ? await error.context.text() : error.message);
      if (data?.results?.[0]?.ok) { toast.success("Email sent."); setSubject(""); setBody(""); setFile(null); setSelected(new Set()); }
      else toast.error(data?.results?.[0]?.error ?? "Sending failed.");
    } catch (e: any) { toast.error(e.message ?? "Sending failed."); }
    finally { setSending(false); }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2"><Mail className="h-5 w-5" /> Email SOC</CardTitle>
        <CardDescription>Admins only. {ALWAYS_CC} is always in CC. Sends are listed in the sent-mail log.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="outline" onClick={() => pick(members.map((m) => m.email))}>All SOC</Button>
          {SESSIONS.map((s) => (
            <Button key={s} size="sm" variant="outline" onClick={() => pick(members.filter((m) => m.sessions.includes(s)).map((m) => m.email))}>{s} chairs</Button>
          ))}
          <Button size="sm" variant="ghost" onClick={() => pick([])}>Clear</Button>
        </div>
        <div className="grid gap-2 sm:grid-cols-2">
          {members.map((m) => (
            <label key={m.id} className="flex items-center gap-2 text-sm">
              <Checkbox checked={selected.has(m.email)} onCheckedChange={() => toggle(m.email)} />
              <span>{m.name}</span>
              {m.sessions.map((s) => <Badge key={s} variant="secondary">{s}</Badge>)}
            </label>
          ))}
        </div>
        <div className="space-y-2"><Label htmlFor="soc-subject">Subject</Label>
          <Input id="soc-subject" value={subject} maxLength={200} onChange={(e) => setSubject(e.target.value)} /></div>
        <div className="space-y-2"><Label htmlFor="soc-body">Message</Label>
          <Textarea id="soc-body" rows={8} value={body} maxLength={10000} onChange={(e) => setBody(e.target.value)} /></div>
        <div className="space-y-2"><Label htmlFor="soc-file" className="flex items-center gap-1"><Paperclip className="h-4 w-4" /> Attachment (optional, max 35 MB)</Label>
          <Input id="soc-file" type="file" onChange={(e) => setFile(e.target.files?.[0] ?? null)} /></div>
        <Button onClick={send} disabled={sending}>
          {sending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Send className="mr-2 h-4 w-4" />}
          Send to {selected.size} member(s)
        </Button>
      </CardContent>
    </Card>
  );
};

export default SocEmailPanel;
