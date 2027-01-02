"use client";

import { createContext, useActionState, useContext, useEffect, useRef, useState, useTransition } from "react";
import { createPortal } from "react-dom";
import { KeyRound, Loader2, MoreHorizontal, Pencil, Plus, Power, RefreshCw } from "lucide-react";
import type { Role } from "@prisma/client";
import {
  ChoiceGroup, Drawer, DrawerFooter, Field, FormError, Select, Toast, submitKeepingValues, type FormState,
} from "@/components/ui";
import { createUser, resetPassword, setUserActive, updateUser } from "./actions";

export type UserRow = {
  id: string; name: string; email: string; phone: string; employeeCode: string; role: Role; isActive: boolean;
  branchId: string; teamLeaderId: string; rto: string;
  icropId: string; icropPassword: string;
};

type Option = { value: string; label: string };
type TeamOptions = {
  branches: Option[];
  /** Active Team Leaders, with their branch. */
  teamLeaders: { id: string; name: string; branchId: string }[];
  /** Active Sales Manager name per branch id. */
  managers: Record<string, string>;
};
const TeamContext = createContext<TeamOptions>({ branches: [], teamLeaders: [], managers: {} });

export function BranchesProvider({ children, ...team }: TeamOptions & { children: React.ReactNode }) {
  return <TeamContext.Provider value={team}>{children}</TeamContext.Provider>;
}

const ROLE_VALUE: Record<string, Role> = {
  "Sub Admin": "SUB_ADMIN",
  CAC: "CAC",
  "Sales Officer": "SALES_OFFICER",
  "Team Leader": "TEAM_LEADER",
  "Sales Manager": "SALES_MANAGER",
  "VP Sales": "VP_SALES",
  "Cluster Head": "CLUSTER_HEAD",
  "Marketing Agent": "MARKETING_AGENT",
  "Marketing Branch Head": "MARKETING_BRANCH_HEAD",
  "Used Cars": "USED_CARS",
};
const ROLE_CHOICES = Object.keys(ROLE_VALUE);
const ROLE_CHOICE: Partial<Record<Role, string>> = Object.fromEntries(Object.entries(ROLE_VALUE).map(([k, v]) => [v, k]));
const BRANCH_ROLES: Role[] = ["SALES_OFFICER", "TEAM_LEADER", "SALES_MANAGER", "MARKETING_AGENT", "MARKETING_BRANCH_HEAD"];

function generatePassword() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789";
  const arr = new Uint32Array(10);
  crypto.getRandomValues(arr);
  return Array.from(arr, (n) => chars[n % chars.length]).join("") + "@1";
}

function PasswordInput({ error }: { error?: string }) {
  const [value, setValue] = useState("");
  return (
    <Field label="Password" name="password" error={error} hint="Share this with the user. At least 8 characters." required>
      <div className="flex gap-2">
        <input id="password" name="password" type="text" value={value} onChange={(e) => setValue(e.target.value)} className="input font-mono" autoComplete="new-password" />
        <button type="button" onClick={() => setValue(generatePassword())} className="btn-secondary shrink-0 px-3" title="Generate password">
          <RefreshCw size={16} /> Generate
        </button>
      </div>
    </Field>
  );
}

/* ---------- Create / edit form ---------- */

