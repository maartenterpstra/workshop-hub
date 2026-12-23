/** The abstracts sender is not an inbox; automatic replies go to Matteo. */
export const WORKSHOP_REPLY_TO = "M.Maspero@umcutrecht.nl";

/** Custom author messages retain their already-validated sending admin address. */
export function emailReplyTo(senderEmail?: string | null): string {
  return senderEmail || WORKSHOP_REPLY_TO;
}