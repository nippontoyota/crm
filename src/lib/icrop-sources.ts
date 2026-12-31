/**
 * i-CROP Source1 (`#Source1ListId`) and Source2 (`#Source2ListId`) option values.
 * Source2 cascades on Source1 — each entry's `subSources` is the list that appears
 * when the matching Source1 is chosen in i-CROP. Data mirrors the i-CROP activity-result
 * capture (automation/field-entry-details.md · "Sub-sources by mode") and
 * activity-result-section.md.
 */
export type IcropSource = {
  value: string;
  label: string;
  subSources: { value: string; label: string }[];
};

export const ICROP_SOURCES: IcropSource[] = [
  {
    value: "1", label: "Walk-In",
    subSources: [
      { value: "116", label: "Referral Existing Customer" },
      { value: "117", label: "Referral Friends/Relatives" },
      { value: "118", label: "Print Advertisement" },
      { value: "119", label: "Television Advertisement" },
      { value: "120", label: "Promotional Events" },
      { value: "121", label: "Direct Sales Agent" },
      { value: "122", label: "Corporate Activities" },
      { value: "123", label: "Promotional Mailers/SMS" },
      { value: "124", label: "Drive The Nation Activities" },
      { value: "125", label: "UIO Contact" },
      { value: "126", label: "SPG Promotion" },
      { value: "127", label: "Third Party Website/Car Portal" },
      { value: "128", label: "Social Media" },
      { value: "129", label: "Radio" },
      { value: "130", label: "Dealership Sneak Preview" },
    ],
  },
  {
    value: "101", label: "TKM CAC",
    subSources: [
      { value: "109", label: "Others" },
      { value: "58", label: "TKM - Web" },
      { value: "65", label: "TKM – TServ" },
      { value: "66", label: "TKM – U Trust" },
      { value: "59", label: "TKM - Database" },
      { value: "60", label: "TKM - Chat" },
      { value: "61", label: "TKM - Tele In" },
    ],
  },
  {
    value: "102", label: "Dealer CAC Call-Out",
    subSources: [
      { value: "77", label: "Referral Existing Customer" },
      { value: "78", label: "Referral Friends/Relatives" },
      { value: "79", label: "UIO Contact" },
      { value: "80", label: "Database" },
      { value: "81", label: "Dealer CR" },
    ],
  },
  {
    value: "103", label: "Dealer CAC Call-In",
    subSources: [
      { value: "66", label: "Referral Existing Customer" },
      { value: "138", label: "Dealer Website" },
      { value: "67", label: "Referral Friends/Relatives" },
      { value: "68", label: "Print Advertisement" },
      { value: "69", label: "Television Advertisement" },
      { value: "70", label: "Promotional Events" },
      { value: "71", label: "Direct Sales Agent" },
      { value: "72", label: "Corporate Activities" },
      { value: "73", label: "Promotional Mailers/SMS" },
      { value: "74", label: "Drive The Nation Activities" },
      { value: "75", label: "UIO Contact" },
      { value: "76", label: "SPG Promotion" },
      { value: "77", label: "Third Party Website/Car Portal" },
      { value: "78", label: "Social Media" },
      { value: "79", label: "Radio" },
    ],
  },
  {
    value: "104", label: "Sales Team Call-Out/In",
    subSources: [
      { value: "62", label: "Referral Toyota Employees" },
      { value: "63", label: "Referral Existing Customer" },
      { value: "64", label: "Referral Friends/Relatives" },
      { value: "65", label: "Print Advertisement" },
      { value: "66", label: "Television Advertisement" },
      { value: "67", label: "Promotional Events" },
      { value: "68", label: "RISE" },
      { value: "69", label: "Direct Sales Agent" },
      { value: "70", label: "Corporate Activities" },
      { value: "71", label: "Promotional Mailers/SMS" },
      { value: "72", label: "Drive The Nation Activities" },
      { value: "73", label: "UIO Contact" },
      { value: "74", label: "SPG Promotion" },
      { value: "75", label: "Third Party Website/Car Portal" },
      { value: "76", label: "Social Media" },
      { value: "77", label: "Radio" },
      { value: "78", label: "Database" },
    ],
  },
  {
    value: "105", label: "TKM Digital",
    subSources: [
      { value: "26", label: "TKM - Online Retail Sales" },
      { value: "60", label: "Hyperlocal" },
      { value: "53", label: "TKM - CDP" },
      { value: "22", label: "TKM Verified" },
      { value: "54", label: "TKM- Aggregator" },
      { value: "55", label: "TKM Airport OOH" },
      { value: "1", label: "TKM - Web" },
      { value: "21", label: "SBI YONO Offer" },
      { value: "66", label: "TKM - Hyperlocal Spotlight" },
      { value: "67", label: "TKM - Hyperlocal Organic" },
      { value: "65", label: "TKM - CSC VLE" },
      { value: "64", label: "TKM - Voice Bot" },
      { value: "57", label: "TKM Social Media" },
      { value: "2", label: "TKM - WhatsApp" },
      { value: "3", label: "TKM - Event" },
      { value: "4", label: "TKM - ISL" },
      { value: "5", label: "TKM - ISL WhatsApp" },
      { value: "6", label: "TKM - TMS" },
      { value: "7", label: "TKM - SBU" },
      { value: "8", label: "TKM - eBook" },
    ],
  },
  {
    value: "106", label: "Dealer Digital",
    subSources: [
      { value: "92", label: "Promotional Mailers/SMS" },
      { value: "93", label: "Third Party Website/Car Portal" },
      { value: "94", label: "Social Media" },
      { value: "95", label: "Dealer Website" },
      { value: "96", label: "WhatsApp" },
    ],
  },
  {
    value: "107", label: "UIO Lead (Service)",
    subSources: [
      { value: "2", label: "Referral" },
      { value: "1", label: "Repurchase" },
    ],
  },
  {
    value: "109", label: "UIO Calling",
    subSources: [
      { value: "1", label: "UIO (Sales)" },
    ],
  },
  {
    value: "99999", label: "eCare",
    subSources: [
      { value: "1", label: "Ecare" },
      { value: "2", label: "ACN" },
      { value: "3", label: "Micro Collision" },
      { value: "4", label: "All(Combination)" },
    ],
  },
  {
    value: "100000003", label: "Cold Call (Visit)/Field Visit",
    subSources: [
      { value: "188", label: "Referral Existing Customer" },
      { value: "189", label: "Referral Friends/Relatives" },
      { value: "190", label: "RISE" },
      { value: "191", label: "UIO Contact" },
      { value: "192", label: "Database" },
    ],
  },
  {
    value: "700000007", label: "Event",
    subSources: [
      { value: "9108", label: "Promotional Events" },
      { value: "10594", label: "Airia Gurgaon" },
      { value: "10593", label: "MGF Metropolis Mall" },
      { value: "10592", label: "Pacific Mall" },
      { value: "10591", label: "The Great India Place" },
      { value: "9284", label: "TKM – TServ" },
      { value: "10589", label: "Select City Walk" },
      { value: "10588", label: "DLF Mall Of India Gaur City" },
      { value: "10587", label: "V3S" },
      { value: "10586", label: "DLF Emporio" },
      { value: "10585", label: "DLF Chanakya" },
      { value: "10590", label: "DLF Promenade" },
      { value: "9109", label: "Drive The Nation Activities" },
      { value: "9110", label: "Corporate Activities" },
      { value: "9111", label: "Fleet Connect & Meet" },
      { value: "9112", label: "CPC- Depot Display" },
      { value: "9113", label: "GeM Promotion" },
      { value: "9114", label: "SPG Promotion" },
      { value: "9115", label: "CSD Display (Depot/URC)" },
      { value: "9116", label: "TKM - Mall Display" },
      { value: "9117", label: "TKM - Airport Display" },
      { value: "9118", label: "TKM - Event" },
    ],
  },
  {
    value: "700000014", label: "Dealer Website",
    subSources: [{ value: "64", label: "Dealer Callback" }],
  },
];

export const ICROP_SOURCE_LABEL: Record<string, string> = Object.fromEntries(
  ICROP_SOURCES.map((s) => [s.value, s.label]),
);
export const ICROP_SUB_SOURCE_LABEL = (sourceValue: string | null | undefined, subValue: string | null | undefined): string | null => {
  if (!sourceValue || !subValue) return null;
  const parent = ICROP_SOURCES.find((s) => s.value === sourceValue);
  return parent?.subSources.find((s) => s.value === subValue)?.label ?? null;
};
