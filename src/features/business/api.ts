import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { isAdmin } from '@/features/auth/permissions';
import { api } from '@/lib/api/client';
import { useAuth } from '@/store/auth';

import { BUSINESS_KEY, type BusinessDetails, parseBusiness } from './model';

const key = ['settings', BUSINESS_KEY] as const;

export function useBusiness() {
  const user = useAuth((s) => s.user);
  return useQuery({
    queryKey: key,
    // null until the owner saves it the first time.
    queryFn: ({ signal }) =>
      api.get<{ value: string } | null>(`/settings/${BUSINESS_KEY}`, { signal }).then((s) => parseBusiness(s?.value)),
    enabled: isAdmin(user),
  });
}

export function useSaveBusiness() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (value: BusinessDetails) => api.put(`/settings/${BUSINESS_KEY}`, { value }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: key }),
  });
}
