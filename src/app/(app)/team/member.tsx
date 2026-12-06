import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator } from 'react-native';

import { Banner } from '@/components/ui/banner';
import { Button } from '@/components/ui/button';
import { ChoiceChips } from '@/components/ui/choice-chips';
import { EmptyState } from '@/components/ui/empty-state';
import { FormHeader } from '@/components/ui/form-header';
import { Screen } from '@/components/ui/screen';
import { Text } from '@/components/ui/text';
import { TextField } from '@/components/ui/text-field';
import { can, isAdmin } from '@/features/auth/permissions';
import { usePlan } from '@/features/plans/use-plan';
import { useAddMember, useRemoveMember, useRoles, useTeam, useTeamMember, useUpdateMember } from '@/features/team/api';
import {
  canAddPerson,
  type MemberErrors,
  type RoleSummary,
  rolesFromTeam,
  type TeamUserDetail,
  USER_STATUSES,
  type UserStatus,
  validateMember,
} from '@/features/team/model';
import { errorMessage } from '@/lib/api/messages';
import { confirm } from '@/lib/confirm';
import { leave } from '@/lib/navigation';
import { useAuth } from '@/store/auth';
import { useTheme } from '@/theme/use-theme';

/** Add a person, or change someone's role, status and details. */
export default function MemberScreen() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const member = useTeamMember(id);
  if (!id) return <MemberForm key="new" existing={null} />;
  if (member.isPending) {
    return (
      <Screen edges={['top', 'bottom']}>
        <FormHeader title={t('team.title')} />
        <ActivityIndicator color={colors.primary} />
      </Screen>
    );
  }
  if (!member.data) {
    return (
      <Screen edges={['top', 'bottom']}>
        <FormHeader title={t('team.title')} />
        {member.isError ? (
          <Banner message={errorMessage(member.error, t)} actionLabel={t('common.retry')} onAction={() => void member.refetch()} />
        ) : (
          <EmptyState icon="account-question-outline" title={t('team.notFound')} />
        )}
      </Screen>
    );
  }
  return <MemberForm key={member.data.id} existing={member.data} />;
}

/** Admins see every role; a manager adding people picks from the roles already in use, never ADMIN. */
function useRoleChoices(): RoleSummary[] {
  const user = useAuth((s) => s.user);
  const roles = useRoles();
  const team = useTeam();
  if (isAdmin(user)) return roles.data ?? [];
  return rolesFromTeam(team.data ?? []).filter((r) => r.name !== 'ADMIN');
}

