// Starts the web repo's backend (poultry-farm-management/backend) against a
// local, throwaway Postgres with seeded demo data, so the mobile app can be
// tested without touching the real (Neon) database.
//
//   npm run backend:demo           start (creates + seeds the demo DB on first run)
//   npm run backend:demo -- --reset   wipe the demo DB and re-seed
//
// The web repo is expected at ../claude (next to this repo). Override with
// WEB_REPO=/path/to/poultry-farm-management.
//
// Safety: the web repo's own backend/.env points at the production database.
// This script never edits that file. It overrides DATABASE_URL through the
// environment, and refuses to migrate or seed unless Prisma itself reports
// that it is connected to the local demo database.

import { spawn, spawnSync } from 'node:child_process';
import { existsSync, rmSync, writeFileSync } from 'node:fs';
import { networkInterfaces } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import EmbeddedPostgres from 'embedded-postgres';

import { ADMIN_EMAIL, DEMO_ACCOUNTS, ensureDemoUsers, waitForBackend } from './demo-users.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const mobileRepo = path.resolve(here, '../..');
const webRepo = path.resolve(process.env.WEB_REPO ?? path.join(mobileRepo, '../claude'));
const backendDir = path.join(webRepo, 'backend');

const PG_PORT = 5433;
const DB_NAME = 'poultry_demo';
const DB_USER = 'poultry';
const DB_PASSWORD = 'poultry-demo-only';
const DATABASE_URL = `postgresql://${DB_USER}:${DB_PASSWORD}@localhost:${PG_PORT}/${DB_NAME}?schema=public`;
const EXPECTED_DATASOURCE = `"${DB_NAME}", schema "public" at "localhost:${PG_PORT}"`;

const dataDir = path.join(here, '.data');
const seededMarker = path.join(here, '.seeded');
const loginsFile = path.join(here, '.demo-logins.txt');
// Lets the app's dev-only "demo accounts" buttons sign in with one tap (git-ignored).
const envFile = path.join(mobileRepo, '.env.local');

function fail(message) {
  console.error(`\n✖ ${message}\n`);
  process.exit(1);
}

if (!existsSync(path.join(backendDir, 'prisma', 'schema.prisma'))) {
  fail(`Web backend not found at ${backendDir}. Set WEB_REPO to the poultry-farm-management checkout.`);
}

// Already running (another terminal, or a Claude session)? Say so instead of
// crashing on the busy Postgres port.
// Only reuse it if it is talking to the demo Postgres. A backend started from
// the web repo with its own .env would be on the real database, and creating
// demo accounts there would write test data into it.
function usesDemoDatabase() {
  const lsof = (args) => spawnSync('lsof', args, { encoding: 'utf8' }).stdout ?? '';
  const pids = lsof(['-tiTCP:4000', '-sTCP:LISTEN']).split('\n').filter(Boolean);
  if (pids.length === 0) return false;
  const conns = lsof(['-nP', '-a', '-p', pids.join(','), '-iTCP', '-sTCP:ESTABLISHED']);
  const lines = conns.split('\n').filter((l) => l.includes('->'));
  return lines.some((l) => l.includes(`:${PG_PORT}`)) && !lines.some((l) => /->[^ ]+:5432\b/.test(l));
}

if (!process.argv.includes('--reset') && (await waitForBackend('http://localhost:4000', 1500))) {
  if (!usesDemoDatabase()) {
    fail(
      'Something else is running on port 4000 and it is not connected to the demo database.\n' +
        '  It may be the web backend using its real database. Stop it, then run this again.\n' +
        '  Nothing was changed.',
    );
  }
  const notes = await ensureDemoUsers({ apiUrl: 'http://localhost:4000/api/v1', loginsFile, envFile });
  console.log('\n✔ The demo backend is already running on http://localhost:4000. Nothing to start.');
  if (notes.length) console.log(`  ${notes.join('\n  ')}`);
  console.log(`  Logins: ${path.relative(mobileRepo, loginsFile)}\n`);
  process.exit(0);
}

if (process.argv.includes('--reset')) {
  rmSync(dataDir, { recursive: true, force: true });
  rmSync(seededMarker, { force: true });
  rmSync(loginsFile, { force: true });
  console.log('Demo database wiped.');
}

