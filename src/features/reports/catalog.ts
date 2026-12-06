// The seven server reports (GET /reports/:type), how the phone shows them, and
// which date ranges a plan may pick. Pure so it can be unit-tested.

import type { IconName } from '@/components/ui/icon';
import { addDays, startOfLocalDay } from '@/lib/dates';

export type ReportType = 'egg-production' | 'sales' | 'expenses' | 'profit' | 'mortality' | 'feed-consumption' | 'inventory';

export type ExportFormat = 'pdf' | 'xlsx' | 'csv';

/** One row as the server sends it: English column names, string or number values. */
export type ReportRow = Record<string, string | number | null>;

/** How a value is shown. `enum:<group>` uses the existing money labels (money.<group>.<VALUE>). */
export type ColumnFormat = 'text' | 'date' | 'number' | 'money' | 'percent' | `enum:${string}`;

export type ReportSpec = {
  type: ReportType;
  icon: IconName;
  /** False for inventory: it is a snapshot of today, not a date range. */
  usesDates: boolean;
  /** Profit is one line of totals, shown as figures instead of a list. */
  summaryOnly?: boolean;
  /** Bold line of each row card. */
  title: string;
  subtitle?: string;
  /** Right-hand figure of each row card. */
  value?: string;
  /** Small label–value pairs under the title. */
  details: string[];
  /** Columns summed for the totals at the top. */
  totals: string[];
  columns: Record<string, ColumnFormat>;
};

export const REPORTS: ReportSpec[] = [
  {
    type: 'egg-production',
    icon: 'egg-outline',
    usesDates: true,
    title: 'Date',
    subtitle: 'Farm',
    value: 'TotalProduced',
    details: ['Morning', 'Evening', 'Broken', 'Damaged', 'Sold', 'Remaining'],
    totals: ['TotalProduced', 'Sold', 'Broken'],
    columns: {
      Date: 'date',
      Farm: 'text',
      Morning: 'number',
      Evening: 'number',
      TotalProduced: 'number',
      Broken: 'number',
      Damaged: 'number',
      Sold: 'number',
      Remaining: 'number',
    },
  },
  {
    type: 'sales',
    icon: 'trending-up',
    usesDates: true,
    title: 'Customer',
    subtitle: 'Date',
    value: 'Total',
    details: ['Type', 'Quantity', 'Rate', 'PaymentStatus', 'Farm'],
    totals: ['Total'],
    columns: {
      Date: 'date',
      Farm: 'text',
      Type: 'enum:saleTypes',
      Customer: 'text',
      Quantity: 'number',
      Rate: 'money',
      Total: 'money',
      PaymentStatus: 'enum:status',
    },
  },
  {
    type: 'expenses',
    icon: 'receipt',
    usesDates: true,
    title: 'Category',
    subtitle: 'Date',
    value: 'Amount',
    details: ['Vendor', 'PaymentMode', 'Farm'],
    totals: ['Amount'],
    columns: {
      Date: 'date',
      Farm: 'text',
      Category: 'enum:categories',
      Amount: 'money',
      Vendor: 'text',
      PaymentMode: 'enum:modes',
    },
  },
  {
    type: 'profit',
    icon: 'scale-balance',
    usesDates: true,
    summaryOnly: true,
    title: 'NetProfit',
    details: ['TotalRevenue', 'TotalExpenses', 'NetProfit', 'ProfitMarginPercent'],
    totals: [],
    columns: {
      TotalRevenue: 'money',
      TotalExpenses: 'money',
      // The server repeats revenue as "gross profit"; the phone leaves it out.
      GrossProfit: 'money',
      NetProfit: 'money',
      ProfitMarginPercent: 'percent',
    },
  },
  {
    type: 'mortality',
    icon: 'heart-broken-outline',
    usesDates: true,
    title: 'Batch',
    subtitle: 'Date',
    value: 'Deaths',
    details: ['Breed', 'Description'],
    totals: ['Deaths'],
    columns: { Date: 'date', Batch: 'text', Breed: 'text', Deaths: 'number', Description: 'text' },
  },
  {
    type: 'feed-consumption',
    icon: 'grain',
    usesDates: true,
    title: 'FeedType',
    subtitle: 'Date',
    value: 'QuantityUsed',
    details: ['Farm'],
    // Units differ (kg, bags), so there is no single total.
    totals: [],
    columns: { Date: 'date', Farm: 'text', FeedType: 'text', QuantityUsed: 'number', Unit: 'text' },
  },
  {
    type: 'inventory',
    icon: 'warehouse',
    usesDates: false,
    title: 'Item',
    subtitle: 'Farm',
    value: 'Quantity',
    details: [],
    totals: [],
    columns: { Farm: 'text', Item: 'text', Quantity: 'number', Unit: 'text' },
  },
];

