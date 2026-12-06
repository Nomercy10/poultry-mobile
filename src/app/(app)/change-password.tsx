import { useMutation } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Banner } from '@/components/ui/banner';
import { Button } from '@/components/ui/button';
import { FormHeader } from '@/components/ui/form-header';
import { Screen } from '@/components/ui/screen';
import { Text } from '@/components/ui/text';
import { TextField } from '@/components/ui/text-field';
import { type PasswordFormErrors, validatePasswordChange } from '@/features/auth/password';
import { api } from '@/lib/api/client';
import { isApiError } from '@/lib/api/errors';
import { errorMessage } from '@/lib/api/messages';

export default function ChangePasswordScreen() {
  const { t } = useTranslation();
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [errors, setErrors] = useState<PasswordFormErrors>({});
  const change = useMutation({
    mutationFn: () => api.post('/auth/change-password', { currentPassword: current, newPassword: next }),
  });

  function submit() {
    const found = validatePasswordChange(current, next, confirm);
    setErrors(found);
    if (Object.keys(found).length === 0) change.mutate();
  }

  // The server answers 400 when the current password is wrong.
  const wrongCurrent = isApiError(change.error) && change.error.status === 400;
  const secretLabels = { showLabel: t('common.show'), hideLabel: t('common.hide') };

  return (
    <Screen edges={['top', 'bottom']}>
      <FormHeader title={t('password.title')} />
      {change.isSuccess ? (
        <>
          <Banner tone="info" message={t('password.changed')} />
          <Button label={t('common.back')} onPress={() => router.back()} testID="password-done" />
        </>
      ) : (
        <>
          <Text tone="muted">{t('password.intro')}</Text>
          {change.isError && <Banner message={wrongCurrent ? t('password.wrongCurrent') : errorMessage(change.error, t)} />}
          <TextField
            label={t('password.current')}
            value={current}
            onChangeText={setCurrent}
            secret
            {...secretLabels}
            autoComplete="current-password"
            textContentType="password"
            error={errors.current ? t('password.errors.required') : undefined}
            testID="password-current"
          />
          <TextField
            label={t('password.new')}
            value={next}
            onChangeText={setNext}
            secret
            {...secretLabels}
            autoComplete="new-password"
            textContentType="newPassword"
            hint={t('password.rule')}
            error={errors.next ? t(`password.errors.${errors.next}`) : undefined}
            testID="password-new"
          />
          <TextField
            label={t('password.confirm')}
            value={confirm}
            onChangeText={setConfirm}
            secret
            {...secretLabels}
            autoComplete="new-password"
            textContentType="newPassword"
            error={errors.confirm ? t('password.errors.mismatch') : undefined}
            onSubmitEditing={submit}
            testID="password-confirm"
          />
          <Button label={t('password.save')} onPress={submit} loading={change.isPending} testID="password-save" />
        </>
      )}
    </Screen>
  );
}
