import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { TFunction } from 'i18next';

import { can } from '@/features/auth/permissions';
import { api } from '@/lib/api/client';
import { useAuth } from '@/store/auth';

import { teamKeys } from './api';

// Invites to join this farm business (backend /invites). The server returns the
// link once; the owner shares it (WhatsApp, SMS). It doesn't send messages itself yet.

/** GET /invites rows: invites nobody has used or cancelled, not yet expired. */
export type PendingInvite = {
  id: string;
  email: string | null;
  phone: string | null;
  roleId: string;
  role: { id: string; name: string };
  expiresAt: string;
  createdAt: string;
};

/** POST /invites adds the token and links, shown only this once. */
export type CreatedInvite = PendingInvite & { token: string; link: string; webLink: string };

export type NewInvite = { email?: string; phone?: string; roleId: string };

export const inviteKeys = { all: [...teamKeys.all, 'invites'] as const };

export function useInvites() {
  const user = useAuth((s) => s.user);
  return useQuery({
    queryKey: inviteKeys.all,
    queryFn: ({ signal }) => api.get<PendingInvite[]>('/invites', { signal }),
    enabled: can(user, 'USER', 'READ'),
  });
}

export function useCreateInvite() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: NewInvite) => api.post<CreatedInvite>('/invites', input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: inviteKeys.all }),
  });
}

export function useRevokeInvite() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.delete(`/invites/${id}`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: inviteKeys.all }),
  });
}

/** Who the invite is for, as the list shows it. */
export function inviteContact(invite: Pick<PendingInvite, 'email' | 'phone'>): string {
  return invite.email ?? invite.phone ?? '';
}

/**
 * The message the owner shares. WhatsApp and SMS don't make app links tappable,
 * so it also says how to paste the link into the app.
 */
export function inviteMessage(t: TFunction, farm: string, invite: Pick<CreatedInvite, 'link'>): string {
  return t('invite.shareMessage', { farm, link: invite.link });
}
