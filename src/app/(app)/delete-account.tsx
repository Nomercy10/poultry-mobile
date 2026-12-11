import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, StyleSheet } from 'react-native';

import { Banner } from '@/components/ui/banner';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { FormHeader } from '@/components/ui/form-header';
import { Screen } from '@/components/ui/screen';
import { Text } from '@/components/ui/text';
import { TextField } from '@/components/ui/text-field';
import { type DeletionPreview, farmNames, useCancelDeletion, useDeleteAccount, useDeletionPreview } from '@/features/account/api';
import { isApiError } from '@/lib/api/errors';
import { errorMessage } from '@/lib/api/messages';
import { formatDay } from '@/lib/dates';
import { useAuth } from '@/store/auth';
import { space } from '@/theme/tokens';
import { useTheme } from '@/theme/use-theme';

/** What deleting the account takes with it, the password, and how to cancel while it waits. */
export default function DeleteAccountScreen() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const preview = useDeletionPreview();
  const remove = useDeleteAccount();
  const cancel = useCancelDeletion();
  const scheduledAt = useAuth((s) => s.user?.deletionScheduledAt);
  const forgetSession = useAuth((s) => s.forgetSession);

  if (remove.data?.deleted) {
    return (
      <Screen edges={['top', 'bottom']}>
        <Text variant="title" accessibilityRole="header">
          {t('account.title')}
        </Text>
        <Banner tone="info" message={t('account.deleted')} />
        <Button label={t('common.close')} onPress={() => void forgetSession()} testID="deleted-close" />
      </Screen>
    );
  }

  return (
    <Screen edges={['top', 'bottom']}>
      <FormHeader title={t('account.title')} />
      {preview.isError && (
        <Banner message={errorMessage(preview.error, t)} actionLabel={t('common.retry')} onAction={() => void preview.refetch()} />
      )}
      {cancel.isSuccess && !scheduledAt && <Banner tone="info" message={t('account.cancelled')} />}
      {scheduledAt ? (
        <Card style={styles.pending}>
          <Text variant="heading">{t('account.pending', { date: formatDay(scheduledAt) })}</Text>
          <Text tone="muted">{t('account.pendingHint')}</Text>
          {cancel.isError && <Banner message={errorMessage(cancel.error, t)} />}
          <Button label={t('account.cancel')} onPress={() => cancel.mutate()} loading={cancel.isPending} testID="cancel-deletion" />
        </Card>
      ) : preview.data ? (
        <ConfirmDeletion preview={preview.data} remove={remove} />
      ) : (
        preview.isPending && <ActivityIndicator color={colors.primary} />
      )}
    </Screen>
  );
}

function ConfirmDeletion({ preview, remove }: { preview: DeletionPreview; remove: ReturnType<typeof useDeleteAccount> }) {
  const { t } = useTranslation();
  const [password, setPassword] = useState('');
  const going = farmNames(preview, true);
  const staying = farmNames(preview, false);
  // The server answers 400 when the password is wrong.
  const wrongPassword = isApiError(remove.error) && remove.error.status === 400;
  const submit = () => {
    if (password && !remove.isPending) remove.mutate(password, { onSuccess: () => setPassword('') });
  };

  return (
    <>
      {going ? (
        <>
          <Text>{t('account.ownerIntro', { farms: going, days: preview.graceDays })}</Text>
          <Text tone="muted">{t('account.ownerList')}</Text>
        </>
      ) : (
        <Text>{t('account.staffIntro')}</Text>
      )}
      {!!staying && <Text tone="muted">{t('account.farmKeeps', { farms: staying })}</Text>}
      {remove.isError && !wrongPassword && <Banner message={errorMessage(remove.error, t)} />}
      <TextField
        label={t('account.password')}
        value={password}
        onChangeText={setPassword}
        secret
        showLabel={t('common.show')}
        hideLabel={t('common.hide')}
        autoComplete="current-password"
        textContentType="password"
        error={wrongPassword ? t('account.wrongPassword') : undefined}
        onSubmitEditing={submit}
        testID="delete-password"
      />
      <Button
        label={going ? t('account.deleteLater', { days: preview.graceDays }) : t('account.deleteNow')}
        variant="danger"
        onPress={submit}
        disabled={!password}
        loading={remove.isPending}
        testID="delete-account-confirm"
      />
    </>
  );
}

const styles = StyleSheet.create({
  pending: { gap: space.md },
});
