"use client";

import { makers, labels } from "@/lib/icrop";
import { useEffect, useState } from "react";
import { ChoiceGroup, Field, Select } from "@/components/ui";
import {
  COLLECT_QUALIFIED_ADDRESS, CUSTOMER_CATEGORIES, CUSTOMER_PROFILES, CUSTOMER_SUBCATEGORIES, FINANCE_OPTIONS, LEAD_CATEGORIES, OWNERSHIP_TYPES,
  PURCHASE_PLANS, TEST_DRIVE_TYPES, TITLES, TRADE_IN_OPTIONS,
} from "@/lib/lead-options";
import type { QualifiedOptions } from "@/lib/lead-form-options";

export type QualifiedDefaults = Partial<Record<
  | "modelId" | "variantId" | "customerProfile" | "leadCategory" | "customerLocation" | "nearestRto" | "purchasePlan"
  | "finance" | "testDriveType" | "tradeIn" | "tradeInMake" | "tradeInModel" | "tradeInYear" | "tradeInKm"
  | "tradeInOwnership" | "branchId" | "teamLeaderId" | "nextFollowUp" | "remarks"
  | "title" | "firstName" | "lastName" | "customerCategory" | "customerSubCategory1" | "organizationName"
  | "address1" | "address2" | "address3" | "geoStateId" | "geoDistrictId" | "geoCityId" | "geoLocationId",
  string
>>;

type GeoOption = { id: string; name: string };
type FieldErrors = Record<string, string>;

/** A <select> that loads its options from a geo API route once its parent value is chosen. */
function GeoSelect({
  name, label, error, required, value, onChange, disabled, placeholder, options,
}: {
  name: string; label: string; error?: string; required?: boolean; value: string; onChange: (v: string) => void;
  disabled?: boolean; placeholder: string; options: GeoOption[];
}) {
  return (
    <Field label={label} name={name} error={error} required={required}>
      <Select name={name} value={value} onChange={onChange} disabled={disabled} placeholder={placeholder}
        options={options.map((o) => ({ value: o.id, label: o.name }))} />
    </Field>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <fieldset className="space-y-4">
      <legend className="mb-3 text-xs font-semibold uppercase tracking-wide text-slate-400">{title}</legend>
      {children}
    </fieldset>
  );
}

function CodeSelect({ name, label, error, options, initial = "", parent, onChange }: {
  name: string; label: string; error?: string; options: Record<string, string>;
  initial?: string; parent?: string; onChange?: (value: string) => void;
}) {
  return (
    <Field name={name} label={label} error={error} required>
      <select key={parent} id={name} name={name} className="input" required
        disabled={!Object.keys(options).length} defaultValue={initial}
        onChange={e => onChange?.(e.target.value)}>
        <option value="">Select {label.toLowerCase()}</option>
        {Object.entries(options).map(([code, text]) => (
          <option key={code} value={code}>
            {Object.values(options).indexOf(text) !== Object.values(options).lastIndexOf(text) ? text + " (" + code + ")" : text}
          </option>
        ))}
      </select>
    </Field>
  );
}

/** i-CROP Replacement / used-car trade-in fields, shared by Qualified and Used car forms. */
export function ReplacementTradeInFields({ errors = {}, defaults = {}, today }: {
  errors?: FieldErrors; defaults?: QualifiedDefaults; today: string;
}) {
  const [maker, setMaker] = useState(defaults.tradeInMake ?? "");
  const models = makers[maker]?.choices ?? {};
  return (
    <div className="grid gap-4 rounded-lg border border-slate-200 bg-slate-50 p-4 sm:grid-cols-2">
      <CodeSelect name="tradeInMake" label="Maker" error={errors.tradeInMake}
        options={labels(makers)} initial={maker} onChange={setMaker} />
      <CodeSelect name="tradeInModel" label="Model" error={errors.tradeInModel}
        options={models} parent={maker} initial={maker === defaults.tradeInMake ? defaults.tradeInModel ?? "" : ""} />
      {maker && !Object.keys(models).length && <p role="alert" className="text-sm text-red-700 sm:col-span-2">
        No models listed for this maker. Check the live i-CROP model list before continuing.
      </p>}
      <Field label="KM driven" name="tradeInKm" error={errors.tradeInKm} required>
        <input id="tradeInKm" name="tradeInKm" type="number" min="0" max="2000000" defaultValue={defaults.tradeInKm} className="input" />
      </Field>
      <CodeSelect name="tradeInYear" label="Model Year" error={errors.tradeInYear}
        options={Object.fromEntries(Array.from({ length: Number(today.slice(0, 4)) - 1997 }, (_, i) => [1998 + i, String(1998 + i)]))}
        initial={defaults.tradeInYear} />
      <Field label="Ownership type" name="tradeInOwnership" error={errors.tradeInOwnership} className="sm:col-span-2">
        <ChoiceGroup name="tradeInOwnership" options={OWNERSHIP_TYPES} defaultValue={defaults.tradeInOwnership} columns={4} />
      </Field>
    </div>
  );
}

