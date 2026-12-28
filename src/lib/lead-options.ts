import type { LeadStatus, SoStatus } from "@prisma/client";

export const COLLECT_QUALIFIED_ADDRESS = false;

export const LEAD_SOURCES = [
  "Tele-in",
  "CAC TeleOut",
  "Meta",
  "CarWale",
  "CarDekho",
  "Google",
  "Website",
  "Walk-in",
  "Sales Cold Call",
  "Service Reference",
  "Referral",
  "Excel Upload",
  "Marketing Agent",
  "CAC",
  "Other",
] as const;

export const MANUAL_LEAD_SOURCES = ["Tele-in", "CAC TeleOut"] as const;

export const TELE_IN_SUB_SOURCES = [
  "REFERENCE",
  "WORD OF MOUTH",
  "CAC INITIATIVE",
  "CARDEKHO",
  "CARWALE",
  "DISPLAY EVENT",
  "EXISTING CUSTOMER",
  "FACEBOOK",
  "GOOGLE",
  "HOARDINGS",
  "INSTAGRAM",
  "NEWSPAPER",
  "NIPPON WEBSITE",
  "NOT DISCLOSED",
  "OLX",
  "RADIO",
  "SELF RESEARCH",
  "TEAM BHP",
  "TKM WEB",
  "TV ADVERTISEMENTS",
  "WHATSAPP CHAT",
  "YOUTUBE",
] as const;

/** Known legacy upload values that map directly to a Tele-in sub-source. */
export const LEGACY_TELE_IN_SUB_SOURCES: Record<string, (typeof TELE_IN_SUB_SOURCES)[number]> = {
  google: "GOOGLE",
  cardekho: "CARDEKHO",
  carwale: "CARWALE",
  referral: "REFERENCE",
  website: "NIPPON WEBSITE",
};

/** User-facing source label shared by lead tables and dashboard reports. */
export function leadSourceLabel(source: string, leadSubSource?: string | null, additionalSources: string[] = []): string {
  const token = source.trim().toLocaleUpperCase("en-US");
  const normalizedSubSource = leadSubSource
    ? TELE_IN_SUB_SOURCES.find(value => value.toLocaleUpperCase("en-US") === leadSubSource.trim().toLocaleUpperCase("en-US"))
    : undefined;
  const directSubSource = TELE_IN_SUB_SOURCES.find(value => value.toLocaleUpperCase("en-US") === token);
  const subSource = normalizedSubSource ?? directSubSource ?? LEGACY_TELE_IN_SUB_SOURCES[source.trim().toLocaleLowerCase("en-US")];
  const primary = subSource ? `Tele-in · ${subSource}` : source;
  const extra = [...new Set(additionalSources.map(value => value.trim()).filter(Boolean))]
    .filter(value => value.toLocaleUpperCase("en-US") !== primary.toLocaleUpperCase("en-US"));
  return [primary, ...extra].join(" · ");
}

/** Sources a Sales Officer can pick when adding a lead themselves. */
export const SO_LEAD_SOURCES = ["Walk-in", "Sales Cold Call", "Service Reference"] as const;

export const LOST_REASONS = [
  "Invalid Number",
  "Wrong Number",
  "DND",
  "Just enquired",
  "Service",
  "Used car",
  "No Response",
  "Mock Call",
  "Plan Dropped",
  "Existing Enq",
  "Duplicate Lead",
  "Not interested",
  "Did not enquire",
  "Lost to co-dealer",
  "Lost to competition",
  "Low Budget",
  "Out of Territory",
  "Not Eligible",
  "Job Enquiry",
] as const;

/** Lost reasons that need an extra typed detail, with the question to ask. */
export const LOST_DETAIL_PROMPT: Partial<Record<(typeof LOST_REASONS)[number], string>> = {
  "Lost to co-dealer": "Which dealer?",
  "Lost to competition": "Which brand & model?",
};

export const PENDING_REASONS = [
  "RNR",
  "Not Reachable",
  "Switched Off",
  "Busy",
  "Disconnecting the call",
  "Temporary out of Service",
  "Call me back",
  "Incoming call facility not available",
  "Out of Network",
  "Plan Postponed",
] as const;

