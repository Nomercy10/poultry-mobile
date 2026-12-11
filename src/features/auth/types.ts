// Mirrors backend/src/common/types/permissions.ts and auth.service.ts in the web repo.

export type PermissionModule =
  | 'DASHBOARD'
  | 'CHICKEN'
  | 'EGG'
  | 'FEED'
  | 'EXPENSE'
  | 'REVENUE'
  | 'INVENTORY'
  | 'EMPLOYEE'
  | 'REPORT'
  | 'SETTINGS'
  | 'USER'
  | 'CUSTOMER'
  | 'SUPPLIER'
  | 'RENEWAL';

export type PermissionAction = 'CREATE' | 'READ' | 'UPDATE' | 'DELETE' | 'EXPORT' | 'PRINT';

/** `MODULE:ACTION`, e.g. `EGG:CREATE`. */
export type PermissionKey = `${PermissionModule}:${PermissionAction}`;

/** GET /auth/me */
export type Me = {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  role: string;
  status: string;
  permissions: string[];
  employee: { assignedModules: string } | null;
  /** When this account will be deleted, if its owner asked for that. */
  deletionScheduledAt?: string | null;
  /** Plan the server says applies now, after trial and grace rules (backend planSummary). */
  plan?: string | null;
  /** The farm business this session acts for (backend sessionUser). */
  organization?: {
    id: string;
    name: string;
    role: string;
    planStatus?: 'TRIALING' | 'ACTIVE' | 'PAST_DUE' | 'CANCELED';
    trialEndsAt?: string | null;
    limits?: ServerLimits;
  };
  /** Every farm business this login belongs to. */
  organizations?: { id: string; name: string; role: string }[];
};

/** Plan limits as the server sends them: null = no limit. */
export type ServerLimits = Partial<Record<'farms' | 'activeBatches' | 'people' | 'customers' | 'historyMonths' | 'reportDays', number | null>>;

export type TokenPair = { accessToken: string; refreshToken: string };

/**
 * What every login method returns: email + password today, phone + OTP later.
 * The session store only ever deals with this shape.
 */
export type AuthSession = TokenPair & {
  user: Pick<Me, 'id' | 'name' | 'email' | 'role' | 'permissions'>;
};

export type LoginMethod = 'password' | 'phone-otp';
