import { makers } from "./icrop";
import { z } from "zod";
import {
  COLLECT_QUALIFIED_ADDRESS, CUSTOMER_CATEGORIES, CUSTOMER_PROFILES, CUSTOMER_SUBCATEGORIES, FINANCE_OPTIONS, LEAD_CATEGORIES,
  LOST_DETAIL_PROMPT, LOST_REASONS, OWNERSHIP_TYPES, PENDING_REASONS, PURCHASE_PLANS, SO_BOOKING_CANCEL_OTHER,
  SO_BOOKING_CANCEL_REASONS, SO_FOLLOW_UP_REASONS, SO_LOST_DETAIL_PROMPT, SO_LOST_REASONS, TEST_DRIVE_TYPES, TITLES,
  TRADE_IN_OPTIONS,
} from "./lead-options";
import { optionalString } from "./validation";
import { todayIST } from "./dates";

const followUpDate = z
  .string({ message: "Pick the next follow-up date" })
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Pick the next follow-up date")
  .refine((d) => d >= todayIST(), "Follow-up date can't be in the past");

const currentYear = new Date().getFullYear();

const addressSchema = z.object({
  address1: z.string({ message: "Enter the address" }).trim().min(2, "Enter the address").max(100),
  address2: optionalString(z.string().max(100)),
  address3: optionalString(z.string().max(100)),
  geoStateId: z.string({ message: "Select the state" }).min(1, "Select the state"),
  geoDistrictId: z.string({ message: "Select the district" }).min(1, "Select the district"),
  geoCityId: z.string({ message: "Select the city/town" }).min(1, "Select the city/town"),
  geoLocationId: z.string({ message: "Select the location" }).min(1, "Select the location"),
});

type TradeInFields = {
  tradeInMake?: string | null;
  tradeInModel?: string | null;
  tradeInYear?: string | null;
  tradeInKm?: string | null;
  tradeInOwnership?: string | null;
};

function validateTradeIn(d: TradeInFields, ctx: z.RefinementCtx) {
  if (!Object.hasOwn(makers, d.tradeInMake ?? ""))
    ctx.addIssue({ code: "custom", path: ["tradeInMake"], message: "Select a maker" });
  if (!Object.hasOwn(makers[d.tradeInMake ?? ""]?.choices ?? {}, d.tradeInModel ?? ""))
    ctx.addIssue({ code: "custom", path: ["tradeInModel"], message: "Select a matching model" });
  const year = Number(d.tradeInYear);
  if (!d.tradeInYear || !Number.isInteger(year) || year < 1998 || year > currentYear)
    ctx.addIssue({ code: "custom", path: ["tradeInYear"], message: `Enter a year between 1998 and ${currentYear}` });
  const km = Number(String(d.tradeInKm ?? "").replace(/,/g, ""));
  if (!d.tradeInKm || !Number.isInteger(km) || km < 0 || km > 2_000_000)
    ctx.addIssue({ code: "custom", path: ["tradeInKm"], message: "Enter km driven" });
  if (d.tradeInOwnership && !(OWNERSHIP_TYPES as readonly string[]).includes(d.tradeInOwnership))
    ctx.addIssue({ code: "custom", path: ["tradeInOwnership"], message: "Select ownership" });
}

export const UsedCarSchema = z
  .object({
    tradeInMake: z.string({ message: "Select a maker" }).min(1, "Select a maker"),
    tradeInModel: z.string({ message: "Select a matching model" }).min(1, "Select a matching model"),
    tradeInYear: z.string({ message: "Select model year" }).min(1, "Select model year"),
    tradeInKm: z.string({ message: "Enter km driven" }).min(1, "Enter km driven"),
    tradeInOwnership: optionalString(),
    branchId: z.string({ message: "Select the branch" }).min(1, "Select the branch"),
    remarks: optionalString(z.string().max(1000)),
  })
  .superRefine((d, ctx) => validateTradeIn(d, ctx));

export const QualifiedSchema = z
  .object({
    modelId: z.string({ message: "Select the model" }).min(1, "Select the model"),
    variantId: optionalString(),
    customerProfile: z.enum(CUSTOMER_PROFILES, { message: "Select the customer profile" }),
    leadCategory: z.enum(LEAD_CATEGORIES, { message: "Select Hot, Warm or Cold" }),
    customerLocation: z.string({ message: "Enter the customer location" }).trim().min(2, "Enter the customer location").max(100),
    nearestRto: z.string({ message: "Enter the nearest RTO" }).trim().min(2, "Enter the nearest RTO").max(60),
    purchasePlan: z.enum(PURCHASE_PLANS, { message: "Select the purchase plan" }),
    finance: z.enum(FINANCE_OPTIONS, { message: "Select finance" }),
    testDriveType: z.enum(TEST_DRIVE_TYPES, { message: "Select the test drive type" }),
    tradeIn: z.enum(TRADE_IN_OPTIONS, { message: "Select demand structure" }),
    tradeInMake: optionalString(z.string().max(40)),
    tradeInModel: optionalString(z.string().max(40)),
    tradeInYear: optionalString(),
    tradeInKm: optionalString(),
    tradeInOwnership: optionalString(),
    branchId: z.string({ message: "Select the branch" }).min(1, "Select the branch"),
    teamLeaderId: z.string({ message: "Select the Team Leader" }).min(1, "Select the Team Leader"),
    nextFollowUp: followUpDate,
    remarks: optionalString(z.string().max(1000)),

    // Customer detail (matches i-CROP's Customer Detail form)
    title: z.preprocess(
      (v) => (typeof v === "string" && v.trim() === "" ? undefined : v),
      z.enum(TITLES).optional(),
    ),
    firstName: z.string({ message: "Enter the first name" }).trim().min(1, "Enter the first name").max(40),
    lastName: optionalString(z.string().max(40)),
    customerCategory: z.enum(CUSTOMER_CATEGORIES, { message: "Select the customer category" }),
    customerSubCategory1: z.string({ message: "Select the subcategory" }).min(1, "Select the subcategory"),
    organizationName: optionalString(z.string().max(100)),
    ...addressSchema.partial().shape,
  })
  .superRefine((d, ctx) => {
    if (COLLECT_QUALIFIED_ADDRESS) {
      const address = addressSchema.safeParse(d);
      if (!address.success) {
        for (const issue of address.error.issues) ctx.addIssue({ code: "custom", path: issue.path, message: issue.message });
      }
    }
    if (d.tradeIn === "Replacement") validateTradeIn(d, ctx);

    const validSub1 = (CUSTOMER_SUBCATEGORIES[d.customerCategory] ?? []) as readonly string[];
    if (!validSub1.includes(d.customerSubCategory1))
      ctx.addIssue({ code: "custom", path: ["customerSubCategory1"], message: "Select a subcategory that matches the category" });
    if (d.customerCategory === "Institutional" && !d.organizationName)
      ctx.addIssue({ code: "custom", path: ["organizationName"], message: "Enter the organization name" });
  });

