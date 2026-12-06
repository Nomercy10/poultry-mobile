import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import { Banner } from '@/components/ui/banner';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { FormHeader } from '@/components/ui/form-header';
import { Icon } from '@/components/ui/icon';
import { Screen } from '@/components/ui/screen';
import { Text } from '@/components/ui/text';
import { TextField } from '@/components/ui/text-field';
import { useDeleteRole, usePermissionCatalog, useRoles, useSaveRole } from '@/features/team/api';
import {
  canDeleteRole,
  isAdminRole,
  permissionGrid,
  type Role,
  rolePermissionKeys,
  permKey,
  togglePermission,
  toPermissionList,
  validateRoleName,
} from '@/features/team/model';
import { errorMessage } from '@/lib/api/messages';
import { confirm } from '@/lib/confirm';
import { leave } from '@/lib/navigation';
import { radius, space, touch } from '@/theme/tokens';
import { useTheme } from '@/theme/use-theme';

/** Create a role, or change what an existing one may do. */
export default function RoleScreen() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const roles = useRoles();
  const catalog = usePermissionCatalog();
  const existing = id ? (roles.data ?? []).find((r) => r.id === id) : undefined;

  if (roles.isPending || catalog.isPending) {
    return (
      <Screen edges={['top', 'bottom']}>
        <FormHeader title={t('more.roles')} />
        <ActivityIndicator color={colors.primary} />
      </Screen>
    );
  }
  const error = roles.error ?? catalog.error;
  if (error || (id && !existing)) {
    return (
      <Screen edges={['top', 'bottom']}>
        <FormHeader title={t('more.roles')} />
        <Banner
          message={error ? errorMessage(error, t) : t('roles.notFound')}
          actionLabel={t('common.retry')}
          onAction={() => void Promise.all([roles.refetch(), catalog.refetch()])}
        />
      </Screen>
    );
  }
  return <RoleForm key={existing?.id ?? 'new'} existing={existing ?? null} roles={roles.data ?? []} catalog={catalog.data ?? []} />;
}

function RoleForm({ existing, roles, catalog }: { existing: Role | null; roles: Role[]; catalog: { id: string; module: string; action: string }[] }) {
  const { t } = useTranslation();
  const save = useSaveRole(existing?.id);
  const remove = useDeleteRole(existing?.id ?? '');
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [keys, setKeys] = useState<Set<string>>(() => (existing ? rolePermissionKeys(existing) : new Set()));
  const [nameError, setNameError] = useState<'required' | 'taken' | null>(null);
  const grid = permissionGrid(catalog);
  const adminRole = existing ? isAdminRole(existing) : false;
  const title = existing ? t(`team.roleNames.${existing.name}`, { defaultValue: existing.name }) : t('roles.add');

  function onSave() {
    if (!existing) {
      const problem = validateRoleName(name, roles);
      setNameError(problem);
      if (problem) return;
    }
    save.mutate(
      { name: name.trim(), description: description.trim() || undefined, permissions: toPermissionList(keys) },
      { onSuccess: () => leave('/team/roles') },
    );
  }

  async function onDelete() {
    if (!existing) return;
    const ok = await confirm(t('roles.deleteConfirm', { name: title }), t('roles.delete'), t('common.cancel'));
    if (ok) remove.mutate(undefined, { onSuccess: () => leave('/team/roles') });
  }

  return (
    <Screen edges={['top', 'bottom']}>
      <FormHeader kind="close" title={title} subtitle={existing?.description ?? undefined} />
      {!existing && (
        <>
          <TextField
            label={t('roles.name')}
            value={name}
            onChangeText={setName}
            placeholder={t('roles.namePlaceholder')}
            error={nameError ? t(`roles.nameErrors.${nameError}`) : undefined}
            testID="role-name"
          />
          <TextField label={t('roles.descriptionOptional')} value={description} onChangeText={setDescription} testID="role-description" />
        </>
      )}

      {adminRole ? (
        <Banner tone="info" message={t('roles.adminNote')} />
      ) : (
        <>
          <Text tone="muted">{t('roles.gridHint')}</Text>
          {grid.map(({ module, actions }) => (
            <Card key={module} style={styles.module}>
              <Text variant="label">{t(`roles.modules.${module}`, { defaultValue: module })}</Text>
              <View style={styles.actions}>
                {actions.map((action) => (
                  <Toggle
                    key={action}
                    label={t(`roles.actions.${action}`, { defaultValue: action })}
                    on={keys.has(permKey(module, action))}
                    onPress={() => setKeys((k) => togglePermission(k, module, action))}
                    testID={`perm-${module}-${action}`}
                  />
                ))}
              </View>
            </Card>
          ))}
          {save.isError && <Banner message={errorMessage(save.error, t)} />}
          <Button
            label={existing ? t('form.saveChanges') : t('roles.create')}
            icon="check"
            onPress={onSave}
            loading={save.isPending}
            testID="save-role"
          />
        </>
      )}

      {existing && !existing.isSystem && (
        <>
          {remove.isError && <Banner message={errorMessage(remove.error, t)} />}
          {canDeleteRole(existing) ? (
            <Button variant="danger" icon="delete-outline" label={t('roles.delete')} onPress={() => void onDelete()} loading={remove.isPending} />
          ) : (
            <Text variant="caption" tone="muted">
              {t('roles.inUse', { count: existing._count?.users ?? 0 })}
            </Text>
          )}
        </>
      )}
    </Screen>
  );
}

function Toggle({ label, on, onPress, testID }: { label: string; on: boolean; onPress: () => void; testID?: string }) {
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: on }}
      accessibilityLabel={label}
      testID={testID}
      style={[styles.toggle, { borderColor: on ? colors.primary : colors.border, backgroundColor: on ? colors.primarySoft : colors.card }]}>
      <Icon name={on ? 'checkbox-marked' : 'checkbox-blank-outline'} size={20} color={on ? colors.primary : colors.textMuted} />
      <Text variant="label" tone={on ? 'primary' : 'default'}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  module: { gap: space.sm },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  toggle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.xs,
    minHeight: touch.min,
    paddingHorizontal: space.md,
    borderWidth: 1,
    borderRadius: radius.pill,
  },
});
