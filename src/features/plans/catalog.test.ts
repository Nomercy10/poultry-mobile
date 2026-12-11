import { allowedFarms, canAddBatch, hasFeature, historyStart, PLANS } from './catalog';
import { resolvePlan, resolvePlanId } from './resolve';

import en from '@/i18n/en.json';
import hi from '@/i18n/hi.json';
import mr from '@/i18n/mr.json';

describe('plan catalog', () => {
  it('never paywalls daily recording: Free has a farm and two active batches', () => {
    expect(PLANS.free.limits.farms).toBe(1);
    expect(canAddBatch(PLANS.free, 1)).toBe(true);
    expect(canAddBatch(PLANS.free, 2)).toBe(false);
    expect(canAddBatch(PLANS.pro, 40)).toBe(true);
  });

  it('puts money features on paid plans only', () => {
    expect(hasFeature(PLANS.free, 'exports')).toBe(false);
    expect(hasFeature(PLANS.pro, 'exports')).toBe(true);
    expect(hasFeature(PLANS.pro, 'multiFarmDashboard')).toBe(false);
    expect(hasFeature(PLANS.business, 'multiFarmDashboard')).toBe(true);
  });

  it('splits farms into allowed and locked', () => {
    expect(allowedFarms(PLANS.free, ['a', 'b', 'c'])).toEqual({ allowed: ['a'], locked: ['b', 'c'] });
    expect(allowedFarms(PLANS.integrator, ['a', 'b'])).toEqual({ allowed: ['a', 'b'], locked: [] });
  });

  it('limits Free history to 1 month', () => {
    expect(historyStart(PLANS.free, new Date(2026, 10, 23))).toBe('2026-10-23');
    expect(historyStart(PLANS.pro)).toBeNull();
  });
});

describe('resolvePlan', () => {
  it('uses the plan the server sends, whatever the email', () => {
    expect(resolvePlanId({ plan: 'pro' })).toBe('pro');
    expect(resolvePlanId({ plan: 'business' })).toBe('business');
  });

  it('falls back to Free, never a paid plan, when the server sends none or one it does not know', () => {
    expect(resolvePlanId(null)).toBe('free');
    expect(resolvePlanId({})).toBe('free');
    expect(resolvePlanId({ plan: 'nonsense' })).toBe('free');
  });

  it("applies the server's limits, so a deal for one farm business shows in the app", () => {
    const plan = resolvePlan({ plan: 'free', organization: { id: 'o', name: 'O', role: 'ADMIN', limits: { farms: 3, activeBatches: null } } });
    expect(plan.id).toBe('free');
    expect(plan.limits.farms).toBe(3);
    expect(plan.limits.activeBatches).toBe(Infinity);
    expect(plan.limits.people).toBe(PLANS.free.limits.people);
    expect(plan.features).toBe(PLANS.free.features);
  });

  it('keeps the catalog plan as is when the server sends no limits', () => {
    expect(resolvePlan({ plan: 'pro' })).toBe(PLANS.pro);
  });
});

describe('store rules: the app sells nothing yet', () => {
  it.each([
    ['en', en, /upgrad|₹|coming soon|website/i],
    ['hi', hi, /अपग्रेड|₹|वेबसाइट/],
    ['mr', mr, /अपग्रेड|₹|वेबसाइट/],
  ])('has no upgrade, price or website wording about plans (%s)', (_lang, texts, banned) => {
    expect(JSON.stringify([texts.plans, texts.team, texts.farmsAdmin, texts.reports, texts.signup])).not.toMatch(banned);
  });
});
