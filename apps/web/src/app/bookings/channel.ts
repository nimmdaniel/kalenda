/** Flyer and channel tags stored on the booking. */
export function channelLine(answers: Record<string, string> | undefined): string | null {
  if (!answers) return null;
  const parts = [answers.utm_source, answers.utm_medium, answers.utm_campaign].filter(
    (part): part is string => Boolean(part && part.trim()),
  );
  return parts.length ? parts.join(" · ") : null;
}
