// Audit trail rows from GET /audit-logs (backend common/utils/audit.ts writes them).

import type { IconName } from '@/components/ui/icon';

export type AuditAction = 'CREATE' | 'UPDATE' | 'DELETE' | 'LOGIN' | 'LOGOUT' | 'EXPORT' | 'PASSWORD_RESET';

export type AuditEntry = {
  id: string;
  action: string;
  entityType: string;
  entityId: string | null;
  /** JSON text of what was sent, when the server kept it. */
  changes: string | null;
  createdAt: string;
  user: { id: string; name: string; email: string } | null;
};

/** Filter chips; each maps to one entityType the server can filter on. */
export const AUDIT_FILTERS = [
  { key: 'all', entityType: undefined },
  { key: 'sales', entityType: 'Revenue' },
  { key: 'expenses', entityType: 'Expense' },
  { key: 'eggs', entityType: 'EggInventory' },
  { key: 'feed', entityType: 'FeedInventory' },
  { key: 'batches', entityType: 'ChickenBatch' },
  { key: 'people', entityType: 'User' },
  { key: 'farms', entityType: 'Farm' },
] as const;

export type AuditFilterKey = (typeof AUDIT_FILTERS)[number]['key'];

export function auditIcon(action: string): IconName {
  switch (action) {
    case 'CREATE':
      return 'plus-circle-outline';
    case 'UPDATE':
      return 'pencil-outline';
    case 'DELETE':
      return 'delete-outline';
    case 'LOGIN':
    case 'LOGOUT':
      return 'login';
    case 'EXPORT':
      return 'file-export-outline';
    case 'PASSWORD_RESET':
      return 'lock-reset';
    default:
      return 'history';
  }
}

export function auditTone(action: string): 'danger' | 'success' | 'neutral' {
  if (action === 'DELETE') return 'danger';
  if (action === 'CREATE') return 'success';
  return 'neutral';
}

/** Field names that were sent, never their values (they can hold passwords or amounts). */
export function changedFields(changes: string | null, max = 4): { fields: string[]; more: number } {
  if (!changes) return { fields: [], more: 0 };
  let parsed: unknown;
  try {
    parsed = JSON.parse(changes);
  } catch {
    return { fields: [], more: 0 };
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return { fields: [], more: 0 };
  const keys = Object.keys(parsed).filter((k) => !/password/i.test(k));
  return { fields: keys.slice(0, max), more: Math.max(0, keys.length - max) };
}
