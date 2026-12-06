import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Banner } from '@/components/ui/banner';
import { Button } from '@/components/ui/button';
import { FormHeader } from '@/components/ui/form-header';
import { Screen } from '@/components/ui/screen';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { Text } from '@/components/ui/text';
import { TextField } from '@/components/ui/text-field';
import { can } from '@/features/auth/permissions';
import { type Farm, useDeleteFarm, useFarms, useSaveFarm } from '@/features/farms/api';
import { usePlan } from '@/features/plans/use-plan';
import { errorMessage } from '@/lib/api/messages';
import { confirm } from '@/lib/confirm';
import { leave } from '@/lib/navigation';
import { useAuth } from '@/store/auth';

/** Add a farm, or rename, close or remove one. */
export default function FarmScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const farms = useFarms();
  const existing = id ? (farms.data ?? []).find((f) => f.id === id) : undefined;
  if (id && farms.isPending) return null;
  return <FarmForm key={existing?.id ?? 'new'} existing={existing ?? null} farms={farms.data ?? []} />;
}

function FarmForm({ existing, farms }: { existing: Farm | null; farms: Farm[] }) {
  const { t } = useTranslation();
  const user = useAuth((s) => s.user);
  const plan = usePlan();
  const save = useSaveFarm(existing?.id);
  const remove = useDeleteFarm(existing?.id ?? '');
  const [name, setName] = useState(existing?.name ?? '');
  const [location, setLocation] = useState(existing?.location ?? '');
  const [active, setActive] = useState(existing?.isActive ?? true);
  const [tried, setTried] = useState(false);

  const nameError = name.trim().length < 2 ? t('form.required') : undefined;
  const openFarms = farms.filter((f) => f.isActive && f.id !== existing?.id).length;
  // Reopening a closed farm counts against the plan like adding one.
  const overLimit = active && (!existing || !existing.isActive) && openFarms >= plan.limits.farms;
  const canSave = can(user, 'SETTINGS', existing ? 'UPDATE' : 'CREATE');
  const canRemove = !!existing && can(user, 'SETTINGS', 'DELETE');

  function onSave() {
    setTried(true);
    if (nameError || overLimit) return;
    save.mutate(
      { name: name.trim(), location: location.trim() || undefined, ...(existing ? { isActive: active } : {}) },
      { onSuccess: () => leave('/farms') },
    );
  }

  async function onRemove() {
    const ok = await confirm(t('farmsAdmin.removeConfirm', { name: existing?.name }), t('farmsAdmin.remove'), t('common.cancel'));
    if (ok) remove.mutate(undefined, { onSuccess: () => leave('/farms') });
  }

  return (
    <Screen edges={['top', 'bottom']}>
      <FormHeader kind="close" title={existing ? existing.name : t('farmsAdmin.add')} />
      <TextField label={t('farmsAdmin.name')} value={name} onChangeText={setName} error={tried ? nameError : undefined} testID="farm-name" />
      <TextField
        label={t('farmsAdmin.locationOptional')}
        value={location}
        onChangeText={setLocation}
        placeholder={t('farmsAdmin.locationPlaceholder')}
        testID="farm-location"
      />
      {existing && (
        <>
          <SegmentedControl
            value={active ? 'open' : 'closed'}
            onChange={(v) => setActive(v === 'open')}
            options={[
              { value: 'open', label: t('farmsAdmin.open') },
              { value: 'closed', label: t('farmsAdmin.closed') },
            ]}
          />
          <Text variant="caption" tone="muted">
            {t('farmsAdmin.closeHint')}
          </Text>
        </>
      )}
      {overLimit && <Banner tone="warning" message={t('farmsAdmin.limitReached', { count: plan.limits.farms, plan: t(`plans.${plan.id}`) })} />}
      {!canSave && <Banner tone="warning" message={t('form.noPermission')} />}
      {save.isError && <Banner message={errorMessage(save.error, t)} />}
      <Button
        label={existing ? t('form.saveChanges') : t('farmsAdmin.add')}
        icon="check"
        onPress={onSave}
        loading={save.isPending}
        disabled={!canSave}
        testID="save-farm"
      />
      {canRemove && (
        <>
          {remove.isError && <Banner message={t('farmsAdmin.removeFailed')} />}
          <Button variant="danger" icon="delete-outline" label={t('farmsAdmin.remove')} onPress={() => void onRemove()} loading={remove.isPending} />
        </>
      )}
    </Screen>
  );
}
