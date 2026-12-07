// Sign-up and joining a farm by invite: the checks the screens run before
// calling the server (backend auth.schema.ts signupSchema, acceptInviteSchema).

import { passwordProblems, type PasswordProblem } from './password';
import { toE164India } from './phone';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export type SignupInput = {
  name: string;
  email: string;
  phone: string;
  password: string;
  organizationName: string;
  farmName: string;
  farmLocation: string;
};

export type SignupErrors = {
  name?: 'required';
  email?: 'invalid';
  phone?: 'invalid';
  password?: PasswordProblem;
  organizationName?: 'required';
  farmName?: 'required';
};

export function validateSignup(input: SignupInput): SignupErrors {
  const errors: SignupErrors = {};
  if (input.name.trim().length < 2) errors.name = 'required';
  if (!EMAIL.test(input.email.trim())) errors.email = 'invalid';
  if (input.phone.trim() && !toE164India(input.phone)) errors.phone = 'invalid';
  const problem = passwordProblems(input.password)[0];
  if (problem) errors.password = problem;
  if (input.organizationName.trim().length < 2) errors.organizationName = 'required';
  if (!input.farmName.trim()) errors.farmName = 'required';
  return errors;
}

/** What POST /auth/signup takes: trimmed, email in lower case (as login sends it), phone in E.164. */
export function signupBody(input: SignupInput) {
  const phone = input.phone.trim() ? toE164India(input.phone) : null;
  return {
    name: input.name.trim(),
    email: input.email.trim().toLowerCase(),
    password: input.password,
    ...(phone ? { phone } : {}),
    organizationName: input.organizationName.trim(),
    farmName: input.farmName.trim(),
    ...(input.farmLocation.trim() ? { farmLocation: input.farmLocation.trim() } : {}),
  };
}

const TOKEN = /^[A-Za-z0-9_-]{20,200}$/;

/**
 * The invite token from whatever the person pasted: the app link
 * (poultry://invite/<token>), the web link (https://…/invite/<token>) or the
 * token alone. Null when it isn't one.
 */
export function parseInviteToken(text: string): string | null {
  const trimmed = text.trim();
  const fromLink = /invite\/([A-Za-z0-9_-]+)/.exec(trimmed)?.[1];
  const token = fromLink ?? trimmed;
  return TOKEN.test(token) ? token : null;
}

/** GET /auth/invites/:token */
export type InvitePreview = {
  organization: { name: string };
  role: string;
  email: string | null;
  phone: string | null;
  expiresAt: string;
  /** The invited email already has a login: it accepts with its own password. */
  hasAccount: boolean;
};

export type AcceptInput = { name: string; email: string; password: string };
export type AcceptErrors = { name?: 'required'; email?: 'invalid'; password?: PasswordProblem | 'required' };

/** An existing login only needs its password; a new person needs a name, a strong password and (for a phone invite) an email. */
export function validateAccept(invite: InvitePreview, input: AcceptInput): AcceptErrors {
  const errors: AcceptErrors = {};
  if (invite.hasAccount) {
    if (!input.password) errors.password = 'required';
    return errors;
  }
  if (input.name.trim().length < 2) errors.name = 'required';
  if (!invite.email && !EMAIL.test(input.email.trim())) errors.email = 'invalid';
  const problem = passwordProblems(input.password)[0];
  if (problem) errors.password = problem;
  return errors;
}

export function acceptBody(token: string, invite: InvitePreview, input: AcceptInput) {
  if (invite.hasAccount) return { token, password: input.password };
  return {
    token,
    password: input.password,
    name: input.name.trim(),
    ...(invite.email ? {} : { email: input.email.trim().toLowerCase() }),
  };
}
