// Plans and what each one unlocks: final prices and limits (CEO, 2026-12-08).
// The server (web repo backend/src/modules/plans/catalog.ts) is the authority for
// limits; keep the two in step. It also names features that are not built yet (bills with
// the farm's name, GST invoices, staff salary): those join the lists here once they work,
// because the app shows these lists. No prices: the app sells nothing until store payments exist.

export type PlanId = 'free' | 'pro' | 'business' | 'integrator';

/** Paid features, named after what the user gets. Daily recording is never one of them. */
export type FeatureKey =
  | 'fullHistory'
  | 'batchPerformance' // FCR, laying %, liveability against breed standard
  | 'batchProfit'
  | 'exports' // PDF and Excel
  | 'paymentReminders' // a WhatsApp message written for you; you press send
  | 'multiFarmDashboard'
  | 'webDashboard'
  | 'feedStockAlerts'
  | 'cashForecast' // cash for the next 30, 60, 90 days
  | 'feedPlanner' // when to reorder feed, how much, what it costs
  | 'latePayers' // flags customers who keep paying late
  | 'taxPack' // yearly summary and export for the CA
  | 'renewalsUnlimited' // Free keeps 3 open renewals
  | 'creditLimits' // per-customer credit limit and warnings
  | 'reports' // on-screen reports (files are 'exports')
  | 'moneyRecords'; // adding expenses, purchase costs, supplier payments (Free sees them only)

export type PlanLimits = {
  farms: number;
  activeBatches: number;
  /** Owner included. */
  people: number;
  customers: number;
  /** Months of records visible in lists; Infinity = everything. */
  historyMonths: number;
  /** Days covered by on-screen reports. */
  reportDays: number;
};

export type Plan = {
  id: PlanId;
  limits: PlanLimits;
  features: readonly FeatureKey[];
};

const PRO_FEATURES: FeatureKey[] = [
  'fullHistory',
  'batchPerformance',
  'batchProfit',
  'exports',
  'paymentReminders',
  'webDashboard',
  'feedStockAlerts',
  'cashForecast',
  'feedPlanner',
  'latePayers',
  'taxPack',
  'renewalsUnlimited',
  'creditLimits',
  'reports',
  'moneyRecords',
];

const BUSINESS_FEATURES: FeatureKey[] = [...PRO_FEATURES, 'multiFarmDashboard'];

export const PLANS: Record<PlanId, Plan> = {
  free: {
    id: 'free',
    // Owner only, 3 customers, no reports; expenses and purchase costs view-only.
    limits: { farms: 1, activeBatches: 2, people: 1, customers: 3, historyMonths: 1, reportDays: 0 },
    features: [],
  },
  pro: {
    id: 'pro',
    // Owner + 3 staff.
    limits: { farms: 1, activeBatches: Infinity, people: 4, customers: Infinity, historyMonths: Infinity, reportDays: Infinity },
    features: PRO_FEATURES,
  },
  business: {
    id: 'business',
    // Unlimited farms, owner + 15.
    limits: { farms: Infinity, activeBatches: Infinity, people: 16, customers: Infinity, historyMonths: Infinity, reportDays: Infinity },
    features: BUSINESS_FEATURES,
  },
  integrator: {
    id: 'integrator',
    limits: {
      farms: Infinity,
      activeBatches: Infinity,
      people: Infinity,
      customers: Infinity,
      historyMonths: Infinity,
      reportDays: Infinity,
    },
    features: BUSINESS_FEATURES,
  },
};

export function hasFeature(plan: Plan, feature: FeatureKey): boolean {
  return plan.features.includes(feature);
}

export function canAddBatch(plan: Plan, activeBatchCount: number): boolean {
  return activeBatchCount < plan.limits.activeBatches;
}

/** Farms the plan lets the user work with, in the order the server returned them. */
export function allowedFarms<T>(plan: Plan, farms: readonly T[]): { allowed: T[]; locked: T[] } {
  const n = Number.isFinite(plan.limits.farms) ? plan.limits.farms : farms.length;
  return { allowed: farms.slice(0, n), locked: farms.slice(n) };
}

/** Earliest date (YYYY-MM-DD) whose records the plan shows, or null for no limit. */
export function historyStart(plan: Plan, today: Date = new Date()): string | null {
  const months = plan.limits.historyMonths;
  if (!Number.isFinite(months)) return null;
  const start = new Date(today);
  start.setMonth(start.getMonth() - months);
  return toIsoDate(start);
}

export function toIsoDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}