export const PendingSchema = z.object({
  reason: z.enum(PENDING_REASONS, { message: "Select a reason" }),
  remarks: optionalString(z.string().max(1000)),
  nextFollowUp: followUpDate,
});

export const LostSchema = z
  .object({
    reason: z.enum(LOST_REASONS, { message: "Select a reason" }),
    detail: optionalString(z.string().max(100)),
    remarks: optionalString(z.string().max(1000)),
  })
  .superRefine((d, ctx) => {
    const prompt = LOST_DETAIL_PROMPT[d.reason];
    if (prompt && !d.detail) ctx.addIssue({ code: "custom", path: ["detail"], message: prompt });
  });

/* ---------- Sales Officer outcomes ---------- */

const requiredRemarks = z.string({ message: "Enter remarks" }).trim().min(1, "Enter remarks").max(1000);

export const SoFollowUpSchema = z.object({
  reason: z.enum(SO_FOLLOW_UP_REASONS, { message: "Select a reason" }),
  remarks: requiredRemarks,
  nextFollowUp: followUpDate,
});

export const SoLostSchema = z
  .object({
    reason: z.enum(SO_LOST_REASONS, { message: "Select a reason" }),
    detail: optionalString(z.string().max(100)),
    remarks: requiredRemarks,
  })
  .superRefine((d, ctx) => {
    const prompt = SO_LOST_DETAIL_PROMPT[d.reason];
    if (prompt && !d.detail) ctx.addIssue({ code: "custom", path: ["detail"], message: prompt });
  });

export const BookedSchema = z.object({
  customerName: z.string().trim().min(2, "Enter the customer name").max(80),
  aadhaarPhone: z.string().trim().min(1, "Enter the phone linked to Aadhaar").max(25),
  secondPhone: optionalString(z.string().max(25)),
  address: z.string().trim().min(3, "Enter the customer address").max(500),
  pincode: z.string().trim().regex(/^\d{6}$/, "Enter a 6-digit pincode"),
  // Accept any case (mobile keyboards ignore the input's CSS uppercase); normalize before validation.
  panCard: z.preprocess(
    v => (typeof v === "string" ? v.trim().toUpperCase() : v),
    optionalString(z.string().regex(/^[A-Z]{5}[0-9]{4}[A-Z]$/, "Enter a valid PAN (e.g. ABCDE1234F)")),
  ),
  modelId: z.string().min(1, "Select a model"),
  suffix1Id: z.string().min(1, "Select suffix 1"),
  color1Id: z.string().min(1, "Select colour 1"),
  suffix2Id: optionalString(z.string().max(100)),
  color2Id: optionalString(z.string().max(100)),
  amount: z.string().trim()
    .min(1, "Enter the booking amount")
    .max(13, "Enter a valid amount")
    .regex(/^\d+(?:\.\d{1,2})?$/, "Enter a valid amount")
    .refine(value => Number(value) > 0, "Booking amount must be greater than zero"),
  remarks: optionalString(z.string().max(1000)),
});

export const SoCancelBookingSchema = z.object({
  reason: z.enum(SO_BOOKING_CANCEL_REASONS, { message: "Select a cancellation reason" }),
  remarks: optionalString(z.string().max(1000)),
}).superRefine((d, ctx) => {
  if (d.reason === SO_BOOKING_CANCEL_OTHER && !d.remarks)
    ctx.addIssue({ code: "custom", path: ["remarks"], message: "Enter remarks" });
});

export const RetailedSchema = z.object({
  dnNumber: z.string({ message: "Enter the DN Number" }).trim().min(1, "Enter the DN Number").max(50),
  remarks: optionalString(z.string().max(1000)),
});

export const ContactSchema =z.object({
  name: z.string({ message: "Enter the customer name" }).trim().min(2, "Enter the customer name").max(80),
  phone: z.string({ message: "Enter the mobile number" }).trim().min(1, "Enter the mobile number"),
  email: optionalString(z.string().email("Enter a valid email")),
  city: optionalString(z.string().max(60)),
  source: z.string({ message: "Select the source" }).trim().min(1, "Select the source"),
  enquiryNote: optionalString(z.string().max(1000)),
});