export function reportSpec(type: string): ReportSpec | undefined {
  return REPORTS.find((r) => r.type === type);
}

export const EXPORT_FORMATS: { format: ExportFormat; mimeType: string; extension: string; icon: IconName }[] = [
  { format: 'pdf', mimeType: 'application/pdf', extension: 'pdf', icon: 'file-pdf-box' },
  { format: 'xlsx', mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', extension: 'xlsx', icon: 'file-excel-outline' },
  { format: 'csv', mimeType: 'text/csv', extension: 'csv', icon: 'file-delimited-outline' },
];

// ── Values ───────────────────────────────────────────────────────────────────

/** The server sends money and quantities as strings ("1250.00"). */
export function toNumber(value: ReportRow[string] | undefined): number {
  if (value === null || value === undefined || value === '') return 0;
  const n = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(n) ? n : 0;
}

export function sumColumn(rows: ReportRow[], key: string): number {
  return rows.reduce((sum, row) => sum + toNumber(row[key]), 0);
}

/** "2026-11-23" as that local calendar day (not UTC midnight, which is the evening before in India). */
export function parseReportDate(value: ReportRow[string] | undefined): Date | null {
  if (typeof value !== 'string') return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
  return m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : null;
}

/** Feed rows carry their own unit; the value column shows it ("12 kg"). */
export function unitOf(row: ReportRow): string | null {
  return typeof row.Unit === 'string' && row.Unit ? row.Unit : null;
}

// ── Date ranges ──────────────────────────────────────────────────────────────

export type RangePreset = 'last7' | 'last30' | 'thisMonth' | 'lastMonth' | 'last90' | 'last365';

export const RANGE_PRESETS: RangePreset[] = ['last7', 'last30', 'thisMonth', 'lastMonth', 'last90', 'last365'];

export type DateRange = { from: Date; to: Date };

export function presetRange(preset: RangePreset, today: Date = new Date()): DateRange {
  const day = startOfLocalDay(today);
  switch (preset) {
    case 'last7':
      return { from: addDays(day, -6), to: day };
    case 'last30':
      return { from: addDays(day, -29), to: day };
    case 'thisMonth':
      return { from: new Date(day.getFullYear(), day.getMonth(), 1), to: day };
    case 'lastMonth':
      return { from: new Date(day.getFullYear(), day.getMonth() - 1, 1), to: new Date(day.getFullYear(), day.getMonth(), 0) };
    case 'last90':
      return { from: addDays(day, -89), to: day };
    case 'last365':
      return { from: addDays(day, -364), to: day };
  }
}

/** Calendar days the range covers, both ends included. */
export function rangeDays({ from, to }: DateRange): number {
  return Math.round((startOfLocalDay(to).getTime() - startOfLocalDay(from).getTime()) / 86_400_000) + 1;
}

/** Whether a plan that shows `reportDays` of history may open this preset. */
export function presetAllowed(preset: RangePreset, reportDays: number, today: Date = new Date()): boolean {
  if (!Number.isFinite(reportDays)) return true;
  const { from } = presetRange(preset, today);
  return rangeDays({ from, to: startOfLocalDay(today) }) <= reportDays;
}

/** dateFrom / dateTo for the API: local midnight of the first day to the last moment of the last day. */
export function rangeQuery({ from, to }: DateRange): { dateFrom: string; dateTo: string } {
  const start = startOfLocalDay(from);
  const end = new Date(addDays(startOfLocalDay(to), 1).getTime() - 1);
  return { dateFrom: start.toISOString(), dateTo: end.toISOString() };
}

/** "egg-production-2026-11-01-to-2026-11-30.pdf" */
export function exportFileName(type: ReportType, range: DateRange | null, extension: string): string {
  const iso = (d: Date) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const span = range ? `-${iso(range.from)}-to-${iso(range.to)}` : `-${iso(new Date())}`;
  return `${type}${span}.${extension}`;
}
