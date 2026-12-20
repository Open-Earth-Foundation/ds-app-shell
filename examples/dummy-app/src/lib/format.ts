// One way to write numbers and dates, on the server and in the browser alike
// (fixed locale and time zone, so the HTML and the hydrated page agree).

const whole = new Intl.NumberFormat("en-GB", { maximumFractionDigits: 0 });
const oneDecimal = new Intl.NumberFormat("en-GB", { maximumFractionDigits: 1, minimumFractionDigits: 1 });

/** 1477300 → "1,477,300" */
export const tonnes = (value: number) => whole.format(value);

/** 0.5494 → "54.9 %" */
export const share = (part: number, total: number) => (total > 0 ? `${oneDecimal.format((part / total) * 100)} %` : "–");

/** −2.4 → "−2.4 %", with a real minus sign. */
export const signedPercent = (value: number) => `${value < 0 ? "−" : "+"}${oneDecimal.format(Math.abs(value))} %`;

/** −9300 → "−9,300" */
export const signedTonnes = (value: number) => `${value < 0 ? "−" : "+"}${whole.format(Math.abs(value))}`;

const upToOne = new Intl.NumberFormat("en-GB", { maximumFractionDigits: 1 });

/** At most one decimal, for thousands of tonnes: "1,477.3", "1,500" */
export const upToOneDecimal = (value: number) => upToOne.format(value);

/** One decimal, e.g. emissions per person: "4.3" */
export const decimal = (value: number) => oneDecimal.format(value);

/** Percentage change from `before` to `after`, or null without a base. */
export const change = (after: number, before: number | undefined) =>
  before && before > 0 ? ((after - before) / before) * 100 : null;

export const day = (date: Date) => date.toLocaleDateString("en-GB", { dateStyle: "long", timeZone: "UTC" });

export const moment = (date: Date) =>
  date.toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "UTC" }) + " UTC";
