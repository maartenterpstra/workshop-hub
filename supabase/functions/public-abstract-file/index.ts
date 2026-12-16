import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { z } from "npm:zod@4";
import { canAccessAbstract } from "../_shared/publication.ts";

const Query = z.object({ slug: z.string().regex(/^\d{1,6}$/) });
const json = (status = 404) => new Response(JSON.stringify({ error: "Abstract PDF not available." }), {
  status, headers: { ...corsHeaders, "Content-Type": "application/json" },
});

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "GET") return json(405);
  const parsed = Query.safeParse(Object.fromEntries(new URL(req.url).searchParams));
  if (!parsed.success) return json(400);
  const url = Deno.env.get("SUPABASE_URL");
  const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !key) return json(503);
  const admin = createClient(url, key);
  const number = Number(parsed.data.slug);

  const [{ data: cfg, error: cfgError }, { data: abstract, error: abstractError }] = await Promise.all([
    admin.from("app_config").select("schedule_published_at,abstracts_public_at").eq("id", true).single(),
    admin.from("abstracts").select("id,submitted_by,file_path,status,abstract_number").eq("abstract_number", number).maybeSingle(),
  ]);
  if (cfgError || abstractError || !cfg?.schedule_published_at || !abstract?.file_path || abstract.status === "withdrawn" || abstract.id === "00000000-0000-4000-a000-000000000001") return json();
  if (!abstract.file_path.startsWith(`${abstract.submitted_by}/`) || abstract.file_path.includes("..")) return json();

  const [{ data: decision, error: decisionError }, { data: response, error: responseError }, { data: revoked, error: revokedError }] = await Promise.all([
    admin.from("abstract_decisions").select("decision,confirmed_at").eq("abstract_id", abstract.id).maybeSingle(),
    admin.from("abstract_decision_responses").select("publication_consent").eq("abstract_id", abstract.id).maybeSingle(),
    admin.from("abstract_publications").select("id").eq("abstract_id", abstract.id).eq("environment", "production").eq("rights_confirmed", false).limit(1),
  ]);
  const accepted = !!decision?.confirmed_at && ["oral", "poster", "online"].includes(decision.decision);
  if (decisionError || responseError || revokedError || revoked?.length || !canAccessAbstract(cfg.abstracts_public_at, Date.now(), response?.publication_consent === true, accepted, true)) return json();

  const { data: file, error: fileError } = await admin.storage.from("abstracts").download(abstract.file_path);
  if (fileError || !file) return json();
  return new Response(file, {
    headers: {
      ...corsHeaders,
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="AIinRT2027-abstract-${String(number).padStart(3, "0")}.pdf"`,
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
});
