// Creates the two plan demo accounts (Free and Pro) through the backend's own
// API, so the web repo needs no changes. Their passwords are random, generated
// once and kept in .demo-logins.txt (git-ignored) next to this file.
//
// Each signs up as its own farm business, and the seeded admin (a platform
// admin in this local database only) sets its plan on the server. The app reads
// the plan from /auth/me like any other account.

import { randomBytes } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';

export const DEMO_ACCOUNTS = [
  { email: 'free@demo.test', name: 'Free Plan Demo', plan: 'Free', planId: 'free', business: 'Free Demo Poultry' },
  { email: 'pro@demo.test', name: 'Pro Plan Demo', plan: 'Pro', planId: 'pro', business: 'Pro Demo Poultry' },
];

// The web repo's seed creates this admin in the local demo database only.
export const ADMIN_EMAIL = process.env.DEMO_ADMIN_EMAIL ?? 'admin@poultryfarm.com';
const ADMIN_PASSWORD = process.env.DEMO_ADMIN_PASSWORD ?? 'Admin@123';

function newPassword() {
  // Meets the backend rule: 8+ chars, an uppercase letter and a number.
  return `Demo-${randomBytes(6).toString('base64url')}A7`;
}

function readLogins(file) {
  if (!existsSync(file)) return {};
  const logins = {};
  for (const line of readFileSync(file, 'utf8').split('\n')) {
    const match = line.match(/^(\S+@\S+)\s+password:\s+(\S+)/);
    if (match) logins[match[1]] = match[2];
  }
  return logins;
}

function writeLogins(file, logins) {
  const lines = [
    '# Local demo logins (demo database only). Created by npm run backend:demo.',
    '# Each is its own farm business; its plan is set on the server.',
    '',
    ...DEMO_ACCOUNTS.filter((a) => logins[a.email]).map(
      (a) => `${a.email}  password: ${logins[a.email]}  plan: ${a.plan}`,
    ),
    '',
  ];
  writeFileSync(file, lines.join('\n'), { mode: 0o600 });
}

async function call(apiUrl, path, { method = 'GET', token, body } = {}) {
  const res = await fetch(`${apiUrl}${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const json = res.status === 204 ? null : await res.json().catch(() => null);
  return { status: res.status, json };
}

// Seeded by the web repo; same local-only accounts the web README lists.
const SEEDED = [
  { email: 'admin@poultryfarm.com', password: ADMIN_PASSWORD, label: 'Admin (Business)' },
  { email: 'worker@poultryfarm.com', password: process.env.DEMO_WORKER_PASSWORD ?? 'Worker@123', label: 'Worker (Simple mode)' },
];

/** Writes EXPO_PUBLIC_DEMO_LOGINS into .env.local, keeping any other lines. Dev builds only show it. */
function writeAppEnv(envFile, logins) {
  if (!envFile) return;
  const accounts = [
    ...DEMO_ACCOUNTS.filter((a) => logins[a.email]).map((a) => ({ email: a.email, password: logins[a.email], label: `${a.plan} plan` })),
    ...SEEDED,
  ];
  const line = `EXPO_PUBLIC_DEMO_LOGINS=${Buffer.from(JSON.stringify(accounts)).toString('base64')}`;
  const existing = existsSync(envFile) ? readFileSync(envFile, 'utf8').split('\n') : [];
  const kept = existing.filter((l) => l.trim() && !l.startsWith('EXPO_PUBLIC_DEMO_LOGINS='));
  writeFileSync(envFile, [...kept, '# Local demo logins for the dev-only quick sign-in (written by backend:demo)', line, ''].join('\n'), { mode: 0o600 });
}

export async function waitForBackend(baseUrl, timeoutMs = 90_000) {
  const until = Date.now() + timeoutMs;
  while (Date.now() < until) {
    try {
      const res = await fetch(`${baseUrl}/health`);
      if (res.ok) return true;
    } catch {
      // not up yet
    }
    await new Promise((r) => setTimeout(r, 1000));
  }
  return false;
}

/** Idempotent: creates missing accounts, keeps existing ones, and puts each on its plan. Returns lines to print. */
export async function ensureDemoUsers({ apiUrl, loginsFile, envFile }) {
  const logins = readLogins(loginsFile);
  const login = await call(apiUrl, '/auth/login', {
    method: 'POST',
    body: { email: ADMIN_EMAIL, password: ADMIN_PASSWORD },
  });
  const adminToken = login.json?.data?.accessToken;
  if (!adminToken) return [`Could not sign in as the demo admin (${login.status}); demo plan accounts skipped.`];

  const notes = [];
  for (const account of DEMO_ACCOUNTS) {
    let password = logins[account.email];
    let session;
    if (!password) {
      password = newPassword();
      const created = await call(apiUrl, '/auth/signup', {
        method: 'POST',
        body: {
          name: account.name,
          email: account.email,
          password,
          organizationName: account.business,
          farmName: 'Main farm',
          farmLocation: 'Pune',
        },
      });
      if (created.status === 409) {
        notes.push(`${account.email} exists but its password isn't in ${loginsFile}. Run backend:demo:reset to recreate it.`);
        continue;
      }
      if (created.status !== 201) {
        notes.push(`Could not create ${account.email} (${created.status}: ${created.json?.message ?? 'unknown error'}).`);
        continue;
      }
      logins[account.email] = password;
      session = created.json.data;
      notes.push(`Created ${account.plan} demo account ${account.email}.`);
    } else {
      const signedIn = await call(apiUrl, '/auth/login', { method: 'POST', body: { email: account.email, password } });
      session = signedIn.json?.data;
      if (!session) {
        notes.push(`Could not sign in as ${account.email} (${signedIn.status}). Run backend:demo:reset to recreate it.`);
        continue;
      }
    }

    const org = session.user?.organization;
    // Accounts made before plans lived on the server joined the admin's farm business.
    if (org?.name !== account.business) {
      notes.push(`${account.email} is in "${org?.name}", not its own farm business. Run backend:demo:reset to recreate it.`);
      continue;
    }
    if (session.user.plan === account.planId && org.planStatus === 'ACTIVE') continue;
    const set = await call(apiUrl, `/platform/orgs/${org.id}/plan`, {
      method: 'POST',
      token: adminToken,
      body: { plan: account.planId, planStatus: 'ACTIVE', reason: 'Local demo account' },
    });
    if (set.status !== 200) notes.push(`Could not put ${account.email} on ${account.plan} (${set.status}: ${set.json?.message ?? 'unknown error'}).`);
  }
  writeLogins(loginsFile, logins);
  writeAppEnv(envFile, logins);
  return notes;
}
