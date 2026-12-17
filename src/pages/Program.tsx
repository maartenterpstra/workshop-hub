import { useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Calendar, MapPin, Archive, AlertCircle, Clock, Download, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Link, useNavigate } from "react-router-dom";
import { siteConfig } from "@/data/siteConfig";
import { programDays, programNotice, type ExpertTalk, type Keynote, type ProgramDay } from "@/data/program";
import { toast } from "sonner";
import { usePublishedAbstracts, type Publication } from "@/hooks/usePublishedAbstracts";
import { AbstractDialog } from "@/components/AbstractDialog";
import { AuthorLine } from "@/components/AuthorLine";
import { usePublicSchedule, type PublicSlot } from "@/hooks/usePublicSchedule";
import { shiftedProgramme, countTalks, sessions } from "@/lib/proposeSchedule";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { ChevronDown } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";

const KeynoteRow = ({ time, label, k }: { time: string; label: string; k: Keynote }) => (
  <Dialog>
    <DialogTrigger asChild>
      <button className="w-full text-left px-3 py-3 bg-secondary/5 hover:bg-secondary/10 transition-colors">
        <div className="flex gap-3 text-sm">
          <span className="font-mono text-xs font-semibold text-muted-foreground w-24 shrink-0 pt-0.5">{time}</span>
          <p className="font-semibold text-secondary">{label}</p>
        </div>
        <div className="mt-3 flex items-center gap-3 border-l-2 border-secondary p-3">
          <img src={k.avatarUrl} alt={k.speaker} loading="lazy" className="h-16 w-16 shrink-0 rounded-full object-cover object-top" />
          <div className="min-w-0">
            <span className="inline-block rounded-sm bg-secondary px-2 py-0.5 text-xs font-semibold text-secondary-foreground">Keynote</span>
            <p className="mt-1.5 text-sm font-semibold text-foreground">{k.speaker}</p>
            <p className="text-xs text-muted-foreground">{k.affiliation}</p>
            <p className="mt-1 text-sm text-foreground">{k.title}</p>
            <p className="mt-0.5 text-xs font-medium text-secondary">View bio & abstract</p>
          </div>
        </div>
      </button>
    </DialogTrigger>
    <DialogContent className="max-w-lg max-h-[85vh] overflow-y-auto">
      <DialogHeader>
        <div className="flex items-center gap-4">
          <img src={k.avatarUrl} alt={k.speaker} className="h-20 w-20 rounded-full object-cover object-top" />
          <div>
            <DialogTitle>{k.speaker}</DialogTitle>
            <DialogDescription>{label} · {time}{k.affiliation ? ` · ${k.affiliation}` : ""}</DialogDescription>
          </div>
        </div>
      </DialogHeader>
      <div className="space-y-4 text-sm">
        <div>
          <h4 className="font-semibold text-foreground mb-1">{k.title}</h4>
        </div>
        <div>
          <h4 className="font-semibold text-foreground mb-1">Biography</h4>
          <p className="text-muted-foreground">{k.bio || "Coming soon."}</p>
        </div>
        <div>
          <h4 className="font-semibold text-foreground mb-1">Abstract</h4>
          <p className="text-muted-foreground">{k.abstract || "Coming soon."}</p>
        </div>
        {k.profileUrl && (
          <a href={k.profileUrl} target="_blank" rel="noopener noreferrer" className="inline-block text-sm font-medium text-primary underline underline-offset-2">
            {k.profileLabel ?? "Profile"} ↗
          </a>
        )}
      </div>
    </DialogContent>
  </Dialog>
);


const TalkAvatar = ({ t }: { t: ExpertTalk }) => (
  <div className="h-16 w-16 shrink-0 rounded-full bg-gradient-to-br from-primary/20 to-secondary/20 flex items-center justify-center text-base font-bold text-primary overflow-hidden">
    {t.avatarUrl ? (
      <img src={t.avatarUrl} alt={t.speaker} loading="lazy" className="h-16 w-16 rounded-full object-cover object-top" />
    ) : (
      t.initials
    )}
  </div>
);

