import type { Me, ServerLimits } from '@/features/auth/types';

import { PLANS, type Plan, type PlanId, type PlanLimits } from './catalog';

// The server decides the plan (web repo backend/src/modules/plans/effective.ts):
// it applies the trial, grace period and any deal the company made, so the app
// never works it out from the email or the stored subscription.

type PlanUser = Pick<Me, 'plan' | 'organization'>;

/** A server that sends no plan we know gets the most limited one, never a paid one by accident. */
const FALLBACK_PLAN: PlanId = 'free';

export function resolvePlanId(user: PlanUser | null): PlanId {
  const id = user?.plan;
  return id && id in PLANS ? (id as PlanId) : FALLBACK_PLAN;
}

/** The server's limits include any deal for this farm business; null means no limit. */
function mergeLimits(base: PlanLimits, server: ServerLimits | undefined): PlanLimits {
  if (!server) return base;
  const merged = { ...base };
  for (const key of Object.keys(base) as (keyof PlanLimits)[]) {
    const value = server[key];
    if (value === null) merged[key] = Infinity;
    else if (typeof value === 'number') merged[key] = value;
  }
  return merged;
}

export function resolvePlan(user: PlanUser | null): Plan {
  const plan = PLANS[resolvePlanId(user)];
  const limits = mergeLimits(plan.limits, user?.organization?.limits);
  return limits === plan.limits ? plan : { ...plan, limits };
}
