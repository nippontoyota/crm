"use client";

import { useState } from "react";
import { ChoiceGroup, Field, Select } from "@/components/ui";
import {
  CUSTOMER_PROFILES, FINANCE_OPTIONS, LEAD_CATEGORIES, OWNERSHIP_TYPES, PURCHASE_PLANS, TEST_DRIVE_TYPES, TRADE_IN_OPTIONS,
} from "@/lib/lead-options";
import type { QualifiedOptions } from "@/lib/lead-form-options";

export type QualifiedDefaults = Partial<Record<
  | "modelId" | "variantId" | "customerProfile" | "leadCategory" | "customerLocation" | "nearestRto" | "purchasePlan"
  | "finance" | "testDriveType" | "tradeIn" | "tradeInMake" | "tradeInModel" | "tradeInYear" | "tradeInKm"
  | "tradeInOwnership" | "branchId" | "salesOfficerId",
  string
>>;

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <fieldset className="space-y-4">
      <legend className="mb-3 text-xs font-semibold uppercase tracking-wide text-slate-400">{title}</legend>
      {children}
    </fieldset>
  );
}

/** The "Qualified" questions, shared by the lead action drawer and the CAC "Add lead" page. */
export function QualifiedFields({
  options, errors = {}, defaults = {}, today, handOver = true,
}: {
  options: QualifiedOptions; errors?: Record<string, string>; defaults?: QualifiedDefaults; today: string;
  /** Ask for branch & Sales Officer (off when a Sales Officer adds their own lead). */
  handOver?: boolean;
}) {
  const [modelId, setModelId] = useState(defaults.modelId ?? "");
  const [variantId, setVariantId] = useState(defaults.variantId ?? "");
  const [tradeIn, setTradeIn] = useState(defaults.tradeIn ?? "");
  const [branchId, setBranchId] = useState(defaults.branchId ?? "");
  const [soId, setSoId] = useState(defaults.salesOfficerId ?? "");

  const variants = options.models.find((m) => m.id === modelId)?.variants ?? [];
  const salesOfficers = options.branches.find((b) => b.id === branchId)?.salesOfficers ?? [];

  return (
    <div className="space-y-8">
      <Section title="Interest">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Interested model" name="modelId" error={errors.modelId} required
            hint={options.models.length === 0 ? "No models configured. Ask the admin to add them." : undefined}>
            <Select name="modelId" value={modelId} onChange={(v) => { setModelId(v); setVariantId(""); }}
              options={options.models.map((m) => ({ value: m.id, label: m.name }))} />
          </Field>
          <Field label="Variant" name="variantId" error={errors.variantId} required={variants.length > 0}>
            <Select name="variantId" value={variantId} onChange={setVariantId} disabled={!modelId || variants.length === 0}
              placeholder={!modelId ? "Select model first" : variants.length === 0 ? "No variants" : "Select…"}
              options={variants.map((v) => ({ value: v.id, label: v.name }))} />
          </Field>
        </div>
      </Section>

      <Section title="Customer">
        <Field label="Customer profile" name="customerProfile" error={errors.customerProfile} required>
          <ChoiceGroup name="customerProfile" options={CUSTOMER_PROFILES} defaultValue={defaults.customerProfile} columns={3} />
        </Field>
        <Field label="Lead category" name="leadCategory" error={errors.leadCategory} required>
          <ChoiceGroup name="leadCategory" options={LEAD_CATEGORIES} defaultValue={defaults.leadCategory} />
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
        <Field label="Trade-in" name="tradeIn" error={errors.tradeIn} required>
          <ChoiceGroup name="tradeIn" options={TRADE_IN_OPTIONS} value={tradeIn} onChange={setTradeIn} />
        </Field>
        {tradeIn === "Yes" && (
          <div className="grid gap-4 rounded-lg border border-slate-200 bg-slate-50 p-4 sm:grid-cols-2">
            <Field label="Make" name="tradeInMake" error={errors.tradeInMake} required>
              <input id="tradeInMake" name="tradeInMake" defaultValue={defaults.tradeInMake} className="input" placeholder="e.g. Hyundai" />
            </Field>
            <Field label="Model" name="tradeInModel" error={errors.tradeInModel} required>
              <input id="tradeInModel" name="tradeInModel" defaultValue={defaults.tradeInModel} className="input" placeholder="e.g. i20" />
            </Field>
            <Field label="Year of manufacture" name="tradeInYear" error={errors.tradeInYear} required>
              <input id="tradeInYear" name="tradeInYear" type="number" inputMode="numeric" defaultValue={defaults.tradeInYear} className="input" placeholder="2018" />
            </Field>
            <Field label="Km driven" name="tradeInKm" error={errors.tradeInKm} required>
              <input id="tradeInKm" name="tradeInKm" type="number" inputMode="numeric" defaultValue={defaults.tradeInKm} className="input" placeholder="45000" />
            </Field>
            <Field label="Ownership type" name="tradeInOwnership" error={errors.tradeInOwnership} required className="sm:col-span-2">
              <ChoiceGroup name="tradeInOwnership" options={OWNERSHIP_TYPES} defaultValue={defaults.tradeInOwnership} columns={4} />
            </Field>
          </div>
        )}
      </Section>

      {handOver && <Section title="Hand over to Sales Officer">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Branch" name="branchId" error={errors.branchId} required
            hint={options.branches.length === 0 ? "No branches configured. Ask the admin to add them." : undefined}>
            <Select name="branchId" value={branchId} onChange={(v) => { setBranchId(v); setSoId(""); }}
              options={options.branches.map((b) => ({ value: b.id, label: b.name }))} />
          </Field>
          <Field label="Sales Officer" name="salesOfficerId" error={errors.salesOfficerId} required
            hint={branchId && salesOfficers.length === 0 ? "No active Sales Officers in this branch." : undefined}>
            <Select name="salesOfficerId" value={soId} onChange={setSoId} disabled={!branchId || salesOfficers.length === 0}
              placeholder={branchId ? "Select…" : "Select branch first"}
              options={salesOfficers.map((s) => ({ value: s.id, label: s.name }))} />
          </Field>
        </div>
      </Section>}

      <Section title="Follow-up">
        <Field label="Next follow-up date" name="nextFollowUp" error={errors.nextFollowUp} required>
          <input id="nextFollowUp" name="nextFollowUp" type="date" min={today} className="input sm:w-1/2" />
        </Field>
        <Field label="Remarks" name="remarks" error={errors.remarks}>
          <textarea id="remarks" name="remarks" rows={3} className="input" />
        </Field>
      </Section>
    </div>
  );
}
