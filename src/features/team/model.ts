// Team, roles and permissions: shapes from the backend (users, employees and
// roles modules in the web repo) and the pure rules the screens use.

import { passwordProblems, type PasswordProblem } from '@/features/auth/password';
import type { Plan } from '@/features/plans/catalog';

export type UserStatus = 'ACTIVE' | 'INACTIVE' | 'SUSPENDED';
export const USER_STATUSES: UserStatus[] = ['ACTIVE', 'INACTIVE', 'SUSPENDED'];

export type RoleSummary = { id: string; name: string; description: string | null; isSystem: boolean };

/** GET /users rows. */
export type TeamUser = {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  status: UserStatus;
  lastLoginAt: string | null;
  createdAt: string;
  role: RoleSummary;
};

/** GET /users/:id adds the employee record. */
export type TeamUserDetail = TeamUser & {
  employee: { id: string; phone: string | null; address: string | null; joinDate: string | null } | null;
};

export type Permission = { id: string; module: string; action: string };

/** GET /roles */
export type Role = RoleSummary & {
  rolePermissions: { permission: Permission }[];
  _count?: { users: number };
};

// ── People limit ─────────────────────────────────────────────────────────────

/** Accounts that count against the plan: everyone who can still sign in. */
export function countedPeople(users: readonly Pick<TeamUser, 'status'>[]): number {
  return users.filter((u) => u.status === 'ACTIVE').length;
}

/** Pending invites hold a place on the plan too, as the server counts them. */
export function canAddPerson(plan: Plan, users: readonly Pick<TeamUser, 'status'>[], pendingInvites = 0): boolean {
  return countedPeople(users) + pendingInvites < plan.limits.people;
}

// ── Member form ──────────────────────────────────────────────────────────────

export type MemberInput = { name: string; email: string; phone: string; password: string; roleId: string | null };

export type MemberErrors = {
  name?: 'required';
  email?: 'invalid';
  phone?: 'invalid';
  password?: PasswordProblem;
  roleId?: 'required';
};

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** New members need email and password; edits only check what can change. */
export function validateMember(input: MemberInput, isNew: boolean): MemberErrors {
  const errors: MemberErrors = {};
  if (input.name.trim().length < 2) errors.name = 'required';
  const digits = input.phone.replace(/\D/g, '');
  if (input.phone.trim() && digits.length < 10) errors.phone = 'invalid';
  if (!input.roleId) errors.roleId = 'required';
  if (isNew) {
    if (!EMAIL.test(input.email.trim())) errors.email = 'invalid';
    const problem = passwordProblems(input.password)[0];
    if (problem) errors.password = problem;
  }
  return errors;
}

// ── Roles and permissions ────────────────────────────────────────────────────

/** The order modules appear in on the role screen: daily work first, admin last. */
const MODULE_ORDER = [
  'DASHBOARD',
  'CHICKEN',
  'EGG',
  'FEED',
  'INVENTORY',
  'REVENUE',
  'EXPENSE',
  'CUSTOMER',
  'SUPPLIER',
  'RENEWAL',
  'REPORT',
  'EMPLOYEE',
  'USER',
  'SETTINGS',
];
const ACTION_ORDER = ['READ', 'CREATE', 'UPDATE', 'DELETE', 'EXPORT', 'PRINT'];

function rank(order: string[], value: string) {
  const i = order.indexOf(value);
  return i === -1 ? order.length : i;
}

/** Group the server's permission list by module, in a stable, readable order. */
export function permissionGrid(permissions: readonly Permission[]): { module: string; actions: string[] }[] {
  const byModule = new Map<string, string[]>();
  for (const p of permissions) {
    const list = byModule.get(p.module) ?? [];
    list.push(p.action);
    byModule.set(p.module, list);
  }
  return [...byModule.entries()]
    .sort(([a], [b]) => rank(MODULE_ORDER, a) - rank(MODULE_ORDER, b) || a.localeCompare(b))
    .map(([module, actions]) => ({
      module,
      actions: [...actions].sort((a, b) => rank(ACTION_ORDER, a) - rank(ACTION_ORDER, b)),
    }));
}

export const permKey = (module: string, action: string) => `${module}:${action}`;

export function rolePermissionKeys(role: Pick<Role, 'rolePermissions'>): Set<string> {
  return new Set(role.rolePermissions.map((rp) => permKey(rp.permission.module, rp.permission.action)));
}

/**
 * Turn one permission on or off. Anything else in a module needs READ, so
 * turning READ off clears the module and turning another action on adds READ.
 */
export function togglePermission(current: ReadonlySet<string>, module: string, action: string): Set<string> {
  const next = new Set(current);
  const key = permKey(module, action);
  if (next.has(key)) {
    next.delete(key);
    if (action === 'READ') {
      for (const k of current) if (k.startsWith(`${module}:`)) next.delete(k);
    }
  } else {
    next.add(key);
    if (action !== 'READ') next.add(permKey(module, 'READ'));
  }
  return next;
}

export function toPermissionList(keys: ReadonlySet<string>): { module: string; action: string }[] {
  return [...keys].map((k) => {
    const [module, action] = k.split(':');
    return { module, action };
  });
}

/** ADMIN can do everything on the server whatever its list says, so it isn't edited. */
export function isAdminRole(role: Pick<RoleSummary, 'name'>) {
  return role.name === 'ADMIN';
}

export function canDeleteRole(role: Pick<Role, 'isSystem' | '_count'>) {
  return !role.isSystem && (role._count?.users ?? 0) === 0;
}

export function validateRoleName(name: string, existing: readonly Pick<RoleSummary, 'name'>[]): 'required' | 'taken' | null {
  const clean = name.trim();
  if (clean.length < 2) return 'required';
  if (existing.some((r) => r.name.toLowerCase() === clean.toLowerCase())) return 'taken';
  return null;
}

/** Roles seen on the team list, for people who can add members but not read /roles. */
export function rolesFromTeam(users: readonly Pick<TeamUser, 'role'>[]): RoleSummary[] {
  const byId = new Map<string, RoleSummary>();
  for (const u of users) byId.set(u.role.id, u.role);
  return [...byId.values()].sort((a, b) => a.name.localeCompare(b.name));
}
