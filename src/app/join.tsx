import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/ui/button';
import { FormHeader } from '@/components/ui/form-header';
import { Screen } from '@/components/ui/screen';
import { Text } from '@/components/ui/text';
import { TextField } from '@/components/ui/text-field';
import { parseInviteToken } from '@/features/auth/onboarding';
import { space } from '@/theme/tokens';

/**
 * Paste an invite. WhatsApp and SMS don't open app links, so this is how most
 * people will get from the owner's message to the invite screen. Reachable
 * signed in (joining another farm) and signed out.
 */
export default function JoinScreen() {
  const { t } = useTranslation();
  const [text, setText] = useState('');
  const [error, setError] = useState<string>();

  function open(value: string) {
    const token = parseInviteToken(value);
    if (!token) {
      setError(t('invite.pasteInvalid'));
      return;
    }
    setError(undefined);
    router.push({ pathname: '/invite/[token]', params: { token } });
  }

  return (
    <Screen edges={['top', 'bottom']} contentStyle={styles.content}>
      <FormHeader title={t('invite.joinTitle')} subtitle={t('invite.joinSubtitle')} />
      <TextField
        label={t('invite.pasteLabel')}
        value={text}
        onChangeText={setText}
        autoCapitalize="none"
        autoCorrect={false}
        multiline
        error={error}
        testID="join-link"
      />
      <View style={styles.actions}>
        <Button label={t('invite.continue')} icon="arrow-right" onPress={() => open(text)} testID="join-continue" />
      </View>
      <Text variant="caption" tone="muted">
        {t('invite.joinHint')}
      </Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { gap: space.lg },
  actions: { gap: space.sm },
});
