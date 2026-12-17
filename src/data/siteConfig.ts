// Site-wide configuration and content
export const siteConfig = {
  title: "Artificial Intelligence in Radiotherapy",
  subtitle: "2027 Workshop",
  dates: "1–2 April 2027",
  location: "UMC Utrecht & Princess Máxima Center",
  registrationDeadline: "1 March 2027",

  // Phase / status flags for 2027 — keep these in sync with the timeline
  callForAbstractsOpens: "1 September 2026",
  abstractSubmissionDeadline: "1 December 2026",
  // Exact closing moment (matches the server-side submission_closes_at)
  abstractSubmissionDeadlineIso: "2026-12-01T12:00:00+01:00",
  abstractDecisionsOn: "around 17 December 2026",
  authorResponseDeadline: "15 January 2027",
  programmeDisclaimer: "The programme is subject to modification until 15 January 2027, depending on presenting authors' availability.",
  consentedAbstractsOn: "after 15 January 2027",
  doisAvailableOn: "after 2 April 2027",
  registrationOpensOn: "1 October 2026",

  // Confirmed registration fees — final prices, they will not change
  prices: {
    academiaPerDay: 100,
    vendorPerDay: 150,
    dinnerPerPerson: 65,
  },

  // Registration is handled on a separate site for 2027; leave empty until live.
  externalRegistrationUrl: "https://aiinrt2027.prinsesmaximacentrum-events.nl/",

  contact: {
    name: "Matteo Maspero & Maarten Terpstra",
    email: "M.Maspero@umcutrecht.nl",
    email2: "M.L.Terpstra-5@umcutrecht.nl",
    department: "Department of Radiotherapy",
    institution: "UMC Utrecht",
    linkedin: "https://www.linkedin.com/in/ai-in-radiotherapy-461969432/"
  },

  organizers: [
    { name: "Matteo Maspero", institution: "UMC Utrecht" },
    { name: "Maarten Terpstra", institution: "UMC Utrecht" },
    // PMC organizer(s) to be added
  ],

  // Previous-edition archive
  previousEditionUrl: "/2026/index.html",

  // Related phiRO virtual special issue
  /** Public address used in all sign-in / password-reset email links. */
  authSiteUrl: "https://aiinrt.org",
  specialIssueUrl:
    "https://www.sciencedirect.com/special-issue/338195/development-and-clinical-implementation-of-artificial-intelligence-in-radiotherapy",

  // Legacy fields (kept so old Registration.tsx logic keeps compiling until rewritten this turn)
  registrationFormUrl: "",
  registrationFormUrlNotify: "",
};
