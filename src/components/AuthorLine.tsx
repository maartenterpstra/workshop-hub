import { groupAffiliations, type AuthorInput } from "@/lib/authorAffiliations";

/** Compact author list: names with superscript numbers, then each affiliation once. */
export function AuthorLine({ authors, className = "" }: { authors: AuthorInput[]; className?: string }) {
  const g = groupAffiliations(authors);
  if (!g.authors.length) return null;
  return (
    <div className={`space-y-1 ${className}`} data-testid="author-line">
      <p className="text-sm text-foreground">
        {g.authors.map((a, i) => (
          <span key={i}>
            {a.name}
            {a.refs.length > 0 && <sup className="ml-px text-[0.65em] text-muted-foreground">{a.refs.join(",")}</sup>}
            {i < g.authors.length - 1 ? ", " : ""}
          </span>
        ))}
      </p>
      {g.affiliations.length > 0 && (
        <p className="text-xs text-muted-foreground">
          {g.affiliations.map((aff, i) => (
            <span key={i} className="mr-3 inline-block"><sup className="mr-px text-[0.75em]">{i + 1}</sup>{aff}</span>
          ))}
        </p>
      )}
    </div>
  );
}
