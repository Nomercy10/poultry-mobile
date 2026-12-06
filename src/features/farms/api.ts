import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { can } from '@/features/auth/permissions';
import { api } from '@/lib/api/client';
import { useAuth } from '@/store/auth';

export type Farm = {
  id: string;
  name: string;
  location: string | null;
  isActive: boolean;
};

export const farmKeys = {
  all: ['farms'] as const,
};

/** GET /farms needs DASHBOARD:READ on the server. */
export function useFarms() {
  const user = useAuth((s) => s.user);
  return useQuery({
    queryKey: farmKeys.all,
    queryFn: ({ signal }) => api.page<Farm>('/farms', { query: { limit: 100 }, signal }).then((r) => r.items),
    enabled: can(user, 'DASHBOARD'),
    staleTime: 5 * 60_000,
  });
}

export type FarmInput = { name: string; location?: string; isActive?: boolean };

/** POST needs SETTINGS:CREATE, PUT SETTINGS:UPDATE. */
export function useSaveFarm(id?: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: FarmInput) => (id ? api.put<Farm>(`/farms/${id}`, input) : api.post<Farm>('/farms', input)),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: farmKeys.all }),
  });
}

/** Fails on the server when the farm still has records; closing it is the usual way. */
export function useDeleteFarm(id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => api.delete(`/farms/${id}`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: farmKeys.all }),
  });
}
