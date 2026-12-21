// Dates as the shell's pages show them. In UTC, so a page reads the same
// whichever time zone the server runs in.

const DAY = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });

/** "21 Dec 2026" */
export function formatDate(iso: string): string {
  return DAY.format(new Date(iso));
}
