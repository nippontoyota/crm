import { FlagButton } from "../flag-button";
import { FlagLog } from "../flag-log";
import { categories, methods, nextMethods, sources, makers } from "@/lib/icrop";
import { leadSourceLabel } from "@/lib/lead-options";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AlertTriangle, ArrowLeft, MessageCircle, Phone } from "lucide-react";
import { Collapsible } from "@/components/collapsible";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { formatDate, formatDateTime, startOfTodayIST, todayIST, toDateInput } from "@/lib/dates";
import { CATEGORY_BADGE, SO_STATUS_BADGE, SO_STATUS_LABELS, STATUS_BADGE, STATUS_LABELS, leadNo } from "@/lib/lead-options";
import { getActiveCacs, getQualifiedOptions } from "@/lib/lead-form-options";
import { assignmentNames, getLeadDetail } from "@/lib/lead-detail";
import { Badge } from "@/components/page-header";
import { LeadActions } from "./lead-actions";
import { SoLeadActions } from "./so-lead-actions";
import { AssignControl } from "../assign-control";
import { TlAssignSo } from "../tl-assign";

const ACTIVITY_LABEL: Record<string, { label: string; color: string }> = {
  CREATED: { label: "Lead created", color: "bg-slate-400" },
  ASSIGNED: { label: "Assigned to CAC", color: "bg-sky-500" },
  PENDING: { label: "Pending", color: "bg-amber-500" },
  CAC_FOLLOW_UP: { label: "Follow-up (CAC)", color: "bg-amber-500" },
  LOST: { label: "Lost", color: "bg-red-500" },
  QUALIFIED: { label: "Qualified", color: "bg-emerald-500" },
  SO_FOLLOW_UP: { label: "Follow-up (Sales)", color: "bg-amber-500" },
  SO_LOST: { label: "Lost (Sales)", color: "bg-red-500" },
  BOOKED: { label: "Booked", color: "bg-violet-500" },
  BOOKING_CANCELLED: { label: "Booking Cancelled", color: "bg-rose-500" },
  RETAILED: { label: "Retailed", color: "bg-emerald-600" },
  TEST_DRIVE_DONE: { label: "Test drive done", color: "bg-emerald-500" },
  TEST_DRIVE_UNDONE: { label: "Test drive unmarked", color: "bg-slate-400" },
};

/** One compact label/value cell in the folded details grid. */
function Cell({ label, value }: { label: string; value?: React.ReactNode }) {
  return (
    <div className="flex justify-between gap-3 border-b border-slate-100 py-1.5 text-sm">
      <dt className="shrink-0 text-slate-500">{label}</dt>
      <dd className="truncate text-right font-medium text-slate-800">{value || <span className="font-normal text-slate-300">—</span>}</dd>
    </div>
  );
}

/** Small summary box in the strip under the header. */
function Chip({ label, children }: { label: string; children?: React.ReactNode }) {
  return (
    <div className="min-w-0 rounded-lg border border-slate-200 px-3 py-2">
      <p className="text-xs font-medium text-slate-500">{label}</p>
      <p className="truncate text-sm font-medium text-slate-800">{children || <span className="font-normal text-slate-300">—</span>}</p>
    </div>
  );
}

