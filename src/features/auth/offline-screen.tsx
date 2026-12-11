import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AppState, StyleSheet, View } from 'react-native';

import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { Screen } from '@/components/ui/screen';
import { Text } from '@/components/ui/text';
import { useAuth } from '@/store/auth';
import { space } from '@/theme/tokens';
import { useTheme } from '@/theme/use-theme';

const RETRY_MS = 10_000;

/**
 * Opened with a saved login but no signal. Keeps trying, so the farm opens by
 * itself when the signal is back; nobody has to log in again.
 */
export function OfflineScreen() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const bootstrap = useAuth((s) => s.bootstrap);
  const [trying, setTrying] = useState(false);

  async function tryNow() {
    setTrying(true);
    await bootstrap();
    setTrying(false);
  }

  useEffect(() => {
    let stopped = false;
    let timer: ReturnType<typeof setTimeout>;
    // One attempt at a time: each waits for the last to finish.
    const next = () => {
      timer = setTimeout(async () => {
        if (AppState.currentState === 'active') await bootstrap();
        if (!stopped) next();
      }, RETRY_MS);
    };
    next();
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') void bootstrap();
    });
    return () => {
      stopped = true;
      clearTimeout(timer);
      sub.remove();
    };
  }, [bootstrap]);

  return (
    <Screen edges={['top', 'bottom']} contentStyle={styles.content}>
      <View style={[styles.icon, { backgroundColor: colors.primarySoft }]}>
        <Icon name="wifi-off" size={40} color={colors.primary} />
      </View>
      <Text variant="title" accessibilityRole="header" style={styles.center}>
        {t('offline.title')}
      </Text>
      <Text tone="muted" style={styles.center}>
        {t('offline.body')}
      </Text>
      <Button label={t('common.retry')} icon="refresh" onPress={() => void tryNow()} loading={trying} testID="offline-retry" />
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { flexGrow: 1, justifyContent: 'center' },
  center: { textAlign: 'center' },
  icon: { width: 80, height: 80, borderRadius: 40, alignItems: 'center', justifyContent: 'center', alignSelf: 'center', marginBottom: space.sm },
});
