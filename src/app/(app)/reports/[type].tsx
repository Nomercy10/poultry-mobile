import { useLocalSearchParams } from 'expo-router';
import type { TFunction } from 'i18next';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Platform, StyleSheet, View } from 'react-native';

import { Banner } from '@/components/ui/banner';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ChoiceChips } from '@/components/ui/choice-chips';
import { EmptyState } from '@/components/ui/empty-state';
import { FormHeader } from '@/components/ui/form-header';
import { KpiCard } from '@/components/ui/kpi-card';
import { Screen } from '@/components/ui/screen';
import { Section } from '@/components/ui/section';
import { Text } from '@/components/ui/text';
import { FarmSwitcher } from '@/features/farms/farm-switcher';
import { useWorkingFarm } from '@/features/farms/use-working-farm';
import { hasFeature } from '@/features/plans/catalog';
import { LockedFeature } from '@/features/plans/locked-feature';
import { usePlan } from '@/features/plans/use-plan';
import { shareReport, useReport } from '@/features/reports/api';
import {
  type ColumnFormat,
  EXPORT_FORMATS,
  type ExportFormat,
  parseReportDate,
  presetAllowed,
  presetRange,
  RANGE_PRESETS,
  type RangePreset,
  type ReportRow,
  type ReportSpec,
  reportSpec,
  sumColumn,
  toNumber,
  unitOf,
} from '@/features/reports/catalog';
import { errorMessage } from '@/lib/api/messages';
import { formatDay } from '@/lib/dates';
import { formatCurrency, formatNumber } from '@/lib/format';
import { space } from '@/theme/tokens';
import { useTheme } from '@/theme/use-theme';

/** Rows drawn on screen; the export always has all of them. */
const MAX_ROWS = 100;

export default function ReportScreen() {
  const { t } = useTranslation();
  const { type } = useLocalSearchParams<{ type: string }>();
  const spec = reportSpec(type);
  const plan = usePlan();
  // Reports are on Pro; Free sees the upgrade prompt (the server refuses them too).
  if (!hasFeature(plan, 'reports')) {
    return (
      <Screen edges={['top', 'bottom']}>
        <FormHeader title={t('reports.title')} />
        <LockedFeature feature="reports" />
      </Screen>
    );
  }
  if (!spec) {
    return (
      <Screen edges={['top', 'bottom']}>
        <FormHeader title={t('reports.title')} />
        <EmptyState icon="file-question-outline" title={t('reports.unknown')} />
      </Screen>
    );
  }
  return <ReportBody spec={spec} />;
}

function ReportBody({ spec }: { spec: ReportSpec }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const plan = usePlan();
  const { filterFarmId } = useWorkingFarm();
  // Free covers only the last few days: open on the widest range the plan allows.
  const [preset, setPreset] = useState<RangePreset>(() => (presetAllowed('last30', plan.limits.reportDays) ? 'last30' : 'last7'));
  const [sharing, setSharing] = useState<ExportFormat | null>(null);
  const [shareError, setShareError] = useState(false);

  const range = spec.usesDates ? presetRange(preset) : null;
  const filters = { farmId: filterFarmId, range };
  const report = useReport(spec.type, filters);
  const rows = report.data ?? [];
  const allowedPresets = RANGE_PRESETS.filter((p) => presetAllowed(p, plan.limits.reportDays));
  const someLocked = allowedPresets.length < RANGE_PRESETS.length;
  const canExport = hasFeature(plan, 'exports');
  const title = t(`reports.types.${spec.type}.title`);

  async function share(format: ExportFormat) {
    setSharing(format);
    setShareError(false);
    try {
      await shareReport(spec.type, format, filters, title);
    } catch {
      setShareError(true);
    } finally {
      setSharing(null);
    }
  }

  return (
    <Screen edges={['top', 'bottom']} refreshing={report.isRefetching} onRefresh={() => void report.refetch()}>
      <FormHeader title={title} />
      <Text tone="muted">{t(`reports.types.${spec.type}.hint`)}</Text>
      <View style={styles.farm}>
        <FarmSwitcher />
      </View>

      {range ? (
        <>
          <ChoiceChips
            label={t('reports.period')}
            value={preset}
            onChange={setPreset}
            options={allowedPresets.map((p) => ({ value: p, label: t(`reports.presets.${p}`) }))}
            testID="report-period"
          />
          <Text variant="caption" tone="muted">
            {t('reports.rangeLabel', { from: formatDay(range.from), to: formatDay(range.to) })}
          </Text>
          {someLocked && (
            <>
              <Text variant="caption" tone="muted">
                {t('reports.freeDays', { count: plan.limits.reportDays })}
              </Text>
              <LockedFeature feature="fullHistory" />
            </>
          )}
        </>
      ) : (
        <Text variant="caption" tone="muted">
          {t('reports.snapshot')}
        </Text>
      )}

      {report.isError && (
        <Banner message={errorMessage(report.error, t)} actionLabel={t('common.retry')} onAction={() => void report.refetch()} />
      )}

      {report.isPending ? (
        <ActivityIndicator color={colors.primary} />
      ) : rows.length === 0 && !report.isError ? (
        <EmptyState icon={spec.icon} title={t('reports.empty')} message={t('reports.emptyHint')} />
      ) : spec.summaryOnly ? (
        <Summary spec={spec} row={rows[0]} />
      ) : (
        <>
          <Totals spec={spec} rows={rows} />
          <Section title={t('reports.entries', { count: rows.length })}>
            {[...rows]
              .reverse()
              .slice(0, MAX_ROWS)
              .map((row, i) => (
                <RowCard key={i} spec={spec} row={row} />
              ))}
          </Section>
          {rows.length > MAX_ROWS && (
            <Text variant="caption" tone="muted" style={styles.center}>
              {t('reports.showingLatest', { shown: MAX_ROWS, total: rows.length })}
            </Text>
          )}
        </>
      )}

      {!report.isPending && rows.length > 0 && (
        <Section title={t('reports.exportTitle')}>
          {canExport ? (
            <View style={styles.exports}>
              <Text variant="caption" tone="muted">
                {Platform.OS === 'web' ? t('reports.exportHintWeb') : t('reports.exportHint')}
              </Text>
              {EXPORT_FORMATS.map((f) => (
                <Button
                  key={f.format}
                  variant="secondary"
                  icon={f.icon}
                  label={t(`reports.formats.${f.format}`)}
                  loading={sharing === f.format}
                  disabled={sharing !== null && sharing !== f.format}
                  onPress={() => void share(f.format)}
                  testID={`export-${f.format}`}
                />
              ))}
              {shareError && <Banner message={t('reports.exportFailed')} />}
            </View>
          ) : (
            <LockedFeature feature="exports" />
          )}
        </Section>
      )}
    </Screen>
  );
}

