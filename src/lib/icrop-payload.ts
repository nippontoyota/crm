import { leadNo } from "./lead-options";

export type IcropGeo = { icropValue: string | null; name: string } | null;

export type BatchLeadRecord = {
  id: number;
  name: string;
  phone: string;
  customerCategory: string | null;
  customerSubCategory1: string | null;
  organizationName: string | null;
  firstName: string | null;
  lastName: string | null;
  title: string | null;
  address1: string | null;
  address2: string | null;
  address3: string | null;
  tradeIn: string | null;
  tradeInMake: string | null;
  tradeInModel: string | null;
  tradeInYear: number | null;
  tradeInKm: number | null;
  tradeInOwnership: string | null;
  icropMemo: string | null;
  icropCategory: string | null;
  icropSource: string | null;
  icropSubSource: string | null;
  icropContact: string | null;
  icropNext: string | null;
  branch: { id: string; name: string } | null;
  model: { name: string } | null;
  variant: { name: string } | null;
  salesOfficer: {
    id: string;
    name: string;
    icropId: string | null;
    icropPassword: string | null;
    branch: { id: string; name: string } | null;
  } | null;
  geoState: IcropGeo;
  geoDistrict: IcropGeo;
  geoCity: IcropGeo;
  geoLocation: IcropGeo;
};

export type BatchClaimItem = {
  /** Per-lead log id (IcropLog.id) — sent back on per-lead webhook callbacks. */
  jobId: string;
  queuedAt: Date;
  lead: BatchLeadRecord;
};

export type BatchLeadPayload = {
  /** Per-lead id to pass to /api/icrop/webhook as `jobId`. */
  jobId: string;
  leadId: number;
  leadNo: string;
  customerCategory: string | null;
  firstName: string | null;
  middleName: string | null;
  lastName: string | null;
  title: string | null;
  mobile: string;
  customerSubCategory1: string | null;
  organizationName: string | null;
  address1: string | null;
  address2: string | null;
  address3: string | null;
  state: IcropGeo;
  district: IcropGeo;
  city: IcropGeo;
  location: IcropGeo;
  gender: string | null;
  demandCode: string | null;
  demandStructure: string | null;
  tradeIn: string | null;
  tradeInMake: string | null;
  tradeInModel: string | null;
  tradeInKm: number | null;
  tradeInYear: number | null;
  tradeInOwnership: string | null;
  icropMemo: string | null;
  icropStatus: "21";
  icropCategory: string | null;
  icropSource: string | null;
  icropSubSource: string | null;
  icropContact: string | null;
  icropNext: string | null;
  model: string | null;
  variant: string | null;
};

export type BatchGroupPayload = {
  branch_id: string | null;
  branch_name: string | null;
  so_id: string | null;
  so_name: string | null;
  icrop_login_id: string | null;
  icrop_login_password: string | null;
  leads: BatchLeadPayload[];
};

export type BatchPayload = {
  /** Batch id (one admin upload). */
  jobId: string;
  date: string;
  timestamp: string;
  groups: BatchGroupPayload[];
};

function toBatchLead(jobId: string, lead: BatchLeadRecord): BatchLeadPayload {
  const parts = lead.name.trim().split(/\s+/);
  const firstName = lead.firstName ?? parts[0] ?? null;
  const lastName = lead.lastName ?? (parts.slice(1).join(" ") || null);
  const demandStructure = lead.tradeIn === "Yes" ? "Replacement" : lead.tradeIn;
  const demandCode =
    lead.tradeIn === "Yes" ? "2_1" :
    lead.tradeIn === "Additional" ? "1_0" :
    lead.tradeIn === "First Time" ? "0_0" : null;

  return {
    jobId,
    leadId: lead.id,
    leadNo: leadNo(lead.id),
    customerCategory: lead.customerCategory,
    firstName,
    // Not collected in CRM today; kept null so the contract shape stays stable.
    middleName: null,
    lastName,
    title: lead.title,
    mobile: lead.phone,
    customerSubCategory1: lead.customerSubCategory1,
    organizationName: lead.organizationName,
    address1: lead.address1,
    address2: lead.address2,
    address3: lead.address3,
    state: lead.geoState,
    district: lead.geoDistrict,
    city: lead.geoCity,
    location: lead.geoLocation,
    gender: null,
    demandCode,
    demandStructure,
    tradeIn: lead.tradeIn,
    tradeInMake: lead.tradeInMake,
    tradeInModel: lead.tradeInModel,
    tradeInKm: lead.tradeInKm,
    tradeInYear: lead.tradeInYear,
    tradeInOwnership: lead.tradeInOwnership,
    icropMemo: lead.icropMemo,
    icropStatus: "21",
    icropCategory: lead.icropCategory,
    icropSource: lead.icropSource,
    icropSubSource: lead.icropSubSource,
    icropContact: lead.icropContact,
    icropNext: lead.icropNext,
    model: lead.model?.name ?? null,
    variant: lead.variant?.name ?? null,
  };
}

/**
 * Build the batch envelope grouped by Sales Officer (login identity).
 * Worker flow: for each group -> login with icrop_login_id / icrop_login_password
 * -> upload group.leads -> logout -> next group.
 */
export function buildBatchPayload(params: { jobId: string; timestamp: Date; items: BatchClaimItem[] }): BatchPayload {
  const bySo = new Map<string, { group: Omit<BatchGroupPayload, "leads">; items: BatchClaimItem[] }>();

  for (const item of params.items) {
    const so = item.lead.salesOfficer;
    const key = so ? `so:${so.id}` : "unassigned";
    let entry = bySo.get(key);
    if (!entry) {
      const branchId = so?.branch?.id ?? item.lead.branch?.id ?? null;
      const branchName = so?.branch?.name ?? item.lead.branch?.name ?? null;
      entry = {
        group: {
          branch_id: branchId,
          branch_name: branchName,
          so_id: so?.id ?? null,
          so_name: so?.name ?? null,
          icrop_login_id: so?.icropId ?? null,
          icrop_login_password: so?.icropPassword ?? null,
        },
        items: [],
      };
      bySo.set(key, entry);
    }
    entry.items.push(item);
  }

  const sortedEntries = [...bySo.values()].sort((a, b) => {
    const byName = (a.group.so_name ?? "").localeCompare(b.group.so_name ?? "", "en");
    if (byName !== 0) return byName;
    return (a.group.so_id ?? "").localeCompare(b.group.so_id ?? "", "en");
  });

  const groups: BatchGroupPayload[] = sortedEntries.map((entry) => ({
    ...entry.group,
    leads: [...entry.items]
      .sort((a, b) => a.queuedAt.getTime() - b.queuedAt.getTime() || a.jobId.localeCompare(b.jobId))
      .map((item) => toBatchLead(item.jobId, item.lead)),
  }));

  return {
    jobId: params.jobId,
    date: params.timestamp.toISOString().slice(0, 10),
    timestamp: params.timestamp.toISOString(),
    groups,
  };
}
