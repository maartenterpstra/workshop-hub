/** Shared wording for provisional SOC decisions and reserved DOIs (Excel export and Word programme). */
// The stored value "online" means an online poster; "poster" means a physical poster.
export type DecisionLike = { abstract_id: string; decision: string; note?: string | null; confirmed_at?: string | null; emailed_at?: string | null };
export type PublicationLike = { abstract_id: string | null; environment: string; doi: string | null; status?: string | null };

export { DECISION_LABEL } from "@/lib/decisionFormats";
import { DECISION_LABEL } from "@/lib/decisionFormats";
export const decisionLabel = (d?: DecisionLike | null) => (d ? DECISION_LABEL[d.decision] ?? d.decision : "");
export const decisionStatus = (d?: DecisionLike | null) => (!d ? "" : d.emailed_at ? "Emailed" : d.confirmed_at ? "Confirmed" : "Draft");

export const DOI_PENDING = "to be assigned";

/** The DOI reserved for an abstract: the real (production) one wins; a sandbox number is labelled as a test DOI. */
export function provisionalDoi(pubs: PublicationLike[], abstractId: string): { doi: string | null; test: boolean } {
  const mine = pubs.filter((p) => p.abstract_id === abstractId && p.doi);
  const real = mine.find((p) => p.environment === "production");
  if (real) return { doi: real.doi, test: false };
  const test = mine[0];
  return test ? { doi: test.doi, test: true } : { doi: null, test: false };
}

export const doiText = (pubs: PublicationLike[], abstractId: string) => {
  const d = provisionalDoi(pubs, abstractId);
  return d.doi ? (d.test ? `${d.doi} (test DOI)` : d.doi) : DOI_PENDING;
};