export default async function LeadDetailPage({
  params, searchParams,
}: { params: Promise<{ id: string }>; searchParams: Promise<{ created?: string }> }) {
  const user = await requireUser();
  const { id: idParam } = await params;
  const { created } = await searchParams;
  const id = Number(idParam);
  if (!Number.isInteger(id)) notFound();

  const canCloseFlag = user.role === "SALES_MANAGER";
  const showFlags = canCloseFlag || user.role === "CAC";
  const isAdminLike = user.role === "ADMIN" || user.role === "SUB_ADMIN";
  const [lead, options, cacs] = await Promise.all([
    getLeadDetail(id, user),
    user.role === "CAC" || isAdminLike ? getQualifiedOptions() : null,
    isAdminLike ? getActiveCacs() : [],
  ]);
  if (!lead) notFound();

  const latestJob = lead.icropLogs[0];
  const canAct = isAdminLike || (user.role === "CAC" && lead.cacId === user.id);
  const isSo = user.role === "SALES_OFFICER";
  // Sales Officers and the people they report to see the lead through the sales stage.
  const salesView = isSo || user.role === "TEAM_LEADER" || user.role === "SALES_MANAGER";
  const canActSo = !!lead.salesOfficerId && (isAdminLike || (isSo && lead.salesOfficerId === user.id));
  const soStatus = lead.soStatus ?? (lead.salesOfficerId ? "FRESH" : null);
  const bookingCatalog = canActSo ? await prisma.carModel.findMany({
    where: { isActive: true },
    orderBy: { name: "asc" },
    select: {
      id: true, name: true,
      variants: {
        where: { isActive: true }, orderBy: { name: "asc" },
        select: { id: true, name: true, colors: { where: { isActive: true }, orderBy: { name: "asc" }, select: { id: true, name: true } } },
      },
    },
  }) : [];
  const initialModel = bookingCatalog.find(model => model.id === lead.modelId);
  const initialSuffix1 = initialModel?.variants.find(suffix => suffix.id === lead.variantId);
  const initialColor1 = initialSuffix1?.colors.find(color => color.id === lead.bookingColor1Id);
  const initialSuffix2 = initialModel?.variants.find(suffix => suffix.id === lead.bookingSecondVariantId && suffix.id !== initialSuffix1?.id);
  const initialColor2 = initialSuffix2?.colors.find(color => color.id === lead.bookingColor2Id && color.name.trim().toLocaleLowerCase("en-US") !== initialColor1?.name.trim().toLocaleLowerCase("en-US"));
  const bookingDefaults = {
    modelId: initialModel?.id ?? "",
    suffix1Id: initialSuffix1?.id ?? "",
    color1Id: initialColor1?.id ?? "",
    suffix2Id: initialSuffix2?.id ?? "",
    color2Id: initialColor2?.id ?? "",
    customerName: lead.bookingCustomerName ?? lead.name,
    aadhaarPhone: lead.bookingAadhaarPhone ?? lead.phone,
    secondPhone: lead.bookingSecondPhone ?? "",
    address: lead.bookingAddress ?? [lead.address1, lead.address2, lead.address3].filter(Boolean).join(", "),
    pincode: lead.bookingPincode ?? "",
    panCard: lead.bookingPanCard ?? "",
    amount: lead.bookingAmount?.toString() ?? "",
    remarks: lead.soRemarks ?? "",
  };
  // Sales Officers work with their own follow-up dates and remarks.
  // Lost leads have no next follow-up; ones lost earlier may still hold a date.
  const soFollowUpAt = soStatus === "LOST" || soStatus === "BOOKING_CANCELLED" ? null : lead.soNextFollowUpAt;
  const followUpAt = salesView ? soFollowUpAt : lead.nextFollowUpAt;
  const remarks = salesView ? lead.soRemarks : lead.lastRemarks;
  const soOutcome =
    soStatus === "BOOKED" ? `Booked${lead.bookedAt ? ` · ${formatDate(lead.bookedAt)}` : ""}`
    : soStatus === "BOOKING_CANCELLED" ? `Booking Cancelled: ${lead.soReason}${lead.soRemarks ? ` — ${lead.soRemarks}` : ""}`
    : soStatus === "RETAILED" ? `Retailed · DN Number ${lead.dnNumber}`
    : soStatus === "LOST" ? `Lost: ${lead.soReason}${lead.soDetail ? ` — ${lead.soDetail}` : ""}`
    : soStatus === "FOLLOW_UP" ? `Follow-up: ${lead.soReason}`
    : null;
  const overdue = followUpAt && followUpAt < startOfTodayIST();
  const qualifiedDefaults = Object.fromEntries(
    Object.entries({
      modelId: lead.modelId, variantId: lead.variantId, customerProfile: lead.customerProfile, leadCategory: lead.leadCategory,
      customerLocation: lead.customerLocation ?? lead.city, nearestRto: lead.nearestRto, purchasePlan: lead.purchasePlan,
      finance: lead.finance, testDriveType: lead.testDriveType, tradeIn: lead.tradeIn === "Yes" ? "Replacement" : lead.tradeIn, tradeInMake: lead.tradeInMake,
      tradeInModel: lead.tradeInModel, tradeInYear: lead.tradeInYear?.toString(), tradeInKm: lead.tradeInKm?.toString(),
      tradeInOwnership: lead.tradeInOwnership, branchId: lead.branchId, teamLeaderId: lead.teamLeaderId,
      title: lead.title, firstName: lead.firstName ?? lead.name.split(" ")[0],
      lastName: lead.lastName ?? (lead.name.split(" ").slice(1).join(" ") || undefined),
      customerCategory: lead.customerCategory, customerSubCategory1: lead.customerSubCategory1,
      organizationName: lead.organizationName, address1: lead.address1, address2: lead.address2, address3: lead.address3,
      geoStateId: lead.geoStateId, geoDistrictId: lead.geoDistrictId, geoCityId: lead.geoCityId, geoLocationId: lead.geoLocationId,
      nextFollowUp: lead.nextFollowUpAt && toDateInput(lead.nextFollowUpAt) >= todayIST() ? toDateInput(lead.nextFollowUpAt) : undefined,
      remarks: lead.lastRemarks,
    }).filter(([, v]) => v != null),
  ) as Record<string, string>;

  const modelText = [lead.model?.name, lead.variant?.name].filter(Boolean).join(" · ");
  const maker = makers[lead.tradeInMake ?? ""];
  const source = sources[lead.icropSource ?? ""];
  const tradeInText =
    lead.tradeIn === "Yes"
      ? `Replacement · ${maker?.label ?? lead.tradeInMake} ${maker?.choices?.[lead.tradeInModel ?? ""] ?? lead.tradeInModel} ${lead.tradeInYear} · ${lead.tradeInKm?.toLocaleString("en-IN")} km${lead.tradeInOwnership ? " · " + lead.tradeInOwnership : ""}`
      : lead.tradeIn;
  const branchSo = [lead.branch?.name, lead.salesOfficer?.name].filter(Boolean).join(" · ");
  const branchTl = [lead.branch?.name, lead.teamLeader?.name].filter(Boolean).join(" · ");

  // Team Leader may hand over a lead that CAC qualified to them, provided it has no SO yet or they want to reassign.
  const isMyTlLead = user.role === "TEAM_LEADER" && lead.teamLeaderId === user.id;
  const [userNames, myOfficers] = await Promise.all([
    assignmentNames(lead),
    isMyTlLead ? prisma.user.findMany({
        where: { role: "SALES_OFFICER", isActive: true, teamLeaderId: user.id, branchId: lead.branchId ?? undefined },
        orderBy: { name: "asc" }, select: { id: true, name: true },
      }) : [],
  ]);
  const planFinance = [lead.purchasePlan, lead.finance].filter(Boolean).join(" · ");

  return (
    <div className="mx-auto max-w-5xl">
      <Link href={user.role === "CAC" || salesView ? "/dashboard" : "/leads"} className="inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-800">
        <ArrowLeft size={14} /> {user.role === "CAC" || salesView ? "Dashboard" : "Leads"}
      </Link>

      {created && (
        <div className="mt-3 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
          Lead {leadNo(lead.id)} was created{lead.cac ? ` and assigned to ${lead.cac.name}` : ""}.
        </div>
      )}

      <div className="card @container mt-3 space-y-4 p-4">
        {/* Header */}
        <div className="grid items-center gap-4 @min-[60rem]:grid-cols-[minmax(0,1fr)_auto]">
          <div className="min-w-0">
            <h1 className="flex flex-wrap items-center gap-2 text-xl font-semibold">
              <span className="min-w-0 wrap-anywhere">{lead.name}</span>
              {!salesView && <Badge className={STATUS_BADGE[lead.status]}>{STATUS_LABELS[lead.status]}</Badge>}
              {soStatus && (
                <Badge className={SO_STATUS_BADGE[soStatus]}>{salesView ? "" : "Sales: "}{SO_STATUS_LABELS[soStatus]}</Badge>
              )}
              {lead.testDriveDone && <Badge className="bg-emerald-50 text-emerald-700 ring-emerald-200">✓ Test drive</Badge>}
              {lead.leadCategory && <Badge className={CATEGORY_BADGE[lead.leadCategory] ?? ""}>{lead.leadCategory}</Badge>}
            </h1>
            <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-slate-600">
              <span className="tabular-nums text-slate-500">{leadNo(lead.id)}</span>
              <a href={`tel:+91${lead.phone}`} className="inline-flex items-center gap-1 hover:text-brand-600"><Phone size={16} /> +91 {lead.phone}</a>
              <a href={`https://wa.me/91${lead.phone}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 hover:text-emerald-600"><MessageCircle size={16} /> WhatsApp</a>
              {(lead.customerLocation ?? lead.city) && <span>· {lead.customerLocation ?? lead.city}</span>}
              <span>· {leadSourceLabel(lead.source, lead.leadSubSource, lead.additionalSources)}</span>
            </div>
          </div>
          {canAct && options && (
            <LeadActions
              leadId={lead.id}
              leadName={`${leadNo(lead.id)} · ${lead.name}`}
              options={options}
              defaults={qualifiedDefaults}
              today={todayIST()}
              showQualified={lead.status !== "QUALIFIED"}
            />
          )}
          {canActSo && (
            <div className="col-span-full min-w-0">
              <SoLeadActions
                leadId={lead.id}
                leadName={`${leadNo(lead.id)} · ${lead.name}`}
                today={todayIST()}
                testDriveDone={lead.testDriveDone}
                bookingCatalog={bookingCatalog}
                bookingDefaults={bookingDefaults}
                soStatus={soStatus}
                canCancelBooking={isSo && lead.salesOfficerId === user.id}
              />
            </div>
          )}
        </div>

        {user.role === "CAC" && !lead._count?.flags && (
          <FlagButton
            leadId={lead.id}
            subtitle={`${leadNo(lead.id)} · ${lead.name}`}
            blockedReason={lead.status !== "QUALIFIED"
              ? "Qualify this lead and assign it to a team with an active Sales Manager before flagging."
              : !lead.teamLeaderId || !lead.branch?._count.users
                ? "Assign this lead to a team with an active Sales Manager before flagging."
                : undefined}
          />
        )}
        {showFlags && lead.flags && lead.flags.length > 0 && (
          <FlagLog flags={lead.flags} canClose={canCloseFlag} leadName={lead.name} />
        )}

        {soOutcome && (
          <p className="rounded-lg bg-slate-50 px-3 py-1.5 text-sm text-slate-700">
            <b>Sales:</b> {soOutcome}
          </p>
        )}

        {isMyTlLead && (
          <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2">
            <p className="text-sm text-slate-700">
              <b>Team Leader:</b> you{lead.salesOfficer ? ` · handed to ${lead.salesOfficer.name}` : " · not yet handed to a Sales Officer"}
            </p>
            <div className="mt-2"><TlAssignSo leadId={lead.id} officers={myOfficers} currentId={lead.salesOfficerId} compact /></div>
          </div>
        )}
        {lead.duplicateOfId && (
          <p className="flex items-center gap-2 rounded-lg bg-amber-50 px-3 py-1.5 text-sm text-amber-800">
            <AlertTriangle size={14} /> Possible duplicate of{" "}
            <Link href={`/leads/${lead.duplicateOfId}`} className="font-medium underline">{leadNo(lead.duplicateOfId)}</Link>
          </p>
        )}
        {lead.status === "LOST" && (
          <p className="rounded-lg bg-slate-50 px-3 py-1.5 text-sm text-slate-700">
            <b>Lost:</b> {lead.lostReason}{lead.lostDetail ? ` — ${lead.lostDetail}` : ""}
          </p>
        )}

        {/* Summary strip */}
        <div className="grid grid-cols-2 gap-2 @min-[44rem]:grid-cols-5 [&>:last-child]:col-span-full @min-[44rem]:[&>:last-child]:col-span-1">
          <Chip label="Next follow-up">
            {followUpAt && (
              <span className={overdue ? "text-red-600" : ""}>{formatDate(followUpAt)}{overdue ? " · overdue" : ""}</span>
            )}
          </Chip>
          <Chip label="Model">{modelText}</Chip>
          <Chip label="Branch / Team">
            {branchTl ? (
              <>
                {branchTl}
                {lead.teamLeader && (lead.salesOfficer ? ` · ${lead.salesOfficer.name}` : <span className="text-amber-600"> · To assign</span>)}
              </>
            ) : branchSo}
          </Chip>
          <Chip label="CAC">{lead.cac?.name ?? <span className="text-amber-600">Unassigned</span>}</Chip>
          <Chip label="Plan · Finance">{planFinance}</Chip>
        </div>

        {soStatus === "BOOKED" && (
          <section className="rounded-lg border border-slate-200 p-3">
            <h2 className="mb-2 text-sm font-semibold text-slate-900">Booking details</h2>
            <dl className="grid gap-x-6 sm:grid-cols-2 lg:grid-cols-3">
              <Cell label="Customer name" value={lead.bookingCustomerName} />
              <Cell label="Phone linked to Aadhaar" value={lead.bookingAadhaarPhone} />
              <Cell label="Second phone" value={lead.bookingSecondPhone} />
              <Cell label="Customer address" value={lead.bookingAddress} />
              <Cell label="Pincode" value={lead.bookingPincode} />
              <Cell label="PAN Card no." value={lead.bookingPanCard} />
              <Cell label="Booked model" value={lead.model?.name} />
              <Cell label="Suffix 1" value={lead.variant?.name} />
              <Cell label="Colour 1" value={lead.bookingColor1?.name} />
              <Cell label="Suffix 2" value={lead.bookingSecondVariant?.name} />
              <Cell label="Colour 2" value={lead.bookingColor2?.name} />
              <Cell label="Booking amount collected" value={lead.bookingAmount ? `₹${lead.bookingAmount.toFixed(2)}` : undefined} />
              <Cell label="Booked on" value={lead.bookedAt && formatDateTime(lead.bookedAt)} />
            </dl>
          </section>
        )}

        {remarks && (
          <p className="rounded-lg bg-slate-50 px-3 py-1.5 text-sm text-slate-700"><span className="text-slate-500">Last remarks:</span> {remarks}</p>
        )}

        {/* Folded details */}
        <Collapsible title="All details" hint="profile, RTO, test drive, trade-in, enquiry">
          <div className="space-y-3">
            <dl className="grid gap-x-6 sm:grid-cols-2 lg:grid-cols-3">
              <Cell label="Profile" value={lead.customerProfile} />
              <Cell label="Location" value={lead.customerLocation} />
              <Cell label="Nearest RTO" value={lead.nearestRto} />
              <Cell label="Test drive" value={lead.testDriveType} />
              <Cell label="Category" value={lead.leadCategory} />
              <Cell label="Demand Structure" value={tradeInText} />
              {lead.icropMemo && <>
                <Cell label="Activity Memo" value={lead.icropMemo} />
                <Cell label="Follow-up Category" value={categories[lead.icropCategory!]} />
                <Cell label="Mode/Source" value={source?.label} />
                <Cell label="Sub-source" value={source?.choices[lead.icropSubSource!]} />
                <Cell label="Contact Method" value={methods[lead.icropContact!]} />
                <Cell label="i-CROP Status" value="Continue" />
                <Cell label="Next Activity" value={nextMethods[lead.icropNext!]} />
              </>}
              <Cell label="Qualified on" value={lead.qualifiedAt && formatDateTime(lead.qualifiedAt)} />
              <Cell label="Last action" value={lead.lastActionAt && formatDateTime(lead.lastActionAt)} />
              <Cell label="Received" value={formatDateTime(lead.createdAt)} />
              <Cell label="Added by" value={lead.createdBy?.name ?? `${lead.source} API`} />
              {lead.leadSubSource && <Cell label="Lead sub-source" value={lead.leadSubSource} />}
              {lead.eventName && <Cell label="Event" value={lead.eventName} />}
              <Cell label="Campaign" value={lead.campaign} />
              <Cell label="Source ref." value={lead.sourceRef} />
              <Cell label="Email" value={lead.email} />
              <Cell label="Assigned on" value={lead.assignedAt && formatDateTime(lead.assignedAt)} />
              <Cell label="Upload file" value={lead.upload?.fileName} />
              {lead.salesOfficerId && (
                <>
                  <Cell label="Test drive done" value={lead.testDriveDoneAt ? formatDateTime(lead.testDriveDoneAt) : "No"} />
                  <Cell label="Booked on" value={lead.bookedAt && formatDate(lead.bookedAt)} />
                  <Cell label="DN Number" value={lead.dnNumber && `${lead.dnNumber} · ${lead.retailedAt ? formatDate(lead.retailedAt) : ""}`} />
                  {!salesView && <Cell label="SO follow-up" value={soFollowUpAt && formatDate(soFollowUpAt)} />}
                </>
              )}
            </dl>
            {lead.enquiryNote && <p className="rounded-lg bg-slate-50 px-3 py-2 text-sm text-slate-700"><span className="text-slate-500">Enquiry note:</span> {lead.enquiryNote}</p>}
            {isAdminLike && (
              <div className="flex flex-wrap items-center gap-3 text-sm">
                <span className="text-slate-500">Change CAC</span>
                <AssignControl leadIds={[lead.id]} cacs={cacs} compact />
              </div>
            )}
          </div>
        </Collapsible>

        {latestJob && (
          <section className="min-w-0">
            <h2 className="mb-2 text-sm font-semibold">i-CROP automation log</h2>
            <div className="overflow-x-auto rounded-lg border border-slate-200">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-600">
                  <tr>{["Status", "Queued", "Started", "Finished", "Reference / message"].map(label =>
                    <th key={label} className="p-2 font-medium">{label}</th>)}</tr>
                </thead>
                <tbody>
                  {lead.icropLogs.map(job => (
                    <tr key={job.id} className="border-t border-slate-100 align-top">
                      <td className="p-2">
                        <span className={job.status === "FAILED" ? "text-red-700" : job.status === "SUCCESS" ? "text-emerald-700" : "text-slate-700"}>
                          {job.status}
                        </span>
                        <details><summary className="cursor-pointer text-slate-500">Job ID</summary>
                          <code className="break-all">{job.id}</code>
                        </details>
                      </td>
                      {[job.queuedAt, job.startedAt, job.finishedAt].map((date, index) =>
                        <td key={index} className="p-2">{date ? formatDateTime(date) : "—"}</td>)}
                      <td className="min-w-32 break-words p-2">{job.reference ?? "—"}{job.message && <p>{job.message}</p>}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {/* History */}
        <div>
          <h2 className="mb-2 text-sm font-semibold">History</h2>
          <ol className="space-y-2 border-l-2 border-slate-200 pl-3">
            {lead.activities.map((a) => {
              const meta = ACTIVITY_LABEL[a.type] ?? { label: a.type, color: "bg-slate-400" };
              const assignedName = a.type === "ASSIGNED" && a.reason ? userNames.get(a.reason) : null;
              return (
                <li key={a.id} className="relative text-sm">
                  <span className={`absolute -left-[18px] top-1.5 h-2 w-2 rounded-full ${meta.color}`} />
                  <span className="font-medium">{meta.label}</span>
                  {a.type !== "ASSIGNED" && a.reason && <span> · {a.reason}</span>}
                  {assignedName && <span> · {assignedName}</span>}
                  {a.detail && <span className="text-slate-500"> · {a.detail}</span>}
                  {a.remarks && <span className="text-slate-600"> · “{a.remarks}”</span>}
                  <span className="text-xs text-slate-400">
                    {" "}· {formatDateTime(a.createdAt)} · {a.user?.name ?? "System"}
                    {a.nextFollowUpAt && ` · next ${formatDate(a.nextFollowUpAt)}`}
                  </span>
                </li>
              );
            })}
          </ol>
        </div>
      </div>
    </div>
  );
}
