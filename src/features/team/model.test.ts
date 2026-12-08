import { PLANS } from '@/features/plans/catalog';

import {
  canAddPerson,
  canDeleteRole,
  permissionGrid,
  rolePermissionKeys,
  rolesFromTeam,
  togglePermission,
  validateMember,
  validateRoleName,
} from './model';

const active = { status: 'ACTIVE' as const };
const inactive = { status: 'INACTIVE' as const };

describe('people limit', () => {
  it('counts only people who can sign in', () => {
    // Free is owner only.
    expect(canAddPerson(PLANS.free, [])).toBe(true);
    expect(canAddPerson(PLANS.free, [active])).toBe(false);
    expect(canAddPerson(PLANS.free, [inactive, inactive])).toBe(true);
    expect(canAddPerson(PLANS.pro, [active, active, active])).toBe(true);
    expect(canAddPerson(PLANS.pro, [active, active, active, active])).toBe(false);
    expect(canAddPerson(PLANS.integrator, Array(50).fill(active))).toBe(true);
  });
});

describe('member form', () => {
  const good = { name: 'Ravi Patil', email: 'ravi@farm.in', phone: '', password: 'Farm2026', roleId: 'r1' };

  it('accepts a complete new member', () => {
    expect(validateMember(good, true)).toEqual({});
  });

  it('flags each missing piece on a new member', () => {
    expect(validateMember({ name: 'R', email: 'nope', phone: '123', password: 'short', roleId: null }, true)).toEqual({
      name: 'required',
      email: 'invalid',
      phone: 'invalid',
      password: 'tooShort',
      roleId: 'required',
    });
  });

  it('ignores email and password when editing', () => {
    expect(validateMember({ ...good, email: '', password: '' }, false)).toEqual({});
  });
});

describe('permissions', () => {
  const catalog = [
    { id: '1', module: 'USER', action: 'READ' },
    { id: '2', module: 'EGG', action: 'CREATE' },
    { id: '3', module: 'EGG', action: 'READ' },
    { id: '4', module: 'CHICKEN', action: 'DELETE' },
    { id: '5', module: 'CHICKEN', action: 'READ' },
  ];

  it('groups daily work first with READ leading', () => {
    expect(permissionGrid(catalog)).toEqual([
      { module: 'CHICKEN', actions: ['READ', 'DELETE'] },
      { module: 'EGG', actions: ['READ', 'CREATE'] },
      { module: 'USER', actions: ['READ'] },
    ]);
  });

  it('adds READ with any other action and clears the module without it', () => {
    const withCreate = togglePermission(new Set(), 'EGG', 'CREATE');
    expect([...withCreate].sort()).toEqual(['EGG:CREATE', 'EGG:READ']);
    const cleared = togglePermission(new Set([...withCreate, 'FEED:READ']), 'EGG', 'READ');
    expect([...cleared]).toEqual(['FEED:READ']);
    expect([...togglePermission(withCreate, 'EGG', 'CREATE')]).toEqual(['EGG:READ']);
  });

  it('reads a role into keys', () => {
    const role = { rolePermissions: [{ permission: catalog[1] }, { permission: catalog[2] }] };
    expect([...rolePermissionKeys(role)].sort()).toEqual(['EGG:CREATE', 'EGG:READ']);
  });
});

describe('roles', () => {
  it('only deletes custom roles nobody uses', () => {
    expect(canDeleteRole({ isSystem: true, _count: { users: 0 } })).toBe(false);
    expect(canDeleteRole({ isSystem: false, _count: { users: 2 } })).toBe(false);
    expect(canDeleteRole({ isSystem: false, _count: { users: 0 } })).toBe(true);
  });

  it('needs a new name', () => {
    expect(validateRoleName(' ', [])).toBe('required');
    expect(validateRoleName('worker', [{ name: 'WORKER' }])).toBe('taken');
    expect(validateRoleName('Egg collector', [{ name: 'WORKER' }])).toBeNull();
  });

  it('lists the roles in use once each', () => {
    const r = (id: string, name: string) => ({ role: { id, name, description: null, isSystem: false } });
    expect(rolesFromTeam([r('2', 'WORKER'), r('1', 'ADMIN'), r('2', 'WORKER')]).map((x) => x.name)).toEqual(['ADMIN', 'WORKER']);
  });
});
