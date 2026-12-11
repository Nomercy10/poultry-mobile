import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { Banner } from '@/components/ui/banner';
import { formatDay } from '@/lib/dates';
import { useAuth } from '@/store/auth';

/** On both home screens while the account is waiting to be deleted. */
export function DeletionBanner() {
  const { t } = useTranslation();
  const at = useAuth((s) => s.user?.deletionScheduledAt);
  if (!at) return null;
  return (
    <Banner
      tone="danger"
      message={t('account.pending', { date: formatDay(at) })}
      actionLabel={t('account.cancel')}
      onAction={() => router.push('/delete-account')}
    />
  );
}
