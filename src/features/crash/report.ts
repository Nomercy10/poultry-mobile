import Constants from 'expo-constants';
import { Platform } from 'react-native';

import { api } from '@/lib/api/client';

// Crash reports go to our own server's log (web repo backend/src/modules/client-errors),
// not to another company. They carry the error, the app version and the phone's system,
// never who was signed in or what they typed.

export type CrashReport = {
  message: string;
  stack?: string;
  fatal: boolean;
  platform: string;
  osVersion: string;
  appVersion: string;
};

const MAX_MESSAGE = 500;
const MAX_STACK = 4000;
/** One broken screen can throw on every render. */
const MAX_PER_SESSION = 5;
const sent = new Set<string>();

export function buildReport(error: unknown, fatal: boolean): CrashReport {
  const e = error instanceof Error ? error : new Error(String(error));
  return {
    message: redact(`${e.name}: ${e.message}`).slice(0, MAX_MESSAGE),
    stack: e.stack ? redact(e.stack).slice(0, MAX_STACK) : undefined,
    fatal,
    platform: Platform.OS,
    osVersion: String(Platform.Version ?? ''),
    appVersion: Constants.expoConfig?.version ?? '',
  };
}

/** An error's text can quote what it choked on: hide emails and long numbers (phones, GST, accounts). */
export function redact(text: string): string {
  return text.replace(/[^\s@"'(]+@[^\s@"')]+\.[^\s@"')]+/g, '[email]').replace(/\+?\d[\d -]{7,}\d/g, '[number]');
}

/** Best effort and silent: reporting a crash must never cause another. Development builds don't send. */
export function reportCrash(error: unknown, fatal = false): void {
  if (__DEV__) return;
  try {
    const report = buildReport(error, fatal);
    if (sent.size >= MAX_PER_SESSION || sent.has(report.message)) return;
    sent.add(report.message);
    api.post('/client-errors', report, { auth: false, timeoutMs: 5000 }).catch(() => {});
  } catch {
    // Nothing more to do.
  }
}

type GlobalErrorUtils = {
  getGlobalHandler: () => (error: unknown, isFatal?: boolean) => void;
  setGlobalHandler: (handler: (error: unknown, isFatal?: boolean) => void) => void;
};

/** Errors outside rendering (a button press, a timer). The app's own handling still runs after. */
export function reportUncaughtErrors(): void {
  const utils = (globalThis as { ErrorUtils?: GlobalErrorUtils }).ErrorUtils;
  if (!utils || __DEV__) return;
  const previous = utils.getGlobalHandler();
  utils.setGlobalHandler((error, isFatal) => {
    reportCrash(error, !!isFatal);
    previous(error, isFatal);
  });
}
