import '@/i18n';

import { QueryClientProvider } from '@tanstack/react-query';
import { Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';

import { OfflineScreen } from '@/features/auth/offline-screen';
import { CrashScreen } from '@/features/crash/crash-screen';
import { reportUncaughtErrors } from '@/features/crash/report';
import { queryClient } from '@/lib/query-client';
import { useAuth } from '@/store/auth';
import { usePreferences } from '@/store/preferences';
import { navigationTheme } from '@/theme/navigation-theme';
import { useTheme } from '@/theme/use-theme';

void SplashScreen.preventAutoHideAsync();
reportUncaughtErrors();

/** Any screen that throws lands here instead of closing the app. */
export { CrashScreen as ErrorBoundary };

export default function RootLayout() {
  const { scheme } = useTheme();
  const status = useAuth((s) => s.status);
  const bootstrap = useAuth((s) => s.bootstrap);
  const prefsLoaded = usePreferences((s) => s.loaded);
  const loadPrefs = usePreferences((s) => s.load);

  useEffect(() => {
    void loadPrefs();
    void bootstrap();
  }, [bootstrap, loadPrefs]);

  const ready = status !== 'booting' && prefsLoaded;
  useEffect(() => {
    if (ready) void SplashScreen.hideAsync();
  }, [ready]);

  // Keep the splash screen up until we know the language and whether there's a saved session.
  if (!ready) return null;

  if (status === 'offline') return <OfflineScreen />;

  const signedIn = status === 'signedIn';

  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider value={navigationTheme(scheme)}>
        <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
        <Stack screenOptions={{ headerShown: false }}>
          <Stack.Protected guard={signedIn}>
            <Stack.Screen name="(app)" />
          </Stack.Protected>
          <Stack.Protected guard={!signedIn}>
            <Stack.Screen name="(auth)" />
          </Stack.Protected>
          {/* Invite links and pasting one work signed in (joining another farm) or out. */}
          <Stack.Screen name="invite/[token]" />
          <Stack.Screen name="join" />
        </Stack>
      </ThemeProvider>
    </QueryClientProvider>
  );
}