// Browsers send an Origin header; allow the web app and the Expo web preview on
// localhost and on this Mac's LAN addresses (phones and other laptops use those).
const lanHosts = Object.values(networkInterfaces())
  .flat()
  .filter((a) => a && a.family === 'IPv4' && !a.internal)
  .map((a) => a.address);
const corsOrigins = ['localhost', '127.0.0.1', ...lanHosts].flatMap((h) => [`http://${h}:5173`, `http://${h}:8081`]);

const childEnv = {
  ...process.env,
  NODE_ENV: 'development',
  DATABASE_URL,
  // 5173 = web app (Vite), 8081 = Expo web preview. Phones send no Origin header.
  CORS_ORIGIN: corsOrigins.join(','),
  // The plan demo accounts sign up as their own farm businesses (demo-users.mjs).
  SIGNUP_ENABLED: 'true',
};

function prisma(args) {
  const result = spawnSync('npx', ['prisma', ...args], { cwd: backendDir, env: childEnv, encoding: 'utf8' });
  return { ok: result.status === 0, output: `${result.stdout ?? ''}${result.stderr ?? ''}` };
}

const firstRun = !existsSync(dataDir);
const pg = new EmbeddedPostgres({
  databaseDir: dataDir,
  user: DB_USER,
  password: DB_PASSWORD,
  port: PG_PORT,
  persistent: true,
  onLog: () => {},
});

if (firstRun) {
  console.log('Creating local demo Postgres (first run)…');
  await pg.initialise();
}
await pg.start();
if (firstRun) await pg.createDatabase(DB_NAME);
console.log(`Demo Postgres running on localhost:${PG_PORT}`);

let shuttingDown = false;
async function shutdown(code = 0) {
  if (shuttingDown) return;
  shuttingDown = true;
  await pg.stop().catch(() => {});
  process.exit(code);
}
process.on('SIGINT', () => shutdown(0));
process.on('SIGTERM', () => shutdown(0));

// Read-only check first: which database will Prisma actually talk to?
const status = prisma(['migrate', 'status']);
if (!status.output.includes(EXPECTED_DATASOURCE)) {
  console.error(status.output);
  await pg.stop();
  fail('Prisma is not pointed at the local demo database. Aborting before any migration or seed.');
}

const migrate = prisma(['migrate', 'deploy']);
if (!migrate.ok) {
  console.error(migrate.output);
  await shutdown(1);
}

if (!existsSync(seededMarker)) {
  console.log('Seeding demo data (roles, demo users, 30 days of history)…');
  const seed = spawnSync('npm', ['run', 'prisma:seed'], { cwd: backendDir, env: childEnv, stdio: 'inherit' });
  if (seed.status !== 0) await shutdown(1);
  writeFileSync(seededMarker, new Date().toISOString());
}

// The seeded admin sets the demo accounts' plans through /platform. Local demo database only:
// the datasource check above has already confirmed where DATABASE_URL points.
const grant = spawnSync('npx', ['tsx', 'prisma/scripts/platform-admin.ts', 'grant', ADMIN_EMAIL], {
  cwd: backendDir,
  env: childEnv,
  encoding: 'utf8',
});
if (grant.status !== 0) console.log(`Could not make ${ADMIN_EMAIL} a platform admin; demo plans may not apply.\n${grant.stderr ?? ''}`);

console.log('Starting web backend on http://localhost:4000 (demo database)…\n');
const backend = spawn('npm', ['run', 'dev'], { cwd: backendDir, env: childEnv, stdio: 'inherit' });
backend.on('exit', (code) => shutdown(code ?? 0));

// Free and Pro demo accounts for testing plans (created through the API).
if (await waitForBackend('http://localhost:4000')) {
  const notes = await ensureDemoUsers({ apiUrl: 'http://localhost:4000/api/v1', loginsFile, envFile });
  console.log(`\n${['Plan demo accounts:', ...notes].join('\n  ')}`);
  console.log(`  Logins for ${DEMO_ACCOUNTS.map((a) => a.email).join(' and ')} are in ${path.relative(mobileRepo, loginsFile)}\n`);
} else {
  console.log('\nBackend did not answer /health in time; plan demo accounts not checked.\n');
}