const TalkRow = ({ x, session, publication }: { x: PublicSlot; session: string; publication: Publication | null }) => {
  const [open, setOpen] = useState(false);
  const presenter = x.presenter ? `${x.presenter}${x.on_behalf_of ? ` on behalf of ${x.on_behalf_of}` : ""}` : null;
  return (
    <li className="py-1.5 text-sm" data-testid="programme-talk">
      <Collapsible>
        <div className="flex gap-3">
          <span className="font-mono text-xs text-muted-foreground w-24 shrink-0 pt-0.5">{x.start_time}–{x.end_time}</span>
          <span className="min-w-0 flex-1">
            <button type="button" className="text-left text-primary hover:underline" onClick={() => setOpen(true)}>{x.title}</button>
            {presenter && <span className="block text-xs text-muted-foreground"><span className="font-medium text-foreground">{presenter}</span>{x.presenter_affiliation ? ` · ${x.presenter_affiliation}` : ""}</span>}
          </span>
          <CollapsibleTrigger asChild><Button size="sm" variant="ghost" className="h-7 px-2 text-xs shrink-0 [&[data-state=open]>svg]:rotate-180">Authors<ChevronDown size={14} className="transition-transform" /></Button></CollapsibleTrigger>
        </div>
        <CollapsibleContent className="mt-2 ml-0 sm:ml-[6.75rem] rounded-md border border-border p-3">
          <AuthorLine authors={x.authors ?? []} />
        </CollapsibleContent>
      </Collapsible>
      <AbstractDialog open={open} onOpenChange={setOpen} showLink
        item={{ title: x.title, kind: "oral", session, time: `${x.start_time}–${x.end_time}`, presenter, presenterAffiliation: x.presenter_affiliation,
          authors: x.authors ?? [], doi: x.doi, slug: publication ? x.publication_slug : null, publication }} />
    </li>
  );
};

