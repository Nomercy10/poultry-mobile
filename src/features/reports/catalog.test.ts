import {
  exportFileName,
  parseReportDate,
  presetAllowed,
  presetRange,
  RANGE_PRESETS,
  rangeDays,
  rangeQuery,
  REPORTS,
  reportSpec,
  sumColumn,
  toNumber,
} from './catalog';

// A Wednesday in November, local time.
const TODAY = new Date(2026, 10, 25, 15, 30);

describe('report catalog', () => {
  it('covers the seven server reports', () => {
    expect(REPORTS.map((r) => r.type).sort()).toEqual(
      ['egg-production', 'expenses', 'feed-consumption', 'inventory', 'mortality', 'profit', 'sales'].sort(),
    );
  });

  it('only shows and sums columns the server sends', () => {
    for (const r of REPORTS) {
      const used = [r.title, r.subtitle, r.value, ...r.details, ...r.totals].filter(Boolean) as string[];
      for (const key of used) expect([r.type, key, key in r.columns]).toEqual([r.type, key, true]);
    }
  });

  it('finds a spec by type', () => {
    expect(reportSpec('sales')?.value).toBe('Total');
    expect(reportSpec('nope')).toBeUndefined();
  });
});

describe('values', () => {
  it('reads string money and ignores junk', () => {
    expect(toNumber('1250.50')).toBe(1250.5);
    expect(toNumber(7)).toBe(7);
    expect(toNumber('')).toBe(0);
    expect(toNumber(null)).toBe(0);
    expect(toNumber('abc')).toBe(0);
  });

  it('sums a column', () => {
    expect(sumColumn([{ Total: '100.00' }, { Total: '50.5' }, { Total: null }], 'Total')).toBe(150.5);
  });

  it('reads a report date as the local calendar day', () => {
    const d = parseReportDate('2026-11-23');
    expect([d?.getFullYear(), d?.getMonth(), d?.getDate()]).toEqual([2026, 10, 23]);
    expect(parseReportDate(5)).toBeNull();
    expect(parseReportDate('23/11/2026')).toBeNull();
  });
});

describe('date ranges', () => {
  it('counts both ends', () => {
    expect(rangeDays(presetRange('last7', TODAY))).toBe(7);
    expect(rangeDays(presetRange('last30', TODAY))).toBe(30);
    expect(rangeDays(presetRange('last90', TODAY))).toBe(90);
    expect(rangeDays(presetRange('last365', TODAY))).toBe(365);
  });

  it('builds calendar months', () => {
    const last = presetRange('lastMonth', TODAY);
    expect([last.from.getMonth(), last.from.getDate(), last.to.getMonth(), last.to.getDate()]).toEqual([9, 1, 9, 31]);
    const now = presetRange('thisMonth', TODAY);
    expect([now.from.getDate(), now.to.getDate()]).toEqual([1, 25]);
  });

  it('handles January for last month', () => {
    const r = presetRange('lastMonth', new Date(2027, 0, 10));
    expect([r.from.getFullYear(), r.from.getMonth(), r.to.getDate()]).toEqual([2026, 11, 31]);
  });

  it('keeps the free plan to 90 days', () => {
    const allowed = RANGE_PRESETS.filter((p) => presetAllowed(p, 90, TODAY));
    expect(allowed).toEqual(['last7', 'last30', 'thisMonth', 'lastMonth', 'last90']);
    expect(RANGE_PRESETS.every((p) => presetAllowed(p, Infinity, TODAY))).toBe(true);
  });

  it('sends local midnight to the last moment of the last day', () => {
    const q = rangeQuery({ from: new Date(2026, 10, 1, 9), to: new Date(2026, 10, 30, 9) });
    expect(new Date(q.dateFrom).getTime()).toBe(new Date(2026, 10, 1).getTime());
    expect(new Date(q.dateTo).getTime()).toBe(new Date(2026, 11, 1).getTime() - 1);
  });

  it('names export files after the report and range', () => {
    expect(exportFileName('sales', { from: new Date(2026, 10, 1), to: new Date(2026, 10, 30) }, 'pdf')).toBe(
      'sales-2026-11-01-to-2026-11-30.pdf',
    );
    expect(exportFileName('inventory', null, 'csv')).toMatch(/^inventory-\d{4}-\d{2}-\d{2}\.csv$/);
  });
});