function UserForm({ user, onClose, onSaved }: { user?: UserRow; onClose: () => void; onSaved: (msg: string) => void }) {
  const [state, action, pending] = useActionState<FormState, FormData>(user ? updateUser : createUser, undefined);
  const { branches, teamLeaders, managers } = useContext(TeamContext);
  const [branchId, setBranchId] = useState(user?.branchId ?? "");
  const [teamLeaderId, setTeamLeaderId] = useState(user?.teamLeaderId ?? "");
  const [roleChoice, setRoleChoice] = useState(user ? ROLE_CHOICE[user.role] ?? "" : "CAC");
  const fe = state?.fieldErrors ?? {};

  useEffect(() => {
    if (state?.ok) onSaved(state.message ?? "Saved");
  }, [state, onSaved]);

  const isAdminRow = user?.role === "ADMIN";
  const role = ROLE_VALUE[roleChoice];

  return (
    <form
      onSubmit={submitKeepingValues((fd) => {
        if (role) fd.set("role", role);
        action(fd);
      })}
      className="flex flex-1 flex-col overflow-hidden"
    >
      <div className="flex-1 space-y-5 overflow-y-auto p-6">
        <FormError message={state?.error} />
        {user && <input type="hidden" name="id" value={user.id} />}

        <Field label="Role" name="role" error={fe.role} required>
          {isAdminRow ? (
            <input className="input" value="Admin" disabled />
          ) : (
            <ChoiceGroup name="roleChoice" options={ROLE_CHOICES} value={roleChoice} onChange={setRoleChoice} />
          )}
        </Field>

        <Field label="Full name" name="name" error={fe.name} required>
          <input id="name" name="name" defaultValue={user?.name} className="input" placeholder="e.g. Rahul Sharma" />
        </Field>
        <Field label="Email" name="email" error={fe.email} hint="Used to sign in." required>
          <input id="email" name="email" type="email" defaultValue={user?.email} className="input" placeholder="rahul@company.com" />
        </Field>
        <div className="grid grid-cols-2 gap-4">
          <Field label="Phone" name="phone" error={fe.phone}>
            <input id="phone" name="phone" defaultValue={user?.phone} className="input" placeholder="+91 98765 43210" />
          </Field>
          <Field label="Employee code" name="employeeCode" error={fe.employeeCode}>
            <input id="employeeCode" name="employeeCode" defaultValue={user?.employeeCode} className="input" placeholder="SO-101" />
          </Field>
        </div>
        {role && BRANCH_ROLES.includes(role) && (
          <Field
            label="Branch"
            name="branchId"
            error={fe.branchId}
            required
            hint={
              branches.length === 0 ? "No branches yet. Add them under Settings → Branches."
              : role === "SALES_OFFICER" ? "Qualified leads for this branch can be given to this Sales Officer."
              : role === "TEAM_LEADER" ? (branchId ? `Reports to the branch's Sales Manager: ${managers[branchId] ?? "not added yet"}.` : "Reports to the branch's Sales Manager.")
              : role === "MARKETING_AGENT" ? "Marketing in-charge for this branch. Marketing leads will be tagged to this branch."
              : role === "MARKETING_BRANCH_HEAD" ? "Marketing Branch Head oversees the Marketing in-charges of this branch and sets their plans."
              : "Each branch has one Sales Manager. All Team Leaders of the branch report to them."
            }
          >
            <Select
              name="branchId"
              options={branches}
              value={branchId}
              onChange={(v) => { setBranchId(v); setTeamLeaderId(""); }}
              placeholder="Select branch"
            />
          </Field>
        )}
        {role === "TEAM_LEADER" && (
          <Field label="RTO handled" name="rto" error={fe.rto} required hint="Which RTO does this Team Leader handle? (e.g. KL-07 Thrissur)">
            <input id="rto" name="rto" defaultValue={user?.rto} className="input" placeholder="e.g. KL-07 Thrissur" />
          </Field>
        )}
        {role === "SALES_OFFICER" && (() => {
          const options = teamLeaders.filter((t) => t.branchId === branchId).map((t) => ({ value: t.id, label: t.name }));
          return (
            <Field
              label="Team Leader"
              name="teamLeaderId"
              error={fe.teamLeaderId}
              required
              hint={!branchId ? "Select the branch first." : options.length === 0 ? "No Team Leaders in this branch yet. Add the Team Leader first." : undefined}
            >
              <Select name="teamLeaderId" options={options} value={teamLeaderId} onChange={setTeamLeaderId} placeholder="Select Team Leader" disabled={!branchId} />
            </Field>
          );
        })()}
        {!user && <PasswordInput error={fe.password} />}

        <div className="grid grid-cols-2 gap-4 border-t border-slate-200 pt-5">
          <Field label="iCrop ID" name="icropId" error={fe.icropId} hint="Used to sign in to iCrop on this user's behalf.">
            <input id="icropId" name="icropId" defaultValue={user?.icropId} className="input" placeholder="e.g. NIP123" autoComplete="off" />
          </Field>
          <Field label="iCrop password" name="icropPassword" error={fe.icropPassword}>
            <input id="icropPassword" name="icropPassword" type="text" defaultValue={user?.icropPassword} className="input font-mono" placeholder="iCrop password" autoComplete="off" />
          </Field>
        </div>
      </div>
      <DrawerFooter onCancel={onClose} pending={pending} submitLabel={user ? "Save changes" : "Create user"} />
    </form>
  );
}

