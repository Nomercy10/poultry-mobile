import { useInfiniteQuery } from '@tanstack/react-query';

import { isAdmin } from '@/features/auth/permissions';
import { apiRequest } from '@/lib/api/client';
import { useAuth } from '@/store/auth';

import type { AuditEntry } from './model';

const PAGE_SIZE = 30;

/** GET /audit-logs is ADMIN-only. Newest first, a page at a time. */
export function useAuditLog(entityType: string | undefined) {
  const user = useAuth((s) => s.user);
  return useInfiniteQuery({
    queryKey: ['audit', entityType ?? 'all'],
    initialPageParam: 1,
    queryFn: ({ pageParam, signal }) =>
      apiRequest<AuditEntry[]>('GET', '/audit-logs', { query: { page: pageParam, limit: PAGE_SIZE, entityType }, signal }),
    getNextPageParam: (last) => (last.meta && last.meta.page < last.meta.totalPages ? last.meta.page + 1 : undefined),
    enabled: isAdmin(user),
  });
}
