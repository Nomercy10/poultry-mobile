import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { Href } from 'expo-router';

import type { IconName } from '@/components/ui/icon';
import { apiRequest, api } from '@/lib/api/client';

export type NotificationType = 'LOW_FEED' | 'VACCINATION_DUE' | 'HIGH_MORTALITY' | 'OUTSTANDING_PAYMENT' | 'LOW_EGG_STOCK';

export type AppNotification = {
  id: string;
  type: string;
  title: string;
  message: string;
  isRead: boolean;
  relatedEntity: string | null;
  relatedEntityId: string | null;
  createdAt: string;
};

export const notificationKeys = {
  all: ['notifications'] as const,
  list: ['notifications', 'list'] as const,
};

/** How many alerts the screen loads; the server deletes nothing, so keep it to recent ones. */
const PAGE_SIZE = 50;

/** Newest first, with the unread count the server adds to the page block. */
export function useNotifications() {
  return useQuery({
    queryKey: notificationKeys.list,
    queryFn: async ({ signal }) => {
      const r = await apiRequest<AppNotification[]>('GET', '/notifications', { query: { page: 1, limit: PAGE_SIZE }, signal });
      const meta = r.meta as (typeof r.meta & { unreadCount?: number }) | undefined;
      const items = r.data ?? [];
      return { items, unread: meta?.unreadCount ?? items.filter((n) => !n.isRead).length };
    },
    // The More tab shows the unread count; check again when the user comes back.
    staleTime: 60_000,
  });
}

export function useMarkRead() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.put(`/notifications/${id}/read`),
    onSettled: () => qc.invalidateQueries({ queryKey: notificationKeys.all }),
  });
}

export function useMarkAllRead() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => api.put('/notifications/read-all'),
    onSettled: () => qc.invalidateQueries({ queryKey: notificationKeys.all }),
  });
}

/** Admins can ask the server to look for low feed, due vaccines and so on right now. */
export function useCheckAlerts() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => api.post<{ created: number } | string[]>('/notifications/generate'),
    onSettled: () => qc.invalidateQueries({ queryKey: notificationKeys.all }),
  });
}

// ── Presentation ─────────────────────────────────────────────────────────────

export function notificationIcon(type: string): IconName {
  switch (type) {
    case 'LOW_FEED':
      return 'grain';
    case 'VACCINATION_DUE':
      return 'needle';
    case 'HIGH_MORTALITY':
      return 'heart-broken-outline';
    case 'OUTSTANDING_PAYMENT':
      return 'cash-clock';
    case 'LOW_EGG_STOCK':
      return 'egg-outline';
    default:
      return 'bell-outline';
  }
}

export function notificationTone(type: string): 'danger' | 'warning' | 'primary' {
  if (type === 'HIGH_MORTALITY') return 'danger';
  if (type === 'LOW_FEED' || type === 'OUTSTANDING_PAYMENT' || type === 'LOW_EGG_STOCK') return 'warning';
  return 'primary';
}

/** Where tapping the alert goes, when the phone has a screen for it. */
export function notificationTarget(n: Pick<AppNotification, 'relatedEntity' | 'relatedEntityId'>): Href | null {
  if (!n.relatedEntityId) return null;
  switch (n.relatedEntity) {
    case 'FeedInventory':
      return { pathname: '/feed/[id]', params: { id: n.relatedEntityId } };
    case 'ChickenBatch':
      return { pathname: '/batches/[id]', params: { id: n.relatedEntityId } };
    case 'Revenue':
      return { pathname: '/money/sale', params: { id: n.relatedEntityId } };
    default:
      return null;
  }
}
