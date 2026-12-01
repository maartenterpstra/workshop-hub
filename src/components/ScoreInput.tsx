import { forwardRef } from "react";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { parseScoreKey } from "@/lib/reviewDraft";

interface Props {
  label: string;
  value: number | null;
  disabled?: boolean;
  onChange: (v: number) => void;
  onAdvance?: () => void;
}

/** Score 1–5 by clicking a button, typing a digit in the box, or the drop-down list. */
const ScoreInput = forwardRef<HTMLInputElement, Props>(({ label, value, disabled, onChange, onAdvance }, ref) => (
  <div className="flex flex-wrap items-center gap-2">
    <div role="radiogroup" aria-label={label} className="flex gap-1">
      {[1, 2, 3, 4, 5].map((n) => (
        <Button key={n} type="button" size="sm" role="radio" aria-checked={value === n} disabled={disabled}
          variant={value === n ? "default" : "outline"} className="h-9 w-9 p-0" onClick={() => onChange(n)}>
          {n}
        </Button>
      ))}
    </div>
    <input
      ref={ref}
      aria-label={`${label} — type 1 to 5`}
      inputMode="numeric"
      maxLength={1}
      disabled={disabled}
      value={value ?? ""}
      onChange={() => {}}
      onKeyDown={(e) => {
        if (e.ctrlKey || e.metaKey || e.altKey || ["Tab", "Shift"].includes(e.key)) return;
        e.preventDefault();
        const next = parseScoreKey(e.key, value);
        if (next !== value && next !== null) { onChange(next); onAdvance?.(); }
      }}
      className="h-9 w-10 rounded-md border border-input bg-background text-center text-sm focus:outline-none focus:ring-2 focus:ring-ring"
    />
    <Select value={value ? String(value) : ""} onValueChange={(v) => onChange(Number(v))} disabled={disabled}>
      <SelectTrigger className="h-9 w-24" aria-label={`${label} — list`}><SelectValue placeholder="List…" /></SelectTrigger>
      <SelectContent>{[1, 2, 3, 4, 5].map((n) => <SelectItem key={n} value={String(n)}>{n}</SelectItem>)}</SelectContent>
    </Select>
  </div>
));
ScoreInput.displayName = "ScoreInput";
export default ScoreInput;
