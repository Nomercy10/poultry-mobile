import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator } from 'react-native';

import { Banner } from '@/components/ui/banner';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { FormHeader } from '@/components/ui/form-header';
import { ListRow } from '@/components/ui/list-row';
import { Screen } from '@/components/ui/screen';
import { Section } from '@/components/ui/section';
import { Text } from '@/components/ui/text';
import { can } from '@/features/auth/permissions';
import { useFarms } from '@/features/farms/api';
import { usePlan } from '@/features/plans/use-plan';
import { errorMessage } from '@/lib/api/messages';
import { useAuth } from '@/store/auth';
import { useTheme } from '@/theme/use-theme';

/** The farms (sites) this business runs. */
export default function FarmsScreen() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const user = useAuth((s) => s.user);
  const plan = usePlan();
  const farms = useFarms();
  const list = farms.data ?? [];
  const open = list.filter((f) => f.isActive).length;
  const limit = plan.limits.farms;
  const roomLeft = open < limit;

  return (
    <Screen edges={['top', 'bottom']} refreshing={farms.isRefetching} onRefresh={() => void farms.refetch()}>
      <FormHeader
        title={t('more.farms')}
        subtitle={farms.data && Number.isFinite(limit) ? t('farmsAdmin.usage', { count: open, limit }) : undefined}
      />
      {can(user, 'SETTINGS', 'CREATE') && (
        <>
          <Button
            label={t('farmsAdmin.add')}
            icon="barn"
            onPress={() => router.push('/farms/farm')}
            disabled={!farms.data || !roomLeft}
            testID="add-farm"
          />
          {farms.data && !roomLeft && (
            <>
              <Text variant="caption" tone="muted">
                {t('farmsAdmin.limitReached', { count: limit, plan: t(`plans.${plan.id}`) })}
              </Text>
              <Button variant="ghost" compact label={t('team.seePlans')} onPress={() => router.push('/plans')} />
            </>
          )}
        </>
      )}
      {farms.isError && <Banner message={errorMessage(farms.error, t)} actionLabel={t('common.retry')} onAction={() => void farms.refetch()} />}
      {farms.isPending ? (
        <ActivityIndicator color={colors.primary} />
      ) : list.length === 0 && !farms.isError ? (
        <EmptyState icon="barn" title={t('farmsAdmin.empty')} />
      ) : (
        <Section>
          {list.map((farm) => (
            <ListRow
              key={farm.id}
              icon="barn"
              title={farm.name}
              subtitle={farm.location ?? undefined}
              badge={farm.isActive ? undefined : t('farmsAdmin.closed')}
              badgeTone="warning"
              onPress={can(user, 'SETTINGS', 'UPDATE') ? () => router.push({ pathname: '/farms/farm', params: { id: farm.id } }) : undefined}
              testID={`farm-${farm.id}`}
            />
          ))}
        </Section>
      )}
    </Screen>
  );
}
