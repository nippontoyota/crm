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

const dateFmt = new Intl.DateTimeFormat("en-IN", { day: "2-digit", month: "short", year: "numeric", timeZone: "Asia/Kolkata" });
const dateTimeFmt = new Intl.DateTimeFormat("en-IN", {
  day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Kolkata",
});

export const formatDate = (d: Date) => dateFmt.format(d);
export const formatDateTime = (d: Date) => dateTimeFmt.format(d);
