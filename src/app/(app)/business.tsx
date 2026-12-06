import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator } from 'react-native';

import { Banner } from '@/components/ui/banner';
import { Button } from '@/components/ui/button';
import { FormHeader } from '@/components/ui/form-header';
import { Screen } from '@/components/ui/screen';
import { Text } from '@/components/ui/text';
import { TextField } from '@/components/ui/text-field';
import { useBusiness, useSaveBusiness } from '@/features/business/api';
import { type BusinessDetails, type BusinessErrors, cleanBusiness, validateBusiness } from '@/features/business/model';
import { errorMessage } from '@/lib/api/messages';
import { leave } from '@/lib/navigation';
import { useTheme } from '@/theme/use-theme';

/** The business's own name, phone, address and GSTIN. Owner only. */
export default function BusinessScreen() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const business = useBusiness();
  if (business.isPending || business.isError) {
    return (
      <Screen edges={['top', 'bottom']}>
        <FormHeader title={t('business.title')} />
        {business.isError ? (
          <Banner message={errorMessage(business.error, t)} actionLabel={t('common.retry')} onAction={() => void business.refetch()} />
        ) : (
          <ActivityIndicator color={colors.primary} />
        )}
      </Screen>
    );
  }
  return <BusinessForm initial={business.data} />;
}

function BusinessForm({ initial }: { initial: BusinessDetails }) {
  const { t } = useTranslation();
  const save = useSaveBusiness();
  const [form, setForm] = useState(initial);
  const [errors, setErrors] = useState<BusinessErrors>({});
  const set = (key: keyof BusinessDetails) => (value: string) => setForm((f) => ({ ...f, [key]: value }));

  function onSave() {
    const found = validateBusiness(form);
    setErrors(found);
    if (Object.keys(found).length > 0) return;
    save.mutate(cleanBusiness(form), { onSuccess: () => leave('/more') });
  }

  return (
    <Screen edges={['top', 'bottom']}>
      <FormHeader title={t('business.title')} />
      <Text tone="muted">{t('business.intro')}</Text>
      <TextField label={t('business.name')} value={form.name} onChangeText={set('name')} placeholder={t('business.namePlaceholder')} testID="business-name" />
      <TextField
        label={t('money.phoneOptional')}
        value={form.phone}
        onChangeText={set('phone')}
        keyboardType="phone-pad"
        error={errors.phone ? t('money.phoneInvalid') : undefined}
        testID="business-phone"
      />
      <TextField label={t('money.addressOptional')} value={form.address} onChangeText={set('address')} multiline testID="business-address" />
      <TextField
        label={t('money.gstNumberOptional')}
        value={form.gstNumber}
        onChangeText={set('gstNumber')}
        autoCapitalize="characters"
        hint={t('business.gstHint')}
        error={errors.gstNumber ? t('business.gstInvalid') : undefined}
        testID="business-gst"
      />
      {save.isError && <Banner message={errorMessage(save.error, t)} />}
      <Button label={t('form.saveChanges')} icon="check" onPress={onSave} loading={save.isPending} testID="save-business" />
    </Screen>
  );
}
