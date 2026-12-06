import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator } from 'react-native';

import { Banner } from '@/components/ui/banner';
import { Button } from '@/components/ui/button';
import { ChoiceChips } from '@/components/ui/choice-chips';
import { EmptyState } from '@/components/ui/empty-state';
import { FormHeader } from '@/components/ui/form-header';
import { ListRow } from '@/components/ui/list-row';
import { Screen } from '@/components/ui/screen';
import { Section } from '@/components/ui/section';
import { Text } from '@/components/ui/text';
import { useAuditLog } from '@/features/audit/api';
import { useTeam } from '@/features/team/api';
import { AUDIT_FILTERS, type AuditEntry, type AuditFilterKey, auditIcon, auditTone, changedFields } from '@/features/audit/model';
import { errorMessage } from '@/lib/api/messages';
import { formatDay, formatTime, relativeDay } from '@/lib/dates';
import { useTheme } from '@/theme/use-theme';

/** Who added, changed or removed what, newest first. Owner only. */
export default function AuditScreen() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const [filter, setFilter] = useState<AuditFilterKey>('all');
  const entityType = AUDIT_FILTERS.find((f) => f.key === filter)?.entityType;
  const log = useAuditLog(entityType);
  const team = useTeam();
  // Sign-ins are written before the server knows who is asking; the entity is the person.
  const names = new Map((team.data ?? []).map((p) => [p.id, p.name]));
  const entries = log.data?.pages.flatMap((p) => p.data) ?? [];
  const total = log.data?.pages[0]?.meta?.total;

  // Group by day so the list reads like a diary.
  const days: { label: string; items: AuditEntry[] }[] = [];
  for (const e of entries) {
    const rel = relativeDay(e.createdAt);
    const label = rel ? t(`common.${rel}`) : formatDay(e.createdAt);
    const last = days[days.length - 1];
    if (last?.label === label) last.items.push(e);
    else days.push({ label, items: [e] });
  }

  return (
    <Screen edges={['top', 'bottom']} refreshing={log.isRefetching && !log.isFetchingNextPage} onRefresh={() => void log.refetch()}>
      <FormHeader title={t('audit.title')} subtitle={total !== undefined ? t('audit.count', { count: total }) : undefined} />
      <Text tone="muted">{t('audit.intro')}</Text>
      <ChoiceChips
        value={filter}
        onChange={setFilter}
        options={AUDIT_FILTERS.map((f) => ({ value: f.key, label: t(`audit.filters.${f.key}`) }))}
        testID="audit-filter"
      />
      {log.isError && <Banner message={errorMessage(log.error, t)} actionLabel={t('common.retry')} onAction={() => void log.refetch()} />}
      {log.isPending ? (
        <ActivityIndicator color={colors.primary} />
      ) : entries.length === 0 && !log.isError ? (
        <EmptyState icon="history" title={t('audit.empty')} />
      ) : (
        days.map((day) => (
          <Section key={day.label} title={day.label}>
            {day.items.map((e) => (
              <AuditRow key={e.id} entry={e} names={names} />
            ))}
          </Section>
        ))
      )}
      {log.hasNextPage && (
        <Button
          variant="secondary"
          label={t('audit.loadMore')}
          onPress={() => void log.fetchNextPage()}
          loading={log.isFetchingNextPage}
          testID="audit-more"
        />
      )}
    </Screen>
  );
}

function AuditRow({ entry, names }: { entry: AuditEntry; names: Map<string, string> }) {
  const { t } = useTranslation();
  const what = t(`audit.entities.${entry.entityType}`, { defaultValue: entry.entityType });
  const action = t(`audit.actions.${entry.action}`, { defaultValue: entry.action });
  const who =
    entry.user?.name ??
    (entry.entityType === 'User' && entry.entityId ? names.get(entry.entityId) : undefined) ??
    t('audit.someone');
  const { fields, more } = changedFields(entry.changes);
  const fieldText = fields.length
    ? t('audit.fields', { fields: fields.join(', ') + (more ? ` +${more}` : '') })
    : undefined;
  return (
    <ListRow
      icon={auditIcon(entry.action)}
      title={t('audit.line', { action, what })}
      subtitle={[`${who} · ${formatTime(entry.createdAt)}`, fieldText].filter(Boolean).join('\n')}
      subtitleLines={3}
      badge={entry.action === 'DELETE' ? action : undefined}
      badgeTone={auditTone(entry.action) === 'danger' ? 'danger' : undefined}
      testID={`audit-${entry.id}`}
    />
  );
}