/** Branch and Team Leader handover fields, shared by Qualified and Used car forms. */
export function HandOverFields({ options, errors = {}, defaults = {} }: {
  options: QualifiedOptions; errors?: FieldErrors; defaults?: QualifiedDefaults;
}) {
  const [branchId, setBranchId] = useState(defaults.branchId ?? "");
  const [tlId, setTlId] = useState(defaults.teamLeaderId ?? "");
  const teamLeaders = options.branches.find((b) => b.id === branchId)?.teamLeaders ?? [];
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <Field label="Branch" name="branchId" error={errors.branchId} required
        hint={options.branches.length === 0 ? "No branches configured. Ask the admin to add them." : undefined}>
        <Select name="branchId" value={branchId} onChange={(v) => { setBranchId(v); setTlId(""); }}
          options={options.branches.map((b) => ({ value: b.id, label: b.name }))} />
      </Field>
      <Field label="Team Leader" name="teamLeaderId" error={errors.teamLeaderId} required
        hint={branchId && teamLeaders.length === 0 ? "No active Team Leaders in this branch." : "MTD counts leads qualified from the 1st of this month through today (IST)."}>
        <Select name="teamLeaderId" value={tlId} onChange={setTlId} disabled={!branchId || teamLeaders.length === 0}
          placeholder={branchId ? "Select…" : "Select branch first"}
          options={teamLeaders.map((t) => ({
            value: t.id,
            label: `${t.name} · ${t.mtdLeads} ${t.mtdLeads === 1 ? "lead" : "leads"} MTD`,
          }))} />
      </Field>
    </div>
  );
}

/** Lead category, next follow-up date, and remarks, shared by Qualified and Used car forms. */
export function FollowUpFields({ errors = {}, defaults = {}, today }: {
  errors?: FieldErrors; defaults?: QualifiedDefaults; today: string;
}) {
  return (
    <>
      <Field label="Lead category" name="leadCategory" error={errors.leadCategory} required>
        <ChoiceGroup name="leadCategory" options={LEAD_CATEGORIES} defaultValue={defaults.leadCategory} />
      </Field>
      <Field label="Next follow-up date" name="nextFollowUp" error={errors.nextFollowUp} required>
        <input id="nextFollowUp" name="nextFollowUp" type="date" min={today} defaultValue={defaults.nextFollowUp} className="input sm:w-1/2" />
      </Field>
      <Field label="Remarks" name="remarks" error={errors.remarks}>
        <textarea id="remarks" name="remarks" rows={3} defaultValue={defaults.remarks} className="input" />
      </Field>
    </>
  );
}

