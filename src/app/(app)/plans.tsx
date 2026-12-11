import { useTranslation } from 'react-i18next';

import { Banner } from '@/components/ui/banner';
import { Button } from '@/components/ui/button';
import { Screen } from '@/components/ui/screen';
import { ScreenHeader } from '@/components/ui/screen-header';
import { Text } from '@/components/ui/text';
import { PLANS } from '@/features/plans/catalog';
import { PlanCard } from '@/features/plans/plan-card';
import { usePlan } from '@/features/plans/use-plan';
import { formatDay } from '@/lib/dates';
import { leave } from '@/lib/navigation';
import { useAuth } from '@/store/auth';

// What this farm's plan includes, and nothing to buy: until the app can sell a plan
// through the stores, they refuse prices, "upgrade" wording and other paid plans here.
export default function PlansScreen() {
  const { t } = useTranslation();
  const plan = usePlan();
  const org = useAuth((s) => s.user?.organization);
  const trialEnds = org?.planStatus === 'TRIALING' && plan.id !== 'free' ? org.trialEndsAt : null;

  return (
    <Screen edges={['top', 'bottom']}>
      <ScreenHeader
        title={t('plans.yourPlan')}
        right={<Button label={t('common.close')} variant="ghost" compact onPress={() => leave('/more')} />}
      />
      {!!trialEnds && <Banner tone="info" message={t('plans.trialUntil', { date: formatDay(trialEnds) })} />}
      <PlanCard plan={plan} current />
      {!!trialEnds && (
        <>
          <Text variant="heading">{t('plans.afterTrial')}</Text>
          <PlanCard plan={PLANS.free} current={false} />
        </>
      )}
      <Text tone="muted">{t('plans.everyPlan')}</Text>
    </Screen>
  );
}
