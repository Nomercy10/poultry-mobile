import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { can, isAdmin } from '@/features/auth/permissions';
import { api } from '@/lib/api/client';
import { useAuth } from '@/store/auth';

import type { Permission, Role, TeamUser, TeamUserDetail, UserStatus } from './model';

export const teamKeys = {
  all: ['team'] as const,
  users: ['team', 'users'] as const,
  user: (id: string) => ['team', 'users', id] as const,
  roles: ['team', 'roles'] as const,
  permissions: ['team', 'permissions'] as const,
};

/** GET /users needs USER:READ. */
export function useTeam() {
  const user = useAuth((s) => s.user);
  return useQuery({
    queryKey: teamKeys.users,
    queryFn: ({ signal }) =>
      api.page<TeamUser>('/users', { query: { limit: 100, sortBy: 'name', sortOrder: 'asc' }, signal }).then((r) => r.items),
    enabled: can(user, 'USER'),
  });
}

export function useTeamMember(id: string | undefined) {
  const user = useAuth((s) => s.user);
  return useQuery({
    queryKey: teamKeys.user(id ?? ''),
    queryFn: ({ signal }) => api.get<TeamUserDetail>(`/users/${id}`, { signal }),
    enabled: !!id && can(user, 'USER'),
  });
}

/** Roles are ADMIN-only on the server. Others pick from the roles shown on the team list. */
export function useRoles() {
  const user = useAuth((s) => s.user);
  return useQuery({
    queryKey: teamKeys.roles,
    queryFn: ({ signal }) => api.get<Role[]>('/roles', { signal }),
    enabled: isAdmin(user),
  });
}

export function usePermissionCatalog() {
  const user = useAuth((s) => s.user);
  return useQuery({
    queryKey: teamKeys.permissions,
    queryFn: ({ signal }) => api.get<Permission[]>('/roles/permissions', { signal }),
    enabled: isAdmin(user),
    staleTime: Infinity,
  });
}

function useInvalidateTeam() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: teamKeys.all });
}

export type NewMember = {
  name: string;
  email: string;
  phone?: string;
  password: string;
  roleId: string;
  address?: string;
  joinDate?: string;
};

/**
 * The owner adds people as employees (so address and join date have a home);
 * a manager with USER:CREATE goes through /users, which has no employee record.
 */
export function useAddMember() {
  const user = useAuth((s) => s.user);
  const invalidate = useInvalidateTeam();
  return useMutation({
    mutationFn: (input: NewMember) => {
      if (isAdmin(user)) return api.post('/employees', { ...input, assignedModules: [] });
      const { address: _address, joinDate: _joinDate, ...rest } = input;
      return api.post('/users', rest);
    },
    onSuccess: invalidate,
  });
}

export type MemberChanges = { name?: string; phone?: string; roleId?: string; status?: UserStatus; address?: string };

/** Account fields go to /users; the address lives on the employee record (owner only). */
export function useUpdateMember(member: TeamUserDetail) {
  const user = useAuth((s) => s.user);
  const invalidate = useInvalidateTeam();
  return useMutation({
    mutationFn: async ({ address, ...account }: MemberChanges) => {
      await api.put(`/users/${member.id}`, account);
      if (member.employee && isAdmin(user) && address !== undefined && address !== (member.employee.address ?? '')) {
        await api.put(`/employees/${member.employee.id}`, { address });
      }
    },
    onSuccess: invalidate,
  });
}

export function useRemoveMember(id: string) {
  const invalidate = useInvalidateTeam();
  return useMutation({ mutationFn: () => api.delete(`/users/${id}`), onSuccess: invalidate });
}

export type RoleInput = { name: string; description?: string; permissions: { module: string; action: string }[] };

export function useSaveRole(id?: string) {
  const invalidate = useInvalidateTeam();
  return useMutation({
    mutationFn: (input: RoleInput) =>
      id ? api.put<Role>(`/roles/${id}/permissions`, { permissions: input.permissions }) : api.post<Role>('/roles', input),
    onSuccess: invalidate,
  });
}

export function useDeleteRole(id: string) {
  const invalidate = useInvalidateTeam();
  return useMutation({ mutationFn: () => api.delete(`/roles/${id}`), onSuccess: invalidate });
}