export const CUSTOMER_PROFILES = ["Salaried", "Business", "Self Employed", "Doctor", "Govt Employee"] as const;
export const LEAD_CATEGORIES = ["Hot", "Warm", "Cold"] as const;
export const PURCHASE_PLANS = ["Immediate", "1-2 Months", "2-3 Months", "3+ Months"] as const;
export const FINANCE_OPTIONS = ["Inhouse", "Out-House", "Cash"] as const;
export const TEST_DRIVE_TYPES = ["Home Test Drive", "Showroom Visit", "Not Required"] as const;
export const TRADE_IN_OPTIONS = ["First Time", "Replacement", "Additional"] as const;
export const OWNERSHIP_TYPES = ["1st Owner", "2nd Owner", "3rd Owner", "4th Owner or more"] as const;

/// Mirrors i-CROP's Title dropdown (Customer Detail form).
export const TITLES = [
  "Mr.", "Mrs.", "Ms.", "Miss.", "Dr.", "M/S", "General", "CAPTAIN", "COL.", "BRIG.", "Lt.Col.", "MAJ.", "CDR",
  "AIR CDR", "Air Marshal", "REV", "SHREE", "Swami", "MAHANT", "THE", "WING.CDR",
] as const;

/// Mirrors i-CROP's Customer Category dropdown.
export const CUSTOMER_CATEGORIES = ["Individual", "Institutional"] as const;

/// Mirrors i-CROP's Customer Subcategory1 dropdown, which depends on Customer Category.
export const CUSTOMER_SUBCATEGORIES: Record<(typeof CUSTOMER_CATEGORIES)[number], readonly string[]> = {
  Individual: ["Private Individual", "Corp Individual", "Fleet Individual", "Government Individual"],
  Institutional: ["Corporate", "Fleet", "Government", "Other Organization"],
};

export const STATUS_LABELS: Record<LeadStatus, string> = {
  FRESH: "Fresh",
  PENDING: "Pending",
  QUALIFIED: "Qualified",
  LOST: "Lost",
};

export const STATUS_BADGE: Record<LeadStatus, string> = {
  FRESH: "bg-sky-50 text-sky-700 ring-sky-200",
  PENDING: "bg-amber-50 text-amber-700 ring-amber-200",
  QUALIFIED: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  LOST: "bg-slate-100 text-slate-600 ring-slate-200",
};

export const CATEGORY_BADGE: Record<string, string> = {
  Hot: "bg-red-50 text-red-700 ring-red-200",
  Warm: "bg-orange-50 text-orange-700 ring-orange-200",
  Cold: "bg-blue-50 text-blue-700 ring-blue-200",
};

/* ---------- Sales Officer stage ---------- */

export const SO_FOLLOW_UP_REASONS = [
  "Call not Connected",
  "Discount Issue",
  "Delayed",
  "Test Drive",
  "Planning in Next Month",
  "Interested",
  "Busy on another call",
  "RNR",
  "Call me Back",
] as const;

export const SO_LOST_REASONS = ["Lost to Competition", "Finance Rejected", "Dropped", "Lost to Co-dealer", "Not Interested"] as const;

export const SO_LOST_DETAIL_PROMPT: Partial<Record<(typeof SO_LOST_REASONS)[number], string>> = {
  "Lost to Competition": "Which brand & model?",
  "Lost to Co-dealer": "Which dealer?",
};

export const SO_BOOKING_CANCEL_OTHER = "Other";
export const SO_BOOKING_CANCEL_REASONS = [
  "Customer Changed Mind",
  "Finance Rejected",
  "Lost to Competition",
  "Lost to Co-dealer",
  "Price / Discount Issue",
  "Delivery Delay",
  "Vehicle Not Available",
  SO_BOOKING_CANCEL_OTHER,
] as const;

export const SO_STATUS_LABELS: Record<SoStatus, string> = {
  FRESH: "Fresh",
  FOLLOW_UP: "Follow-up",
  LOST: "Lost",
  BOOKED: "Booked",
  RETAILED: "Retailed",
  BOOKING_CANCELLED: "Booking Cancelled",
};

export const SO_STATUS_BADGE: Record<SoStatus, string> = {
  FRESH: "bg-sky-50 text-sky-700 ring-sky-200",
  FOLLOW_UP: "bg-amber-50 text-amber-700 ring-amber-200",
  LOST: "bg-slate-100 text-slate-600 ring-slate-200",
  BOOKED: "bg-violet-50 text-violet-700 ring-violet-200",
  RETAILED: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  BOOKING_CANCELLED: "bg-rose-50 text-rose-700 ring-rose-200",
};

export const leadNo =(id: number) => `L-${String(id).padStart(5, "0")}`;
