import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { AlertCircle, FileText, CheckCircle2, Download } from "lucide-react";
import { Link } from "react-router-dom";
import { siteConfig } from "@/data/siteConfig";
import { useAppConfig } from "@/hooks/useAppConfig";
import docxTemplate from "@/assets/AIinRT2027_Abstract_Template.docx";
import texTemplate from "@/assets/AIinRT2027_Abstract_Template.tex";
import { formatAmsterdam } from "@/lib/formatDate";

const topics = [
  "Segmentation & Registration",
  "Reconstruction & Synthesis",
  "Foundation Models, Text, Explainability & Uncertainty",
  "Dose & Adaptive Workflows",
  "Clinical Predictions & Outcomes",
  "Implementation, QA & Ethics",
];
const Submission = () => {
  const { submissionOpen: isOpen, closesAt } = useAppConfig();
  const deadline = closesAt
    ? formatAmsterdam(closesAt)
    : siteConfig.abstractSubmissionDeadline;
  const isClosed = !isOpen && new Date() > new Date(closesAt ?? siteConfig.abstractSubmissionDeadlineIso);

  return (
    <div className="py-16 px-4">
      <div className="container max-w-4xl">
        <div className="text-center mb-12">
          <h1 className="text-4xl md:text-5xl font-bold mb-4 text-foreground">
            Abstract Submission
          </h1>
          <p className="text-xl text-muted-foreground">
            Call for abstracts — {siteConfig.title} {siteConfig.subtitle}
          </p>
        </div>

        <Alert
          className={
            isOpen
              ? "mb-8 border-green-500/50 bg-green-500/10 text-green-950 dark:text-green-100"
              : "mb-8 border-primary/50 bg-primary/5"
          }
        >
          {isOpen ? (
            <CheckCircle2 className="h-4 w-4 text-green-600 dark:text-green-400" />
          ) : (
            <AlertCircle className="h-4 w-4 text-primary" />
          )}
          <AlertDescription className="text-base">
            <strong className="text-foreground">
              {isOpen
                ? "Submissions are now open!"
                : isClosed
                  ? "Abstract submission is closed."
                  : `Submission opens ${siteConfig.callForAbstractsOpens}.`}
            </strong>{" "}
            {isClosed ? "Decisions will be communicated " : <>Deadline: {deadline}. Decisions communicated </>}
            {siteConfig.abstractDecisionsOn}.{" "}
            {!isClosed && <span className="block mt-2 text-foreground/90">
              Work that has been submitted to (or is under review at) another venue is welcome,
              provided it has <strong>not yet been presented by December 2026</strong>. Please disclose it on
              submission — this does not affect scoring.
            </span>}
            <span className="block mt-2 text-foreground/90">
              All authors are invited to submit a full paper to the{" "}
              <a href={siteConfig.specialIssueUrl} target="_blank" rel="noopener noreferrer" className="text-primary underline">
                phiRO virtual special issue on AI in radiotherapy
              </a>.
            </span>
          </AlertDescription>
        </Alert>

        <Card className="shadow-card border-0 mb-8">
          <CardHeader>
            <CardTitle className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-lg bg-primary/10 flex items-center justify-center">
                <Download className="h-5 w-5 text-primary" />
              </div>
              Download the abstract template
            </CardTitle>
            <CardDescription className="text-base">
              Use either the Word or LaTeX template — they define the required layout
              (max. two A4 pages — the second page for figures, tables and references — ~500 words, 1–2 display items, double-blind).
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-3">
            <Button asChild variant="outline">
              <a href={docxTemplate} download="AIinRT2027_Abstract_Template.docx">
                <Download className="mr-2 h-4 w-4" />
                Word template (.docx)
              </a>
            </Button>
            <Button asChild variant="outline">
              <a href={texTemplate} download="AIinRT2027_Abstract_Template.tex">
                <Download className="mr-2 h-4 w-4" />
                LaTeX template (.tex)
              </a>
            </Button>
          </CardContent>
        </Card>

        <Card className="shadow-card border-0 mb-8">
          <CardHeader>
            <CardTitle className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-lg bg-primary/10 flex items-center justify-center">
                <FileText className="h-5 w-5 text-primary" />
              </div>
              Submission rules & format
            </CardTitle>
            <CardDescription className="text-base">
              Please read carefully before submitting.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6 text-muted-foreground">
            <section>
              <h3 className="font-semibold text-foreground mb-2">Structured abstract</h3>
              <p>
                Prepare your abstract in the template, then on the submission platform paste
                the text of each section into a separate field:
              </p>
              <ul className="list-disc list-inside space-y-1 mt-2 text-sm">
                <li><strong className="text-foreground">Introduction / Purpose</strong> — clinical or technical problem and aim</li>
                <li><strong className="text-foreground">Materials & Methods</strong> — data, model, experimental setup</li>
                <li><strong className="text-foreground">Results</strong> — quantitative outcomes</li>
                <li><strong className="text-foreground">Conclusion</strong> — take-home message and outlook</li>
              </ul>
            </section>

            <section>
              <h3 className="font-semibold text-foreground mb-2">What you will provide on the form</h3>
              <p className="text-sm mb-2">
                The form asks for three things separately — please have them ready:
              </p>
              <ol className="list-decimal list-inside space-y-1 text-sm">
                <li>
                  <strong className="text-foreground">Abstract text</strong> copied from your template into the structured fields
                  (Introduction / Methods / Results / Conclusion).
                </li>
                <li>
                   <strong className="text-foreground">At least one figure or table</strong> uploaded separately as an image
                   (PNG or JPG) — up to <strong className="text-foreground">2 display items</strong> in total, one file each.
                </li>
                <li>
                  <strong className="text-foreground">Final compiled PDF</strong> of the full abstract (built from the
                  template) uploaded as a single file.
                </li>
              </ol>
            </section>

            <section>
              <h3 className="font-semibold text-foreground mb-2">Length & format constraints</h3>
              <ul className="list-disc list-inside space-y-1 text-sm">
                <li>
                  Target <strong className="text-foreground">500 words</strong> across the four sections
                  (excluding title, authors, captions, references). The submission form accepts up to{" "}
                  <strong className="text-foreground">600 words</strong> as a small margin.
                </li>
                 <li><strong className="text-foreground">1–2 display items are required</strong> (figures and/or tables combined).</li>
                <li>Compiled PDF: max. two A4 pages using the provided template (second page for figures, tables and references). No Word or LaTeX source is required.</li>
                <li>
                  <strong className="text-foreground">Double-blind:</strong> no author names, affiliations or
                  acknowledgements anywhere in the PDF. Author details are entered in the form only.
                </li>
              </ul>
            </section>

            <section>
              <h3 className="font-semibold text-foreground mb-2">Topics</h3>
              <p>Choose exactly one topic that best matches your work:</p>
              <ul className="grid sm:grid-cols-2 gap-1 mt-2 text-sm list-disc list-inside">
                {topics.map((t) => <li key={t}>{t}</li>)}
              </ul>
            </section>

            <section>
              <h3 className="font-semibold text-foreground mb-2">Authors</h3>
              <ul className="list-disc list-inside space-y-1 text-sm">
                <li>List all authors with affiliation and email on the form.</li>
                <li>Mark the <strong className="text-foreground">presenting author</strong>.</li>
                <li><strong className="text-foreground">Author names must not appear inside the PDF.</strong></li>
              </ul>
            </section>

            <section className="rounded-lg border border-secondary/40 bg-secondary/5 p-4">
              <h3 className="font-semibold text-foreground mb-1">
                Best-paper award — open access fee waived in phiRO
              </h3>
              <p className="text-sm">
                The best submission, selected according to the abstract score, will have the open access
                submission fee for{" "}
                <strong className="text-foreground">
                  Physics in Imaging and Radiation Oncology (phiRO)
                </strong>{" "}
                waived, upon participation to the upcoming AI in RT special issue.
              </p>
              <p className="text-sm mt-2">
                We warmly invite <strong className="text-foreground">all authors</strong> of accepted
                abstracts to develop their work into a full paper and submit it to the same special issue.
              </p>
              <a
                className="text-sm text-primary underline mt-2 inline-block"
                href={siteConfig.specialIssueUrl}
                target="_blank" rel="noopener noreferrer"
              >
                View the AI in RT special issue (phiRO)
              </a>
            </section>

            <section>
              <h3 className="font-semibold text-foreground mb-2">Review criteria</h3>
              <p>
                Each abstract is scored (1–5) by <strong className="text-foreground">at least five reviewers</strong> on:
              </p>
              <ul className="list-disc list-inside space-y-1 mt-2 text-sm">
                <li>Technical soundness</li>
                <li>Relevance to radiotherapy</li>
                <li>Novelty</li>
                <li>Reproducibility (data + code statement)</li>
                <li>Fit to session</li>
              </ul>
            </section>

            <section>
              <h3 className="font-semibold text-foreground mb-2">Keeping the review double-blind</h3>
              <ul className="list-disc list-inside space-y-1 text-sm">
                <li>No names, affiliations, emails or acknowledgements in the PDF, figures or abstract text.</li>
                <li>No institution or hospital names, logos or watermarks in figures or screenshots.</li>
                <li>Cite your own work in the third person ("Smith et al. showed"), not "our previous work".</li>
                <li>Avoid in-house software, trial or cohort names that identify your group; anonymise links and code repositories.</li>
                <li>Remove author information from the PDF and image file properties (metadata).</li>
              </ul>
            </section>

            <section className="rounded-lg border border-primary/30 bg-primary/5 p-4">
              <h3 className="font-semibold text-foreground mb-1">Language matters</h3>
              <p className="text-sm mb-2">
                We follow ESTRO's call to use balanced, patient-friendly wording. Please consider, for example:
              </p>
              <ul className="list-disc list-inside space-y-1 text-sm">
                <li>Toxicity → side effects or adverse events</li>
                <li>Dose constraints → dose guidance</li>
                <li>Organs at risk → organs of interest</li>
                <li>(Set-up) errors → (set-up) variations or misalignments</li>
                <li>Report the overall benefit–risk balance, not adverse events alone.</li>
              </ul>
              <a
                className="text-sm text-primary underline mt-2 inline-block"
                href="https://www.estro.org/Congresses/ESTRO-2027-(1)/Language-matters-A-call-to-change-the-p"
                target="_blank" rel="noopener noreferrer"
              >
                Read ESTRO's "Language matters" call
              </a>
            </section>

            <section>
              <h3 className="font-semibold text-foreground mb-2">Originality & disclosure</h3>
              <p className="text-sm mb-2">
                Our goal is a high-quality, science-focused meeting with a low threshold to
                participate. We <strong className="text-foreground">encourage submissions of work
                that is already submitted or under review elsewhere</strong>, as long as it has
                not yet been presented by December 2026.
              </p>
              <ul className="list-disc list-inside space-y-1 text-sm">
                <li>Disclose on the form where else the work is submitted, accepted or presented — this <strong className="text-foreground">will not impact scoring</strong> and is not shown to reviewers.</li>
                <li>Studies involving patient data must state ethical approval and data governance.</li>
                <li>Disclose funding and conflicts of interest.</li>
                <li>AI-use disclosure is mandatory ("None" is acceptable).</li>
              </ul>
            </section>
          </CardContent>
        </Card>

        <Card className="shadow-card border-0 mb-8">
          <CardHeader>
            <CardTitle className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-lg bg-secondary/10 flex items-center justify-center">
                <CheckCircle2 className="h-5 w-5 text-secondary" />
              </div>
              Ready to submit?
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 text-muted-foreground">
            <p>
              Sign in with your account to access the submission form. New authors can create
              an account in seconds.
            </p>
            <div className="flex flex-wrap gap-3">
              <Button asChild size="lg">
                <Link to="/my-abstracts">Manage my abstracts</Link>
              </Button>
              <Button asChild variant="outline" size="lg">
                <Link to="/signup">Create an account</Link>
              </Button>
            </div>
            <p className="text-sm">
              After the workshop, all authors are invited to submit a full paper to the{" "}
              <a href={siteConfig.specialIssueUrl} target="_blank" rel="noopener noreferrer" className="text-primary underline">
                phiRO virtual special issue
              </a>.
            </p>
            <p className="text-sm">
              Questions? See the Contact section in the footer.
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default Submission;
