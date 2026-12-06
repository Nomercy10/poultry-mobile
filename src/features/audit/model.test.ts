import { auditIcon, auditTone, changedFields } from './model';

describe('audit rows', () => {
  it('lists changed fields but never passwords', () => {
    expect(changedFields('{"name":"A","password":"x","newPassword":"y","phone":"1"}')).toEqual({ fields: ['name', 'phone'], more: 0 });
  });

  it('caps the list and counts the rest', () => {
    expect(changedFields('{"a":1,"b":2,"c":3,"d":4,"e":5,"f":6}')).toEqual({ fields: ['a', 'b', 'c', 'd'], more: 2 });
  });

  it('survives missing or odd change data', () => {
    expect(changedFields(null)).toEqual({ fields: [], more: 0 });
    expect(changedFields('not json')).toEqual({ fields: [], more: 0 });
    expect(changedFields('[1,2]')).toEqual({ fields: [], more: 0 });
  });

  it('marks deletes and creations', () => {
    expect(auditTone('DELETE')).toBe('danger');
    expect(auditTone('CREATE')).toBe('success');
    expect(auditIcon('SOMETHING_NEW')).toBe('history');
  });
});
