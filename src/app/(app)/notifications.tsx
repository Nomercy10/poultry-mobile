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
import { isAdmin } from '@/features/auth/permissions';
import {
  type AppNotification,
  notificationIcon,
  notificationTarget,
  notificationTone,
  useCheckAlerts,
  useMarkAllRead,
  useMarkRead,
  useNotifications,
} from '@/features/notifications/api';
import { errorMessage } from '@/lib/api/messages';
import { formatDay, relativeDay } from '@/lib/dates';
import { useAuth } from '@/store/auth';
import { useTheme } from '@/theme/use-theme';

/** Low feed, vaccines due, high deaths and unpaid bills, newest first. */
export default function NotificationsScreen() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const user = useAuth((s) => s.user);
  const list = useNotifications();
  const markAll = useMarkAllRead();
  const check = useCheckAlerts();
  const items = list.data?.items ?? [];
  const unread = list.data?.unread ?? 0;
  const fresh = items.filter((n) => !n.isRead);
  const seen = items.filter((n) => n.isRead);

  return (
    <Screen edges={['top', 'bottom']} refreshing={list.isRefetching} onRefresh={() => void list.refetch()}>
      <FormHeader
        title={t('notifications.title')}
        subtitle={unread > 0 ? t('notifications.unread', { count: unread }) : undefined}
        right={
          unread > 0 ? (
            <Button
              compact
              variant="ghost"
              label={t('notifications.markAll')}
              onPress={() => markAll.mutate()}
              loading={markAll.isPending}
              testID="mark-all-read"
            />
          ) : undefined
        }
      />
      {list.isError && (
        <Banner message={errorMessage(list.error, t)} actionLabel={t('common.retry')} onAction={() => void list.refetch()} />
      )}
      {isAdmin(user) && (
        <>
          <Button
            variant="secondary"
            icon="bell-ring-outline"
            label={t('notifications.checkNow')}
            onPress={() => check.mutate()}
            loading={check.isPending}
            testID="check-alerts"
          />
          {check.isSuccess && (
            <Text variant="caption" tone="muted">
              {t('notifications.checked')}
            </Text>
          )}
          {check.isError && <Banner message={errorMessage(check.error, t)} />}
        </>
      )}
      {list.isPending ? (
        <ActivityIndicator color={colors.primary} />
      ) : items.length === 0 && !list.isError ? (
        <EmptyState icon="bell-check-outline" title={t('notifications.empty')} message={t('notifications.emptyHint')} />
      ) : (
        <>
          {fresh.length > 0 && (
            <Section title={t('notifications.new')}>
              {fresh.map((n) => (
                <NotificationRow key={n.id} n={n} />
              ))}
            </Section>
          )}
          {seen.length > 0 && (
            <Section title={t('notifications.earlier')}>
              {seen.map((n) => (
                <NotificationRow key={n.id} n={n} />
              ))}
            </Section>
          )}
        </>
      )}
    </Screen>
  );
}

function NotificationRow({ n }: { n: AppNotification }) {
  const { t } = useTranslation();
  const markRead = useMarkRead();
  const target = notificationTarget(n);
  const day = relativeDay(n.createdAt);
  const when = day ? t(`common.${day}`) : formatDay(n.createdAt);
  // The server writes the message in English; the heading follows the app language.
  const heading = t(`notifications.types.${n.type}`, { defaultValue: n.title });

  function open() {
    if (!n.isRead) markRead.mutate(n.id);
    if (target) router.push(target);
  }

  return (
    <ListRow
      icon={notificationIcon(n.type)}
      title={heading}
      subtitle={`${n.message} · ${when}`}
      badge={n.isRead ? undefined : t('notifications.newBadge')}
      badgeTone={notificationTone(n.type)}
      subtitleLines={4}
      chevron={!!target}
      onPress={target || !n.isRead ? open : undefined}
      testID={`notification-${n.id}`}
    />
  );
}
