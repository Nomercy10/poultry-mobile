// The server's password rule (backend auth.schema.ts changePasswordSchema),
// checked on the phone first so the user sees which part is missing.

export type PasswordProblem = 'tooShort' | 'needsUppercase' | 'needsNumber';

export function passwordProblems(password: string): PasswordProblem[] {
  const problems: PasswordProblem[] = [];
  if (password.length < 8) problems.push('tooShort');
  if (!/[A-Z]/.test(password)) problems.push('needsUppercase');
  if (!/[0-9]/.test(password)) problems.push('needsNumber');
  return problems;
}

export type PasswordFormErrors = { current?: 'required'; next?: PasswordProblem | 'sameAsCurrent'; confirm?: 'mismatch' };

export function validatePasswordChange(current: string, next: string, confirm: string): PasswordFormErrors {
  const errors: PasswordFormErrors = {};
  if (!current) errors.current = 'required';
  const problem = passwordProblems(next)[0];
  if (problem) errors.next = problem;
  else if (current && next === current) errors.next = 'sameAsCurrent';
  if (confirm !== next) errors.confirm = 'mismatch';
  return errors;
}
