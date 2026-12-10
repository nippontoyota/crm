// All follow-up dates are calendar days in India time (IST, UTC+05:30).
const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;

/** "YYYY-MM-DD" for the current day in IST. */
export function todayIST(): string {
  return new Date(Date.now() + IST_OFFSET_MS).toISOString().slice(0, 10);
}

/** Midnight IST of a "YYYY-MM-DD" day. */
export function fromDateInput(value: string): Date {
  return new Date(`${value}T00:00:00+05:30`);
}

/** "YYYY-MM-DD" (IST) for a stored date. */
export function toDateInput(d: Date): string {
  return new Date(d.getTime() + IST_OFFSET_MS).toISOString().slice(0, 10);
}

/** First instant of tomorrow in IST: follow-ups before this are due today or overdue. */
export function startOfTomorrowIST(): Date {
  return new Date(fromDateInput(todayIST()).getTime() + 24 * 60 * 60 * 1000);
}

export function startOfTodayIST(): Date {
  return fromDateInput(todayIST());
}

export function startOfMonthIST(): Date {
  return fromDateInput(todayIST().slice(0, 8) + "01");
}

export type DateRange = { from: string; to: string };

/**
 * From/To days picked in a list filter. Not in the URL at all = month to date (the default);
 * both present but empty = all time; one empty = open-ended on that side.
 */
export function dateRangeFrom(params: { from?: string; to?: string }): DateRange {
  if (params.from === undefined && params.to === undefined) return { from: todayIST().slice(0, 8) + "01", to: todayIST() };
  const valid = (v?: string) => (typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) && !isNaN(fromDateInput(v).getTime()) ? v : "");
  return { from: valid(params.from), to: valid(params.to) };
}

/** Database filter for a range, including the whole "to" day. Undefined when the range is all time. */
export function dateRangeWhere({ from, to }: DateRange): { gte?: Date; lt?: Date } | undefined {
  if (!from && !to) return undefined;
  return {
    ...(from && { gte: fromDateInput(from) }),
    ...(to && { lt: new Date(fromDateInput(to).getTime() + 24 * 60 * 60 * 1000) }),
  };
}

const dateFmt = new Intl.DateTimeFormat("en-IN", { day: "2-digit", month: "short", year: "numeric", timeZone: "Asia/Kolkata" });
const dateTimeFmt = new Intl.DateTimeFormat("en-IN", {
  day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Kolkata",
});

export const formatDate = (d: Date) => dateFmt.format(d);
export const formatDateTime = (d: Date) => dateTimeFmt.format(d);
