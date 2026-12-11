import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { api } from '@/lib/api/client';
import { useAuth } from '@/store/auth';

// Deleting your own account (web repo backend/src/modules/auth/account-deletion.service.ts).
// Both app stores require it inside the app.

export type DeletionPreview = {
  graceDays: number;
  deletionScheduledAt: string | null;
  /** willBeDeleted: this person is the only owner, so the farm business goes with them. */
  organizations: { id: string; name: string; willBeDeleted: boolean }[];
};

type DeletionResult = { deleted: true } | { deleted: false; deletionScheduledAt: string };

const PREVIEW_KEY = ['account-deletion'];
const PATH = '/auth/account/deletion';

export function useDeletionPreview() {
  return useQuery({ queryKey: PREVIEW_KEY, queryFn: () => api.get<DeletionPreview>(PATH), staleTime: 0 });
}

export function useDeleteAccount() {
  const queryClient = useQueryClient();
  return useMutation({
    // Erasing a large farm takes the server a while.
    mutationFn: (password: string) => api.post<DeletionResult>(PATH, { password }, { timeoutMs: 60_000 }),
    onSuccess: (result) => {
      if (result.deleted) return; // the screen says so, then signs out
      useAuth.getState().setDeletionDate(result.deletionScheduledAt);
      void queryClient.invalidateQueries({ queryKey: PREVIEW_KEY });
    },
  });
}

export function useCancelDeletion() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => api.delete(PATH),
    onSuccess: () => {
      useAuth.getState().setDeletionDate(null);
      void queryClient.invalidateQueries({ queryKey: PREVIEW_KEY });
      // The notice to staff is taken back too.
      void queryClient.invalidateQueries({ queryKey: ['notifications'] });
    },
  });
}

/** "A", "A, B": farm names in a sentence, without a word for "and" to translate. */
export function farmNames(preview: DeletionPreview, willBeDeleted: boolean): string {
  return preview.organizations
    .filter((o) => o.willBeDeleted === willBeDeleted)
    .map((o) => o.name)
    .join(', ');
}
