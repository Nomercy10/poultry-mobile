import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { KeyboardAvoidingView, Platform, StyleSheet, View } from 'react-native';

import { Banner } from '@/components/ui/banner';
import { Button } from '@/components/ui/button';
import { Screen } from '@/components/ui/screen';
import { Section } from '@/components/ui/section';
import { Text } from '@/components/ui/text';
import { TextField } from '@/components/ui/text-field';
import { authApi } from '@/features/auth/api';
import { signupBody, type SignupErrors, validateSignup } from '@/features/auth/onboarding';
import { errorMessage } from '@/lib/api/messages';
import { useAuth } from '@/store/auth';
import { space } from '@/theme/tokens';

/** A new farmer: their login, their farm business (15 days of Pro to start) and first farm. */
export default function SignupScreen() {
  const { t } = useTranslation();
  const signIn = useAuth((s) => s.signIn);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [organizationName, setOrganizationName] = useState('');
  const [farmName, setFarmName] = useState('');
  const [farmLocation, setFarmLocation] = useState('');
  const [errors, setErrors] = useState<SignupErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit() {
    const input = { name, email, phone, password, organizationName, farmName, farmLocation };
    const found = validateSignup(input);
    setErrors(found);
    if (Object.keys(found).length > 0) return;
    setSubmitError(null);
    setBusy(true);
    try {
      // Signing in swaps to the app; nothing to do here afterwards.
      await signIn(await authApi.signup(signupBody(input)));
    } catch (error) {
      setSubmitError(errorMessage(error, t));
      setBusy(false);
    }
  }

  return (
    <KeyboardAvoidingView style={styles.fill} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Screen edges={['bottom']} contentStyle={styles.content}>
        <View style={styles.header}>
          <Text variant="title" accessibilityRole="header">
            {t('signup.title')}
          </Text>
          <Text tone="muted">{t('signup.subtitle')}</Text>
        </View>

        <Section title={t('signup.you')}>
          <TextField
            label={t('signup.name')}
            value={name}
            onChangeText={setName}
            autoComplete="name"
            textContentType="name"
            error={errors.name ? t('form.required') : undefined}
            testID="signup-name"
          />
          <TextField
            label={t('auth.email')}
            value={email}
            onChangeText={setEmail}
            keyboardType="email-address"
            autoCapitalize="none"
            autoComplete="email"
            textContentType="emailAddress"
            placeholder={t('auth.emailPlaceholder')}
            error={errors.email ? t('auth.emailInvalid') : undefined}
            testID="signup-email"
          />
          <TextField
            label={t('money.phoneOptional')}
            value={phone}
            onChangeText={setPhone}
            keyboardType="phone-pad"
            autoComplete="tel"
            textContentType="telephoneNumber"
            placeholder={t('auth.phonePlaceholder')}
            error={errors.phone ? t('auth.phoneInvalid') : undefined}
            testID="signup-phone"
          />
          <TextField
            label={t('auth.password')}
            value={password}
            onChangeText={setPassword}
            secret
            showLabel={t('common.show')}
            hideLabel={t('common.hide')}
            autoComplete="new-password"
            textContentType="newPassword"
            hint={t('signup.passwordHint')}
            error={errors.password ? t(`password.errors.${errors.password}`) : undefined}
            testID="signup-password"
          />
        </Section>

        <Section title={t('signup.farm')}>
          <TextField
            label={t('signup.businessName')}
            value={organizationName}
            onChangeText={setOrganizationName}
            placeholder={t('signup.businessPlaceholder')}
            hint={t('signup.businessHint')}
            error={errors.organizationName ? t('form.required') : undefined}
            testID="signup-business"
          />
          <TextField
            label={t('signup.farmName')}
            value={farmName}
            onChangeText={setFarmName}
            placeholder={t('signup.farmPlaceholder')}
            error={errors.farmName ? t('form.required') : undefined}
            testID="signup-farm"
          />
          <TextField
            label={t('signup.locationOptional')}
            value={farmLocation}
            onChangeText={setFarmLocation}
            placeholder={t('signup.locationPlaceholder')}
            testID="signup-location"
          />
        </Section>

        <Text variant="caption" tone="muted">
          {t('signup.trial')}
        </Text>
        {submitError && <Banner message={submitError} />}
        <Button label={t('signup.create')} icon="check" loading={busy} onPress={() => void submit()} testID="signup-submit" />
      </Screen>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  content: { gap: space.lg, paddingVertical: space.lg },
  header: { gap: space.sm },
});