function MemberForm({ existing }: { existing: TeamUserDetail | null }) {
  const { t } = useTranslation();
  const user = useAuth((s) => s.user);
  const roles = useRoleChoices();
  const add = useAddMember();
  const isMe = existing?.id === user?.id;
  const [name, setName] = useState(existing?.name ?? '');
  const [email, setEmail] = useState(existing?.email ?? '');
  const [phone, setPhone] = useState(existing?.phone ?? '');
  const [password, setPassword] = useState('');
  const [roleId, setRoleId] = useState<string | null>(existing?.role.id ?? null);
  const [status, setStatus] = useState<UserStatus>(existing?.status ?? 'ACTIVE');
  const [address, setAddress] = useState(existing?.employee?.address ?? '');
  const [errors, setErrors] = useState<MemberErrors>({});

  const canSave = can(user, 'USER', existing ? 'UPDATE' : 'CREATE');
  const canRemove = !!existing && !isMe && can(user, 'USER', 'DELETE');
  // Changing your own role or status could lock you out.
  const lockSelf = isMe;
  const showAddress = isAdmin(user) && (!existing || !!existing.employee);
  // A manager can't hand out or take away the owner's role.
  const roleLocked = lockSelf || (!isAdmin(user) && existing?.role.name === 'ADMIN');

  const roleOptions = roles.map((r) => ({ value: r.id, label: t(`team.roleNames.${r.name}`, { defaultValue: r.name }) }));
  if (existing && !roles.some((r) => r.id === existing.role.id)) {
    roleOptions.push({ value: existing.role.id, label: t(`team.roleNames.${existing.role.name}`, { defaultValue: existing.role.name }) });
  }

  return (
    <Screen edges={['top', 'bottom']}>
      <FormHeader kind="close" title={existing ? existing.name : t('team.add')} subtitle={existing?.email} />
      <TextField
        label={t('team.name')}
        value={name}
        onChangeText={setName}
        error={errors.name ? t('form.required') : undefined}
        testID="member-name"
      />
      {!existing && (
        <>
          <TextField
            label={t('team.email')}
            value={email}
            onChangeText={setEmail}
            keyboardType="email-address"
            autoCapitalize="none"
            autoComplete="off"
            hint={t('team.emailHint')}
            error={errors.email ? t('team.emailInvalid') : undefined}
            testID="member-email"
          />
          <TextField
            label={t('team.firstPassword')}
            value={password}
            onChangeText={setPassword}
            secret
            showLabel={t('common.show')}
            hideLabel={t('common.hide')}
            autoComplete="new-password"
            textContentType="newPassword"
            hint={t('team.firstPasswordHint')}
            error={errors.password ? t(`password.errors.${errors.password}`) : undefined}
            testID="member-password"
          />
        </>
      )}
      <TextField
        label={t('money.phoneOptional')}
        value={phone}
        onChangeText={setPhone}
        keyboardType="phone-pad"
        error={errors.phone ? t('money.phoneInvalid') : undefined}
        testID="member-phone"
      />
      {roleLocked && existing ? (
        <Text tone="muted">
          {t('team.roleLabel')}: {t(`team.roleNames.${existing.role.name}`, { defaultValue: existing.role.name })}
          {lockSelf ? ` · ${t('team.cantChangeSelf')}` : ''}
        </Text>
      ) : (
        <>
          <ChoiceChips label={t('team.roleLabel')} value={roleId} onChange={setRoleId} options={roleOptions} testID="member-role" />
          {roleOptions.length === 0 && (
            <Text variant="caption" tone="muted">
              {t('team.noRoles')}
            </Text>
          )}
          {errors.roleId && <Text variant="caption" tone="danger">{t('team.pickRole')}</Text>}
        </>
      )}
      {existing && !lockSelf && (
        <ChoiceChips
          label={t('team.statusLabel')}
          value={status}
          onChange={setStatus}
          options={USER_STATUSES.map((s) => ({ value: s, label: t(`team.status.${s}`) }))}
          testID="member-status"
        />
      )}
      {existing && !lockSelf && status !== 'ACTIVE' && (
        <Text variant="caption" tone="muted">
          {t('team.statusHint')}
        </Text>
      )}
      {showAddress && (
        <TextField label={t('money.addressOptional')} value={address} onChangeText={setAddress} multiline testID="member-address" />
      )}

      {!canSave && <Banner tone="warning" message={t('form.noPermission')} />}
      {existing ? (
        <EditActions
          member={existing}
          canSave={canSave}
          canRemove={canRemove}
          values={{ name, phone, roleId, status, address, password: '', email: existing.email }}
          lockSelf={lockSelf}
          roleLocked={roleLocked}
          onErrors={setErrors}
        />
      ) : (
        <>
          {add.isError && <Banner message={errorMessage(add.error, t)} />}
          <Button
            label={t('team.addButton')}
            icon="check"
            disabled={!canSave}
            loading={add.isPending}
            testID="save-member"
            onPress={() => {
              const found = validateMember({ name, email, phone, password, roleId }, true);
              setErrors(found);
              if (Object.keys(found).length > 0 || !roleId) return;
              add.mutate(
                {
                  name: name.trim(),
                  email: email.trim().toLowerCase(),
                  phone: phone.trim() || undefined,
                  password,
                  roleId,
                  ...(showAddress && address.trim() ? { address: address.trim() } : {}),
                },
                { onSuccess: () => leave('/team') },
              );
            }}
          />
        </>
      )}
    </Screen>
  );
}

type Values = { name: string; email: string; phone: string; password: string; roleId: string | null; status: UserStatus; address: string };

function EditActions({
  member,
  canSave,
  canRemove,
  values,
  lockSelf,
  roleLocked,
  onErrors,
}: {
  member: TeamUserDetail;
  canSave: boolean;
  canRemove: boolean;
  values: Values;
  lockSelf: boolean;
  roleLocked: boolean;
  onErrors: (e: MemberErrors) => void;
}) {
  const { t } = useTranslation();
  const plan = usePlan();
  const team = useTeam();
  const update = useUpdateMember(member);
  const remove = useRemoveMember(member.id);
  // Switching someone back on takes a seat on the plan, like adding them.
  const reactivating = member.status !== 'ACTIVE' && values.status === 'ACTIVE';
  const noSeat = reactivating && !canAddPerson(plan, team.data ?? []);

  function save() {
    const found = validateMember(values, false);
    onErrors(found);
    if (Object.keys(found).length > 0 || noSeat) return;
    update.mutate(
      {
        name: values.name.trim(),
        phone: values.phone.trim(),
        ...(roleLocked || !values.roleId ? {} : { roleId: values.roleId }),
        ...(lockSelf ? {} : { status: values.status }),
        address: values.address.trim(),
      },
      { onSuccess: () => leave('/team') },
    );
  }

  async function onRemove() {
    const ok = await confirm(t('team.removeConfirm', { name: member.name }), t('team.remove'), t('common.cancel'));
    if (ok) remove.mutate(undefined, { onSuccess: () => leave('/team') });
  }

  return (
    <>
      {noSeat && <Banner tone="warning" message={t('team.reactivateLimit')} />}
      {update.isError && <Banner message={errorMessage(update.error, t)} />}
      <Button label={t('form.saveChanges')} icon="check" onPress={save} loading={update.isPending} disabled={!canSave} testID="save-member" />
      {canRemove && (
        <>
          {remove.isError && <Banner message={errorMessage(remove.error, t)} />}
          <Text variant="caption" tone="muted">
            {t('team.removeHint')}
          </Text>
          <Button
            variant="danger"
            icon="account-remove-outline"
            label={t('team.remove')}
            onPress={() => void onRemove()}
            loading={remove.isPending}
            testID="remove-member"
          />
        </>
      )}
    </>
  );
}
