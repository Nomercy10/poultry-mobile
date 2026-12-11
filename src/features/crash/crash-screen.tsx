import type { ErrorBoundaryProps } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { Screen } from '@/components/ui/screen';
import { Text } from '@/components/ui/text';
import { space } from '@/theme/tokens';
import { useTheme } from '@/theme/use-theme';

import { reportCrash } from './report';

/** Shown instead of a screen that threw: plain words and a way back in. */
export function CrashScreen({ error, retry }: ErrorBoundaryProps) {
  const { t } = useTranslation();
  const { colors } = useTheme();

  useEffect(() => {
    // The app may have failed before the splash screen was taken down.
    void SplashScreen.hideAsync().catch(() => {});
    reportCrash(error);
  }, [error]);

  return (
    <Screen edges={['top', 'bottom']} contentStyle={styles.content}>
      <View style={[styles.icon, { backgroundColor: colors.warningSoft }]}>
        <Icon name="alert-outline" size={40} color={colors.warning} />
      </View>
      <Text variant="title" accessibilityRole="header" style={styles.center}>
        {t('crash.title')}
      </Text>
      <Text tone="muted" style={styles.center}>
        {t('crash.body')}
      </Text>
      <Button label={t('common.retry')} icon="refresh" onPress={() => void retry()} testID="crash-retry" />
      {__DEV__ && <Text variant="caption">{error.message}</Text>}
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { flexGrow: 1, justifyContent: 'center' },
  center: { textAlign: 'center' },
  icon: { width: 80, height: 80, borderRadius: 40, alignItems: 'center', justifyContent: 'center', alignSelf: 'center', marginBottom: space.sm },
});