const DaySchedule = ({ day, slots, publications }: { day: ProgramDay; slots: PublicSlot[]; publications: Publication[] }) => (
  <div className="min-w-0">
    <h3 className="font-semibold text-foreground mb-3">
      {day.label} <span className="text-muted-foreground font-normal">— {day.date}</span>
    </h3>
    <div className="overflow-hidden rounded-lg border border-border divide-y divide-border">
      {day.rows.map((r, i) =>
        r.kind === "item" ? (
          <div key={r.time + i} className={`flex gap-3 px-3 py-2 text-sm ${i % 2 === 0 ? "bg-muted/30" : "bg-background"}`}>
            <span className="font-mono text-xs text-muted-foreground w-24 shrink-0 pt-0.5">{r.time}</span>
            <div className="min-w-0">
              <span className="text-foreground">{r.label}</span>
              {r.location && <span className="text-foreground"> — {r.location}</span>}
              {r.mapsUrl && (
                <a
                  href={r.mapsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="ml-2 inline-flex items-center gap-1 text-xs text-primary hover:underline"
                >
                  <MapPin className="h-3 w-3" />
                  Google Maps directions
                </a>
              )}
            </div>
          </div>
        ) : r.kind === "keynote" ? (
          <KeynoteRow key={r.label} time={r.time} label={r.label} k={r.keynote} />
        ) : (
          <div key={r.id} className="px-3 py-3 bg-background">
            <div className="flex gap-3 text-sm">
              <span className="font-mono text-xs font-semibold text-muted-foreground w-24 shrink-0 pt-0.5">{r.time}</span>
              <div className="min-w-0">
                <p className="font-semibold text-primary">
                  <span className="font-mono mr-2">{r.id}</span>
                  {r.title}
                </p>
                <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                  <span className="font-medium text-foreground">Chairs:</span>{" "}
                  {r.chairs.map((chair, index) => (
                    <span key={chair.name}>
                      <span className="font-medium text-foreground">{chair.name}</span>
                      {` — ${chair.affiliation}${index < r.chairs.length - 1 ? "; " : ""}`}
                    </span>
                  ))}
                </p>
              </div>
            </div>
            <div className="mt-3 flex gap-3 border-l-2 border-primary bg-primary/5 p-3">
              <TalkAvatar t={r.talk} />
              <div className="min-w-0">
                <span className="inline-block rounded-sm bg-primary px-2 py-0.5 text-xs font-semibold text-primary-foreground">
                  Expert talk
                </span>
                <p className="mt-1.5 text-sm font-semibold leading-snug text-primary">{r.talk.title}</p>
                <p className="mt-1 text-sm font-semibold text-foreground">{r.talk.speaker}</p>
                <p className="text-xs text-muted-foreground">{r.talk.affiliation}</p>
              </div>
            </div>
            {slots.some((x) => x.session_id === r.id && x.kind === "oral") ? (
              <ul className="mt-2 divide-y divide-border">
                {slots.filter((x) => x.session_id === r.id && x.kind === "oral").map((x) => (
                  <TalkRow key={x.title} x={x} session={`${r.id} ${r.title}`} publication={publications.find((p) => p.slug === x.publication_slug) ?? null} />
                ))}
              </ul>
            ) : (
              <p className="mt-2 text-xs italic text-muted-foreground">+ 5 proffered papers (to be announced)</p>
            )}
          </div>
        ),
      )}
    </div>
  </div>
);

const PosterRow = ({ x, session, publication }: { x: PublicSlot; session: string; publication: Publication | null }) => {
  const [open, setOpen] = useState(false);
  return (
    <li className="border-t border-border py-4 first:border-t-0 first:pt-0 last:pb-0">
      <button type="button" className="text-left font-semibold text-primary hover:underline" onClick={() => setOpen(true)}>{x.title}</button>
      <AuthorLine authors={x.authors ?? []} className="mt-2" />
      {x.doi && <p className="mt-2 font-mono text-xs text-muted-foreground">DOI {x.doi}</p>}
      <AbstractDialog open={open} onOpenChange={setOpen} showLink
        item={{ title: x.title, kind: x.kind, session, authors: x.authors ?? [], doi: x.doi,
          slug: publication ? x.publication_slug : null, publication }} />
    </li>
  );
};

const PosterSection = ({ kind, slots, publications }: { kind: "poster" | "online"; slots: PublicSlot[]; publications: Publication[] }) => {
  const items = slots.filter((x) => x.kind === kind);
  if (!items.length) return null;
  const physical = kind === "poster";
  return (
    <Card className="shadow-card border-0 mb-8" data-testid={physical ? "physical-posters" : "online-posters"}>
      <CardHeader>
        <CardTitle>{physical ? "Physical posters" : "Online posters"} ({items.length})</CardTitle>
        <CardDescription>{physical
          ? "Presented at the venue, grouped by session. Each DOI archives the abstract only; poster files are collected separately."
          : "Grouped by session. No physical poster space is required; PCs are available during breaks for attending authors who wish to discuss their work."}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {sessions.map((s) => {
          const group = items.filter((x) => x.session_id === s.id).sort((a, b) => a.title.localeCompare(b.title));
          if (!group.length) return null;
          const session = `${s.id} ${s.title}`;
          return (
            <section key={s.id} aria-labelledby={`${kind}-${s.id}`}>
              <h3 id={`${kind}-${s.id}`} className="mb-3 font-semibold text-primary">{session} <span className="font-normal text-muted-foreground">({group.length})</span></h3>
              <ul>{group.map((x) => <PosterRow key={`${x.kind}-${x.title}`} x={x} session={session} publication={publications.find((p) => p.slug === x.publication_slug) ?? null} />)}</ul>
            </section>
          );
        })}
      </CardContent>
    </Card>
  );
};

const Program = () => {
  const { data: publications = [] } = usePublishedAbstracts();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const slots = usePublicSchedule();
  const published = slots.some((x) => x.kind === "oral");

  const handlePdf = async () => {
    setBusy(true);
    try {
      const { downloadProgramPdf } = await import("@/lib/programPdf");
      await downloadProgramPdf();
    } catch (e) {
      console.error(e);
      toast.error("Could not create the PDF. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="py-16 px-4">
      <div className="container max-w-6xl">
        <div className="text-center mb-12">
          <h1 className="text-4xl md:text-5xl font-bold mb-4 text-foreground">Program</h1>
          <Button asChild variant="link"><Link to="/abstracts">Published abstracts & citations</Link></Button>
          <p className="text-xl text-muted-foreground mb-2">{siteConfig.dates}</p>
          <p className="text-muted-foreground flex items-center justify-center gap-2">
            <MapPin className="h-4 w-4" />
            {siteConfig.location}
          </p>
        </div>

        {publications.some(p=>p.kind==='invited') && <div className="mb-8 border-b border-border pb-6"><h2 className="text-lg font-semibold mb-2">Invited talk abstracts</h2><ul className="space-y-2">{publications.filter(p=>p.kind==='invited').map(p=><li key={p.slug}><Link className="text-primary underline" to={'/abstracts/'+p.slug}>{p.title}</Link></li>)}</ul></div>}
        <Alert className="mb-8 border-primary/50 bg-primary/5">
          <AlertCircle className="h-4 w-4 text-primary" />
          <AlertDescription className="text-base">
            {published ? "Published programme, including accepted talks and both poster formats." : programNotice}{" "}
            <span className="block mt-2 font-medium">{siteConfig.programmeDisclaimer}</span>
            <span className="block mt-1 text-sm">
              Presented work can be developed into a full paper for the{" "}
              <a href={siteConfig.specialIssueUrl} target="_blank" rel="noopener noreferrer" className="text-primary underline">
                phiRO virtual special issue on AI in radiotherapy
              </a>.
            </span>
          </AlertDescription>
        </Alert>

        <div className="mb-8 rounded-lg border border-border bg-muted/30 p-4 text-sm text-muted-foreground" data-testid="publication-timeline">
          <strong className="text-foreground">Publication timeline:</strong> authors respond by 15 January 2027. Consented abstract text and author PDFs with figures appear after 15 January; DOI links become available after 2 April 2027.
        </div>

        <Card className="shadow-card border-0 mb-8">
          <CardHeader>
            <CardTitle className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-lg bg-primary/10 flex items-center justify-center">
                <Calendar className="h-5 w-5 text-primary" />
              </div>
              Format
            </CardTitle>
            <CardDescription className="text-base">
              A two-day scientific symposium organised along the clinical workflow. Endorsed by ESTRO.
            </CardDescription>
          </CardHeader>
          <CardContent className="text-muted-foreground">
            <p>
              Accepted work may be a talk, a physical poster or an online poster. Online posters need no physical space; PCs are available during breaks for discussion.
            </p>
            <p className="mt-3">
              Six 90-minute sessions in clinical-workflow order. Each session opens with a{" "}
              <strong className="text-foreground">30-minute invited state-of-the-art talk</strong>{" "}
              (low self-reference), followed by{" "}
              <strong className="text-foreground">five proffered papers</strong> (9 min + 3 min
              discussion). One <strong className="text-foreground">cross-disciplinary keynote</strong>{" "}
              closes each day.
            </p>
          </CardContent>
        </Card>

        <Card className="shadow-card border-0 mb-8">
          <CardHeader className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4 space-y-0">
            <div className="space-y-1.5">
              <CardTitle className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-lg bg-primary/10 flex items-center justify-center">
                  <Clock className="h-5 w-5 text-primary" />
                </div>
                Programme
              </CardTitle>
              <CardDescription>{published ? "Published programme — subject to modification until 15 January 2027." : "Provisional — subject to change."}</CardDescription>
            </div>
            <Button onClick={handlePdf} disabled={busy} variant="outline">
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
              Download programme (PDF)
            </Button>
          </CardHeader>
          <CardContent className="grid min-w-0 grid-cols-1 gap-6 lg:grid-cols-2">
            {shiftedProgramme(programDays, countTalks(slots.filter((x) => x.kind === "oral").map((x) => ({ sessionId: x.session_id })))).map((d) => (
              <DaySchedule key={d.label} day={d} slots={slots} publications={publications} />
            ))}
          </CardContent>
        </Card>


        <PosterSection kind="poster" slots={slots} publications={publications} />
        <PosterSection kind="online" slots={slots} publications={publications} />

        <div className="mb-8">
          <Button onClick={() => navigate("/submission")}>See Call for Abstracts</Button>
        </div>

        <Card className="bg-muted/30 border-0">
          <CardContent className="pt-6">
            <div className="flex flex-col sm:flex-row gap-4 sm:items-center sm:justify-between">
              <div>
                <h3 className="text-lg font-semibold mb-1 text-foreground flex items-center gap-2">
                  <Archive className="h-5 w-5 text-muted-foreground" />
                  Previous edition (2026)
                </h3>
                <p className="text-sm text-muted-foreground">
                  Full 2026 programme, speakers, and venue details are archived.
                </p>
              </div>
              <Button variant="outline" asChild>
                <a href={siteConfig.previousEditionUrl}>View 2026 archive</a>
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default Program;
