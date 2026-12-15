export function canCompleteReview(normalWindowOpen: boolean, expiresAt: string | undefined, alreadySubmitted: boolean, now = Date.now()): boolean {
  return normalWindowOpen || (!alreadySubmitted && !!expiresAt && now < Date.parse(expiresAt));
}