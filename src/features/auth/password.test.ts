import { passwordProblems, validatePasswordChange } from './password';

describe('password rule', () => {
  it('matches the server: 8+ characters, an uppercase letter and a number', () => {
    expect(passwordProblems('Farm2026')).toEqual([]);
    expect(passwordProblems('farm')).toEqual(['tooShort', 'needsUppercase', 'needsNumber']);
    expect(passwordProblems('farmfarm1')).toEqual(['needsUppercase']);
    expect(passwordProblems('Farmfarm')).toEqual(['needsNumber']);
  });
});

describe('change password form', () => {
  it('passes a good change', () => {
    expect(validatePasswordChange('Old-Pass1', 'NewPass22', 'NewPass22')).toEqual({});
  });

  it('flags each field', () => {
    expect(validatePasswordChange('', 'short', 'other')).toEqual({ current: 'required', next: 'tooShort', confirm: 'mismatch' });
  });

  it('refuses the same password again', () => {
    expect(validatePasswordChange('SamePass1', 'SamePass1', 'SamePass1')).toEqual({ next: 'sameAsCurrent' });
  });
});