// ── Pieces ───────────────────────────────────────────────────────────────────

function formatCell(format: ColumnFormat | undefined, value: ReportRow[string] | undefined, t: TFunction): string {
  if (value === null || value === undefined || value === '') return '—';
  if (!format || format === 'text') return String(value);
  if (format === 'date') {
    const d = parseReportDate(value);
    return d ? formatDay(d) : String(value);
  }
  if (format === 'number') return formatNumber(toNumber(value));
  if (format === 'money') return formatCurrency(toNumber(value));
  if (format === 'percent') return `${formatNumber(Math.round(toNumber(value) * 10) / 10)}%`;
  const group = format.slice('enum:'.length);
  return t(`money.${group}.${String(value)}`, { defaultValue: String(value) });
}

function columnLabel(key: string, t: TFunction) {
  return t(`reports.columns.${key}`, { defaultValue: key });
}

function Totals({ spec, rows }: { spec: ReportSpec; rows: ReportRow[] }) {
  const { t } = useTranslation();
  if (spec.totals.length === 0) return null;
  return (
    <View style={styles.kpis}>
      {spec.totals.map((key) => (
        <KpiCard
          key={key}
          icon={spec.icon}
          label={columnLabel(key, t)}
          value={formatCell(spec.columns[key], sumColumn(rows, key), t)}
          tone={key === 'Deaths' || key === 'Broken' ? 'danger' : 'default'}
        />
      ))}
    </View>
  );
}

function RowCard({ spec, row }: { spec: ReportSpec; row: ReportRow }) {
  const { t } = useTranslation();
  const unit = unitOf(row);
  const value = spec.value ? formatCell(spec.columns[spec.value], row[spec.value], t) : null;
  const details = spec.details.filter((key) => row[key] !== '' && row[key] !== null && row[key] !== undefined);
  return (
    <View style={styles.row}>
      <View style={styles.rowHead}>
        <View style={styles.flex}>
          <Text variant="label" numberOfLines={1}>
            {formatCell(spec.columns[spec.title], row[spec.title], t)}
          </Text>
          {spec.subtitle && (
            <Text variant="caption" tone="muted" numberOfLines={1}>
              {formatCell(spec.columns[spec.subtitle], row[spec.subtitle], t)}
            </Text>
          )}
        </View>
        {value && (
          <Text variant="label" numeric>
            {unit && spec.columns[spec.value!] === 'number' ? `${value} ${unit}` : value}
          </Text>
        )}
      </View>
      {details.length > 0 && (
        <View style={styles.details}>
          {details.map((key) => (
            <Text key={key} variant="caption" tone="muted">
              {columnLabel(key, t)}: <Text variant="caption">{formatCell(spec.columns[key], row[key], t)}</Text>
            </Text>
          ))}
        </View>
      )}
    </View>
  );
}

function Summary({ spec, row }: { spec: ReportSpec; row: ReportRow | undefined }) {
  const { t } = useTranslation();
  if (!row) return null;
  const net = toNumber(row.NetProfit);
  return (
    <>
      <KpiCard
        icon={net >= 0 ? 'trending-up' : 'trending-down'}
        label={net >= 0 ? t('money.profit') : t('money.loss')}
        value={formatCurrency(Math.abs(net))}
        tone={net >= 0 ? 'success' : 'danger'}
      />
      <Card style={styles.summary}>
        {spec.details
          .filter((key) => key !== 'NetProfit')
          .map((key) => (
            <View key={key} style={styles.line}>
              <Text style={styles.flex}>{columnLabel(key, t)}</Text>
              <Text variant="label" numeric>
                {formatCell(spec.columns[key], row[key], t)}
              </Text>
            </View>
          ))}
      </Card>
    </>
  );
}

const styles = StyleSheet.create({
  farm: { alignItems: 'flex-start' },
  kpis: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  row: { paddingHorizontal: space.md, paddingVertical: space.sm, gap: space.xs },
  rowHead: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  details: { flexDirection: 'row', flexWrap: 'wrap', columnGap: space.md, rowGap: 2 },
  flex: { flex: 1 },
  center: { textAlign: 'center' },
  exports: { gap: space.sm, padding: space.md },
  summary: { gap: space.sm },
  line: { flexDirection: 'row', alignItems: 'center', gap: space.md },
});