export function AddUserButton() {
  const [open, setOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  return (
    <>
      <button onClick={() => setOpen(true)} className="btn-primary">
        <Plus size={16} /> Add user
      </button>
      {open && (
        <Drawer title="Add user" onClose={() => setOpen(false)}>
          <UserForm onClose={() => setOpen(false)} onSaved={(m) => { setOpen(false); setToast(m); }} />
        </Drawer>
      )}
      {toast && <Toast message={toast} onDone={() => setToast(null)} />}
    </>
  );
}

/* ---------- Reset password ---------- */

function ResetPasswordForm({ user, onClose, onSaved }: { user: UserRow; onClose: () => void; onSaved: (m: string) => void }) {
  const [state, action, pending] = useActionState<FormState, FormData>(resetPassword, undefined);
  useEffect(() => {
    if (state?.ok) onSaved(`Password reset for ${user.name}`);
  }, [state, onSaved, user.name]);
  return (
    <form onSubmit={submitKeepingValues(action)} className="flex flex-1 flex-col">
      <div className="flex-1 space-y-5 p-6">
        <input type="hidden" name="id" value={user.id} />
        <p className="text-sm text-slate-600">
          Set a new password for <span className="font-medium text-slate-900">{user.name}</span>. Their old password will stop working.
        </p>
        <PasswordInput error={state?.fieldErrors?.password} />
      </div>
      <DrawerFooter onCancel={onClose} pending={pending} submitLabel="Reset password" />
    </form>
  );
}

/* ---------- Row actions menu ---------- */

export function RowActions({ user, isSelf }: { user: UserRow; isSelf: boolean }) {
  const [menu, setMenu] = useState(false);
  const [dialog, setDialog] = useState<"edit" | "password" | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const [coords, setCoords] = useState<{ top: number; right: number } | null>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const positionMenu = () => {
    const rect = buttonRef.current?.getBoundingClientRect();
    if (!rect) return;
    const width = 192; // w-48
    const menuHeight = isSelf ? 90 : 130;
    const spaceBelow = window.innerHeight - rect.bottom;
    const openUp = spaceBelow < menuHeight + 8;
    setCoords({
      top: openUp ? rect.top - menuHeight - 4 : rect.bottom + 4,
      right: Math.max(8, window.innerWidth - rect.right),
    });
    void width;
  };

  useEffect(() => {
    if (!menu) return;
    positionMenu();
    const onClick = (e: MouseEvent) => {
      const target = e.target as Node;
      if (menuRef.current?.contains(target) || buttonRef.current?.contains(target)) return;
      setMenu(false);
    };
    const onScroll = () => setMenu(false);
    document.addEventListener("mousedown", onClick);
    window.addEventListener("resize", onScroll);
    window.addEventListener("scroll", onScroll, true);
    return () => {
      document.removeEventListener("mousedown", onClick);
      window.removeEventListener("resize", onScroll);
      window.removeEventListener("scroll", onScroll, true);
    };
  }, [menu]);

  const toggleActive = () => {
    setMenu(false);
    const verb = user.isActive ? "disabled" : "enabled";
    if (user.isActive && !confirm(`Disable ${user.name}? They will be signed out and can't log in until re-enabled.`)) return;
    startTransition(async () => {
      await setUserActive(user.id, !user.isActive);
      setToast(`${user.name} ${verb}`);
    });
  };

  const item = "flex w-full cursor-pointer items-center gap-2 px-3 py-2 text-left text-sm hover:bg-slate-50";

  return (
    <div className="relative inline-block text-left">
      <button ref={buttonRef} onClick={() => setMenu((m) => !m)} aria-label={`Actions for ${user.name}`} disabled={pending}
        className="cursor-pointer rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700">
        {pending ? <Loader2 size={18} className="animate-spin" /> : <MoreHorizontal size={18} />}
      </button>
      {menu && coords && createPortal(
        <div ref={menuRef} style={{ position: "fixed", top: coords.top, right: coords.right }}
          className="z-50 w-48 rounded-lg border border-slate-200 bg-white py-1 shadow-lg">
          <button className={item} onClick={() => { setMenu(false); setDialog("edit"); }}>
            <Pencil size={15} className="text-slate-400" /> Edit details
          </button>
          <button className={item} onClick={() => { setMenu(false); setDialog("password"); }}>
            <KeyRound size={15} className="text-slate-400" /> Reset password
          </button>
          {!isSelf && (
            <button className={`${item} ${user.isActive ? "text-red-600" : "text-emerald-700"}`} onClick={toggleActive}>
              <Power size={15} /> {user.isActive ? "Disable user" : "Enable user"}
            </button>
          )}
        </div>,
        document.body,
      )}
      {dialog === "edit" && (
        <Drawer title="Edit user" onClose={() => setDialog(null)}>
          <UserForm user={user} onClose={() => setDialog(null)} onSaved={(m) => { setDialog(null); setToast(m); }} />
        </Drawer>
      )}
      {dialog === "password" && (
        <Drawer title="Reset password" onClose={() => setDialog(null)}>
          <ResetPasswordForm user={user} onClose={() => setDialog(null)} onSaved={(m) => { setDialog(null); setToast(m); }} />
        </Drawer>
      )}
      {toast && <Toast message={toast} onDone={() => setToast(null)} />}
    </div>
  );
}
