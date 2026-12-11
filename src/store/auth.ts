import { create } from 'zustand';

import { authApi } from '@/features/auth/api';
import type { AuthSession, Me } from '@/features/auth/types';
import { configureApiAuth, refreshAccessTokenOnce } from '@/lib/api/client';
import { isApiError } from '@/lib/api/errors';
import { queryClient } from '@/lib/query-client';
import { secureStorage } from '@/lib/secure-storage';

const REFRESH_TOKEN_KEY = 'poultry.refreshToken';

/** 'offline': there is a saved login, but the server couldn't be reached at startup. */
type AuthStatus = 'booting' | 'signedOut' | 'offline' | 'signedIn';

type AuthState = {
  status: AuthStatus;
  /** Kept in memory only; the refresh token lives in secure storage. */
  accessToken: string | null;
  user: Me | null;

  bootstrap: () => Promise<void>;
  /** Finish any login method (password today, OTP later). */
  signIn: (session: AuthSession) => Promise<void>;
  signOut: () => Promise<void>;
  reloadUser: () => Promise<void>;
  /** Clear this phone's session without calling the server (the account no longer exists). */
  forgetSession: () => Promise<void>;
  setDeletionDate: (deletionScheduledAt: string | null) => void;
};

export const useAuth = create<AuthState>()((set, get) => ({
  status: 'booting',
  accessToken: null,
  user: null,

  bootstrap: async () => {
    const hasRefreshToken = !!(await secureStorage.get(REFRESH_TOKEN_KEY));
    if (!hasRefreshToken) {
      set({ status: 'signedOut' });
      return;
    }
    try {
      const token = await refreshAccessTokenOnce();
      if (!token) {
        set({ status: 'signedOut' });
        return;
      }
      const user = await authApi.me();
      set({ user, status: 'signedIn' });
    } catch {
      // No signal, or the server is having trouble: the login is still good, so keep it and
      // try again (src/features/auth/offline-screen.tsx). A refused login never gets here:
      // it clears the session, or refreshAccessToken returns null. Two tries can overlap, so
      // a late failure must not push out someone the other try signed in.
      if (get().status === 'booting') set({ status: 'offline' });
    }
  },

  signIn: async (session) => {
    await secureStorage.set(REFRESH_TOKEN_KEY, session.refreshToken);
    set({ accessToken: session.accessToken });
    // /auth/me has more than the login response (phone, status, employee).
    const user = await authApi.me();
    set({ user, status: 'signedIn' });
  },

  signOut: async () => {
    const refreshToken = await secureStorage.get(REFRESH_TOKEN_KEY);
    if (refreshToken && get().accessToken) {
      // Best effort: revoke on the server, but never block logging out.
      await authApi.logout(refreshToken).catch(() => {});
    }
    await clearSession();
  },

  reloadUser: async () => {
    const user = await authApi.me();
    set({ user });
  },

  forgetSession: () => clearSession(),

  setDeletionDate: (deletionScheduledAt) => {
    const { user } = get();
    if (user) set({ user: { ...user, deletionScheduledAt } });
  },
}));

async function clearSession() {
  await secureStorage.remove(REFRESH_TOKEN_KEY);
  queryClient.clear();
  useAuth.setState({ status: 'signedOut', accessToken: null, user: null });
}

/**
 * Refresh-token rotation: each refresh returns a new pair and revokes the old
 * refresh token, so the new one must be saved straight away.
 */
async function refreshAccessToken(): Promise<string | null> {
  const refreshToken = await secureStorage.get(REFRESH_TOKEN_KEY);
  if (!refreshToken) return null;
  try {
    const tokens = await authApi.refresh(refreshToken);
    await secureStorage.set(REFRESH_TOKEN_KEY, tokens.refreshToken);
    useAuth.setState({ accessToken: tokens.accessToken });
    return tokens.accessToken;
  } catch (error) {
    // Only a refusal ends the login. No signal, a busy server (429) or one that is
    // restarting (5xx) must not log anyone out.
    const refused = isApiError(error) && [400, 401, 403].includes(error.status);
    if (!refused) throw error;
    await secureStorage.remove(REFRESH_TOKEN_KEY);
    return null;
  }
}

configureApiAuth({
  getAccessToken: () => useAuth.getState().accessToken,
  refreshAccessToken,
  onAuthFailure: () => {
    void clearSession();
  },
});
