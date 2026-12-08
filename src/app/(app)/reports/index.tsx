import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { FormHeader } from '@/components/ui/form-header';
import { ListRow } from '@/components/ui/list-row';
import { Screen } from '@/components/ui/screen';
import { Section } from '@/components/ui/section';
import { Text } from '@/components/ui/text';
import { hasFeature } from '@/features/plans/catalog';
import { LockedFeature } from '@/features/plans/locked-feature';
import { usePlan } from '@/features/plans/use-plan';
import { REPORTS } from '@/features/reports/catalog';

/** The seven reports the web app has, each opening on the phone with export and share. */
export default function ReportsScreen() {
  const { t } = useTranslation();
  const plan = usePlan();
  if (!hasFeature(plan, 'reports')) {
    return (
      <Screen edges={['top', 'bottom']}>
        <FormHeader title={t('reports.title')} />
        <LockedFeature feature="reports" />
      </Screen>
    );
  }
  return (
    <Screen edges={['top', 'bottom']}>
      <FormHeader title={t('reports.title')} />
      <Text tone="muted">{t('reports.intro')}</Text>
      <Section>
        {REPORTS.map((r) => (
          <ListRow
            key={r.type}
            icon={r.icon}
            title={t(`reports.types.${r.type}.title`)}
            subtitle={t(`reports.types.${r.type}.hint`)}
            onPress={() => router.push({ pathname: '/reports/[type]', params: { type: r.type } })}
            testID={`report-${r.type}`}
          />
        ))}
      </Section>
    </Screen>
  );
}
