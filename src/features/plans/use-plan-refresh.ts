import { useEffect } from 'react';
import { AppState } from 'react-native';

import { useAuth } from '@/store/auth';

/** Often enough to catch a trial ending or an upgrade without a restart, rarely enough to cost nothing. */
const MIN_GAP_MS = 5 * 60 * 1000;

/**
 * Re-reads /auth/me when the app comes back to the front, so the plan the
 * server sends (trial ended, upgrade paid) shows without signing in again.
 */
export function usePlanRefresh() {
  useEffect(() => {
    let last = Date.now();
    const sub = AppState.addEventListener('change', (state) => {
      if (state !== 'active' || Date.now() - last < MIN_GAP_MS) return;
      last = Date.now();
      // Offline or signed out: keep the plan we have; the next return tries again.
      useAuth.getState().reloadUser().catch(() => {});
    });
    return () => sub.remove();
  }, []);
}
