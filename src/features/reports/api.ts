import { useQuery } from '@tanstack/react-query';

import { api, refreshAccessTokenOnce } from '@/lib/api/client';
import { API_URL } from '@/lib/config';
import { shareDownload } from '@/lib/share-file';
import { useAuth } from '@/store/auth';

import { type DateRange, EXPORT_FORMATS, type ExportFormat, exportFileName, rangeQuery, type ReportRow, type ReportType } from './catalog';

export type ReportFilters = { farmId: string | null; range: DateRange | null };

function query({ farmId, range }: ReportFilters) {
  return { farmId: farmId ?? undefined, ...(range ? rangeQuery(range) : {}) };
}

export const reportKeys = {
  all: ['reports'] as const,
  one: (type: ReportType, filters: ReportFilters) => {
    const q = query(filters);
    return ['reports', type, q.farmId ?? 'all', q.dateFrom ?? '', q.dateTo ?? ''] as const;
  },
};

/** The report's rows, as the server builds them for the screen (JSON). */
export function useReport(type: ReportType, filters: ReportFilters) {
  return useQuery({
    queryKey: reportKeys.one(type, filters),
    queryFn: ({ signal }) => api.get<ReportRow[]>(`/reports/${type}`, { query: query(filters), signal }),
  });
}

/**
 * Downloads the server's PDF, Excel or CSV version and opens the share sheet.
 * The server writes these files with English headings.
 */
export async function shareReport(type: ReportType, format: ExportFormat, filters: ReportFilters, title: string) {
  const spec = EXPORT_FORMATS.find((f) => f.format === format)!;
  const params = new URLSearchParams({ format });
  for (const [k, v] of Object.entries(query(filters))) if (v) params.set(k, v);
  const url = `${API_URL}/reports/${type}?${params.toString()}`;
  const name = exportFileName(type, filters.range, spec.extension);

  const download = (token: string | null) =>
    shareDownload(url, name, spec.mimeType, title, token ? { Authorization: `Bearer ${token}` } : {});

  try {
    await download(useAuth.getState().accessToken);
  } catch (first) {
    // The access token may have expired since the screen loaded: refresh once and retry.
    const token = await refreshAccessTokenOnce();
    if (!token) throw first;
    await download(token);
  }
}
