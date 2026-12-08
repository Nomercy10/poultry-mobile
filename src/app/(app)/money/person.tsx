import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Banner } from '@/components/ui/banner';
import { Button } from '@/components/ui/button';
import { FormHeader } from '@/components/ui/form-header';
import { NumberField } from '@/components/ui/number-field';
import { Screen } from '@/components/ui/screen';
import { TextField } from '@/components/ui/text-field';
import { can } from '@/features/auth/permissions';
import { type PartyKind, useParties, useSaveParty } from '@/features/money/api';
import type { Party } from '@/features/money/model';
import { hasFeature } from '@/features/plans/catalog';
import { LockedFeature } from '@/features/plans/locked-feature';
import { usePlan } from '@/features/plans/use-plan';
import { errorMessage } from '@/lib/api/messages';
import { leave } from '@/lib/navigation';
import { useAuth } from '@/store/auth';

/** Add or edit a customer or supplier. */
export default function PersonScreen() {
  const params = useLocalSearchParams<{ kind?: string; id?: string }>();
  const kind: PartyKind = params.kind === 'suppliers' ? 'suppliers' : 'customers';
  const people = useParties(kind);
  const existing = params.id ? (people.data ?? []).find((p) => p.id === params.id) : undefined;
  if (params.id && people.isPending) return null;
  return <PersonForm key={existing?.id ?? 'new'} kind={kind} existing={existing ?? null} />;
}

function PersonForm({ kind, existing }: { kind: PartyKind; existing: Party | null }) {
  const { t } = useTranslation();
  const user = useAuth((s) => s.user);
  const plan = usePlan();
  const limits = hasFeature(plan, 'creditLimits');
  const save = useSaveParty(kind, existing?.id);
  const isCustomers = kind === 'customers';
  const customerCount = useParties('customers').data?.length ?? 0;
  const customersFull = isCustomers && !existing && customerCount >= plan.limits.customers;
  const [name, setName] = useState(existing?.name ?? '');
  const [phone, setPhone] = useState(existing?.phone ?? '');
  const [address, setAddress] = useState(existing?.address ?? '');
  const [gst, setGst] = useState(existing?.gstNumber ?? '');
  const [supplies, setSupplies] = useState(existing?.suppliesType ?? '');
  const [creditLimit, setCreditLimit] = useState<number | undefined>(existing?.creditLimit ?? undefined);
  const [tried, setTried] = useState(false);

  const module = isCustomers ? 'CUSTOMER' : 'SUPPLIER';
  const allowed = can(user, module, existing ? 'UPDATE' : 'CREATE');
  const canSave = allowed && !customersFull;
  const phoneDigits = phone.replace(/\D/g, '');
  const errors = {
    name: name.trim().length >= 2 ? undefined : t('money.nameRequired'),
    phone: !phone.trim() || phoneDigits.length >= 10 ? undefined : t('money.phoneInvalid'),
  };
  const valid = !errors.name && !errors.phone;

  async function onSave() {
    setTried(true);
    if (!valid) return;
    await save.mutateAsync({
      name: name.trim(),
      phone: phone.trim() || undefined,
      address: address.trim() || undefined,
      gstNumber: gst.trim() || undefined,
      ...(isCustomers ? {} : { suppliesType: supplies.trim() || undefined }),
      // Only Pro sends it, so saving on Free never clears a limit set earlier.
      ...(isCustomers && limits ? { creditLimit: creditLimit && creditLimit > 0 ? creditLimit : null } : {}),
    });
    leave({ pathname: '/money/people', params: { kind } });
  }

  const title = existing
    ? t('money.editPerson')
    : isCustomers
      ? t('money.addCustomer')
      : t('money.addSupplier');

  return (
    <Screen edges={['top', 'bottom']}>
      <FormHeader kind="close" title={title} />
      <TextField label={t('money.name')} value={name} onChangeText={setName} error={tried ? errors.name : undefined} testID="person-name" />
      <TextField
        label={t('money.phoneOptional')}
        value={phone}
        onChangeText={setPhone}
        keyboardType="phone-pad"
        hint={t('money.phoneHint')}
        error={tried ? errors.phone : undefined}
        testID="person-phone"
      />
      {!isCustomers && (
        <TextField label={t('money.suppliesOptional')} placeholder={t('money.suppliesPlaceholder')} value={supplies} onChangeText={setSupplies} />
      )}
      {isCustomers &&
        (limits ? (
          <NumberField
            label={t('insights.credit.limitLabel')}
            value={creditLimit}
            onChange={setCreditLimit}
            unit="₹"
            step={1000}
            hint={t('insights.credit.limitHint')}
            testID="person-credit-limit"
          />
        ) : (
          <LockedFeature feature="creditLimits" />
        ))}
      <TextField label={t('money.addressOptional')} value={address} onChangeText={setAddress} multiline />
      <TextField label={t('money.gstNumberOptional')} value={gst} onChangeText={setGst} autoCapitalize="characters" />
      {!allowed && <Banner tone="warning" message={t('form.noPermission')} />}
      {allowed && customersFull && (
        <>
          <Banner tone="info" message={t('plans.customersFull', { count: plan.limits.customers })} />
          <Button label={t('plans.title')} icon="arrow-up-circle-outline" variant="ghost" onPress={() => router.push('/plans')} />
        </>
      )}
      {save.isError && <Banner message={errorMessage(save.error, t)} />}
      <Button
        label={existing ? t('form.saveChanges') : t('form.save')}
        icon="check"
        onPress={() => void onSave().catch(() => {})}
        loading={save.isPending}
        disabled={!canSave}
        testID="save-person"
      />
    </Screen>
  );
}