/** The "Qualified" questions, shared by the lead action drawer and the CAC "Add lead" page. */
export function QualifiedFields({
  options, errors = {}, defaults = {}, today, handOver = true,
}: {
  options: QualifiedOptions; errors?: FieldErrors; defaults?: QualifiedDefaults; today: string;
  /** Ask for branch & Sales Officer (off when a Sales Officer adds their own lead). */
  handOver?: boolean;
}) {
  const [modelId, setModelId] = useState(defaults.modelId ?? "");
  const [variantId, setVariantId] = useState(defaults.variantId ?? "");
  const [tradeIn, setTradeIn] = useState(defaults.tradeIn ?? "");
  const [customerCategory, setCustomerCategory] = useState(defaults.customerCategory ?? "");
  const [customerSubCategory1, setCustomerSubCategory1] = useState(defaults.customerSubCategory1 ?? "");
  const subCategories = customerCategory ? CUSTOMER_SUBCATEGORIES[customerCategory as keyof typeof CUSTOMER_SUBCATEGORIES] ?? [] : [];

  const [geoStateId, setGeoStateId] = useState(defaults.geoStateId ?? "");
  const [geoDistrictId, setGeoDistrictId] = useState(defaults.geoDistrictId ?? "");
  const [geoCityId, setGeoCityId] = useState(defaults.geoCityId ?? "");
  const [geoLocationId, setGeoLocationId] = useState(defaults.geoLocationId ?? "");
  const [districts, setDistricts] = useState<GeoOption[]>([]);
  const [cities, setCities] = useState<GeoOption[]>([]);
  const [locations, setLocations] = useState<GeoOption[]>([]);

  useEffect(() => {
    if (!COLLECT_QUALIFIED_ADDRESS || !geoStateId) { setDistricts([]); return; }
    fetch(`/api/geo/districts?stateId=${geoStateId}`).then((r) => r.json()).then(setDistricts).catch(() => setDistricts([]));
  }, [geoStateId]);

  useEffect(() => {
    if (!COLLECT_QUALIFIED_ADDRESS || !geoDistrictId) { setCities([]); return; }
    fetch(`/api/geo/cities?districtId=${geoDistrictId}`).then((r) => r.json()).then(setCities).catch(() => setCities([]));
  }, [geoDistrictId]);

  useEffect(() => {
    if (!COLLECT_QUALIFIED_ADDRESS || !geoCityId) { setLocations([]); return; }
    fetch(`/api/geo/locations?cityId=${geoCityId}`).then((r) => r.json()).then(setLocations).catch(() => setLocations([]));
  }, [geoCityId]);

  const variants = options.models.find((m) => m.id === modelId)?.variants ?? [];

  return (
    <div className="space-y-8">
      <Section title="Interest">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Interested model" name="modelId" error={errors.modelId} required
            hint={options.models.length === 0 ? "No models configured. Ask the admin to add them." : undefined}>
            <Select name="modelId" value={modelId} onChange={(v) => { setModelId(v); setVariantId(""); }}
              options={options.models.map((m) => ({ value: m.id, label: m.name }))} />
          </Field>
          <Field label="Suffix" name="variantId" error={errors.variantId} required={variants.length > 0}>
            <Select name="variantId" value={variantId} onChange={setVariantId} disabled={!modelId || variants.length === 0}
              placeholder={!modelId ? "Select model first" : variants.length === 0 ? "No variants" : "Select…"}
              options={variants.map((v) => ({ value: v.id, label: v.name }))} />
          </Field>
        </div>
      </Section>

      <Section title="Customer Detail">
        <div className="grid gap-4 sm:grid-cols-4">
          <Field label="Title" name="title" error={errors.title}>
            <Select name="title" defaultValue={defaults.title} placeholder="Select…"
              options={TITLES.map((t) => ({ value: t, label: t }))} />
          </Field>
          <Field label="First name" name="firstName" error={errors.firstName} required className="sm:col-span-2">
            <input id="firstName" name="firstName" defaultValue={defaults.firstName} className="input" />
          </Field>
          <Field label="Last name" name="lastName" error={errors.lastName}>
            <input id="lastName" name="lastName" defaultValue={defaults.lastName} className="input" />
          </Field>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Customer category" name="customerCategory" error={errors.customerCategory} required>
            <Select name="customerCategory" value={customerCategory}
              onChange={(v) => { setCustomerCategory(v); setCustomerSubCategory1(""); }}
              options={CUSTOMER_CATEGORIES.map((c) => ({ value: c, label: c }))} />
          </Field>
          <Field label="Subcategory" name="customerSubCategory1" error={errors.customerSubCategory1} required>
            <Select name="customerSubCategory1" value={customerSubCategory1} onChange={setCustomerSubCategory1}
              disabled={!customerCategory} placeholder={customerCategory ? "Select…" : "Select category first"}
              options={subCategories.map((s) => ({ value: s, label: s }))} />
          </Field>
        </div>
        {customerCategory === "Institutional" && (
          <Field label="Organization name" name="organizationName" error={errors.organizationName} required>
            <input id="organizationName" name="organizationName" defaultValue={defaults.organizationName} className="input" />
          </Field>
        )}
        {COLLECT_QUALIFIED_ADDRESS && (
          <>
            <div className="grid gap-4 sm:grid-cols-3">
              <Field label="Address line 1" name="address1" error={errors.address1} required>
                <input id="address1" name="address1" defaultValue={defaults.address1} className="input" />
              </Field>
              <Field label="Address line 2" name="address2" error={errors.address2}>
                <input id="address2" name="address2" defaultValue={defaults.address2} className="input" />
              </Field>
              <Field label="Address line 3" name="address3" error={errors.address3}>
                <input id="address3" name="address3" defaultValue={defaults.address3} className="input" />
              </Field>
            </div>
            <div className="grid gap-4 sm:grid-cols-4">
              <GeoSelect name="geoStateId" label="State" required error={errors.geoStateId} placeholder="Select…"
                value={geoStateId} onChange={(v) => { setGeoStateId(v); setGeoDistrictId(""); setGeoCityId(""); setGeoLocationId(""); }}
                options={options.states} />
              <GeoSelect name="geoDistrictId" label="District" required error={errors.geoDistrictId}
                value={geoDistrictId} onChange={(v) => { setGeoDistrictId(v); setGeoCityId(""); setGeoLocationId(""); }}
                disabled={!geoStateId} placeholder={geoStateId ? "Select…" : "Select state first"} options={districts} />
              <GeoSelect name="geoCityId" label="City / Town" required error={errors.geoCityId}
                value={geoCityId} onChange={(v) => { setGeoCityId(v); setGeoLocationId(""); }}
                disabled={!geoDistrictId} placeholder={geoDistrictId ? "Select…" : "Select district first"} options={cities} />
              <GeoSelect name="geoLocationId" label="Location" required error={errors.geoLocationId}
                value={geoLocationId} onChange={setGeoLocationId}
                disabled={!geoCityId} placeholder={geoCityId ? "Select…" : "Select city first"} options={locations} />
            </div>
          </>
        )}
      </Section>

      <Section title="Customer">
        <Field label="Customer profile" name="customerProfile" error={errors.customerProfile} required>
          <ChoiceGroup name="customerProfile" options={CUSTOMER_PROFILES} defaultValue={defaults.customerProfile} columns={3} />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Customer location" name="customerLocation" error={errors.customerLocation} required>
            <input id="customerLocation" name="customerLocation" defaultValue={defaults.customerLocation} className="input" placeholder="Area / town" />
          </Field>
          <Field label="Nearest RTO" name="nearestRto" error={errors.nearestRto} required>
            <input id="nearestRto" name="nearestRto" defaultValue={defaults.nearestRto} className="input" placeholder="e.g. KL-07 Ernakulam" />
          </Field>
        </div>
      </Section>

      <Section title="Purchase">
        <Field label="Purchase plan" name="purchasePlan" error={errors.purchasePlan} required>
          <ChoiceGroup name="purchasePlan" options={PURCHASE_PLANS} defaultValue={defaults.purchasePlan} columns={4} />
        </Field>
        <Field label="Finance" name="finance" error={errors.finance} required>
          <ChoiceGroup name="finance" options={FINANCE_OPTIONS} defaultValue={defaults.finance} />
        </Field>
        <Field label="Test drive type" name="testDriveType" error={errors.testDriveType} required>
          <ChoiceGroup name="testDriveType" options={TEST_DRIVE_TYPES} defaultValue={defaults.testDriveType} />
        </Field>
      </Section>

      <Section title="i-CROP">
        <Field label="Demand Structure" name="tradeIn" error={errors.tradeIn} required>
          <ChoiceGroup name="tradeIn" options={TRADE_IN_OPTIONS} value={tradeIn} onChange={setTradeIn} />
        </Field>
        {tradeIn === "Replacement" && <ReplacementTradeInFields errors={errors} defaults={defaults} today={today} />}
      </Section>

      {handOver && <Section title="Hand over to Team Leader">
        <HandOverFields options={options} errors={errors} defaults={defaults} />
      </Section>}

      <Section title="Follow-up">
        <FollowUpFields errors={errors} defaults={defaults} today={today} />
      </Section>
    </div>
  );
}
