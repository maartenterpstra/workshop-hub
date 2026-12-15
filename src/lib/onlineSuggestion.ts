/** An abstract not chosen as a talk is suggested for online publication when its average reaches the threshold. */
export function suggestOnline(avg: number | null, decision: string | undefined, threshold: number) {
  return avg != null && avg >= threshold && decision !== "oral" && decision !== "online";
}
