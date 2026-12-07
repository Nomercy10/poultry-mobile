import { useQuery } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { Banner } from '@/components/ui/banner';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { FormHeader } from '@/components/ui/form-header';
import { Screen } from '@/components/ui/screen';
import { Text } from '@/components/ui/text';
import { TextField } from '@/components/ui/text-field';
import { authApi } from '@/features/auth/api';
import { acceptBody, type AcceptErrors, type InvitePreview, validateAccept } from '@/features/auth/onboarding';
import { errorMessage } from '@/lib/api/messages';
import { formatDay } from '@/lib/dates';
import { leave } from '@/lib/navigation';
import { useAuth } from '@/store/auth';
import { space } from '@/theme/tokens';
import { useTheme } from '@/theme/use-theme';

/**
 * Opened by an invite link (poultry://invite/<token>) or a pasted one (/join).
 * Outside the signed-in and signed-out groups, so it works either way: someone
 * already signed in joins another farm and switches to it.
 */
export default function InviteScreen() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { token } = useLocalSearchParams<{ token: string }>();
  const preview = useQuery({
    queryKey: ['invite', token],
    queryFn: () => authApi.previewInvite(token),
    retry: false,
  });

  return (
    <Screen edges={['top', 'bottom']} contentStyle={styles.content}>
      <FormHeader kind="close" title={t('invite.title')} />
      {preview.isPending ? (
        <ActivityIndicator color={colors.primary} />
      ) : preview.data ? (
        <AcceptForm token={token} invite={preview.data} />
      ) : (
        <>
          <EmptyState icon="link-variant-off" title={errorMessage(preview.error, t)} />
          <Button variant="secondary" label={t('invite.done')} onPress={() => leave('/')} />
        </>
      )}
    </Screen>
  );
}

function AcceptForm({ token, invite }: { token: string; invite: InvitePreview }) {
  const { t } = useTranslation();
  const signIn = useAuth((s) => s.signIn);
  const signedInAs = useAuth((s) => s.user);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<AcceptErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const role = t(`team.roleNames.${invite.role}`, { defaultValue: invite.role });

  async function accept() {
    const input = { name, email, password };
    const found = validateAccept(invite, input);
    setErrors(found);
    if (Object.keys(found).length > 0) return;
    setSubmitError(null);
    setBusy(true);
    try {
      await signIn(await authApi.acceptInvite(acceptBody(token, invite, input)));
      router.replace('/');
    } catch (error) {
      setSubmitError(errorMessage(error, t));
      setBusy(false);
    }
  }

  return (
    <>
      <Card>
        <View style={styles.card}>
          <Text variant="label" tone="muted">
            {t('invite.invitedTo')}
          </Text>
          <Text variant="title">{invite.organization.name}</Text>
          <Text>{t('invite.asRole', { role })}</Text>
          <Text variant="caption" tone="muted">
            {t('invite.expires', { date: formatDay(invite.expiresAt) })}
          </Text>
        </View>
      </Card>

      {invite.hasAccount ? (
        <Text>{t('invite.haveAccount', { email: invite.email })}</Text>
      ) : (
        <>
          <Text>{t('invite.newAccount')}</Text>
          <TextField
            label={t('signup.name')}
            value={name}
            onChangeText={setName}
            autoComplete="name"
            textContentType="name"
            error={errors.name ? t('form.required') : undefined}
            testID="invite-name"
          />
          {invite.email ? (
            <Text tone="muted">{t('invite.emailIs', { email: invite.email })}</Text>
          ) : (
            <TextField
              label={t('auth.email')}
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
              autoCapitalize="none"
              autoComplete="email"
              textContentType="emailAddress"
              hint={t('invite.emailHint')}
              error={errors.email ? t('auth.emailInvalid') : undefined}
              testID="invite-email"
            />
          )}
        </>
      )}
      <TextField
        label={invite.hasAccount ? t('auth.password') : t('invite.choosePassword')}
        value={password}
        onChangeText={setPassword}
        secret
        showLabel={t('common.show')}
        hideLabel={t('common.hide')}
        autoComplete={invite.hasAccount ? 'current-password' : 'new-password'}
        textContentType={invite.hasAccount ? 'password' : 'newPassword'}
        hint={invite.hasAccount ? undefined : t('signup.passwordHint')}
        error={
          errors.password === 'required'
            ? t('auth.passwordRequired')
            : errors.password
              ? t(`password.errors.${errors.password}`)
              : undefined
        }
        testID="invite-password"
      />
      {signedInAs && <Text variant="caption" tone="muted">{t('invite.willSwitch', { farm: invite.organization.name })}</Text>}
      {submitError && <Banner message={submitError} />}
      <Button label={t('invite.join', { farm: invite.organization.name })} icon="check" loading={busy} onPress={() => void accept()} testID="invite-accept" />
    </>
  );
}

const styles = StyleSheet.create({
  content: { gap: space.lg },
  card: { gap: space.xs },
});
