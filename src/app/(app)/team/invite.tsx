import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Share, StyleSheet, View } from 'react-native';

import { Banner } from '@/components/ui/banner';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ChoiceChips } from '@/components/ui/choice-chips';
import { FormHeader } from '@/components/ui/form-header';
import { Screen } from '@/components/ui/screen';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { Text } from '@/components/ui/text';
import { TextField } from '@/components/ui/text-field';
import { isAdmin } from '@/features/auth/permissions';
import { toE164India } from '@/features/auth/phone';
import { useRoles, useTeam } from '@/features/team/api';
import { type CreatedInvite, inviteMessage, useCreateInvite } from '@/features/team/invites';
import { type RoleSummary, rolesFromTeam } from '@/features/team/model';
import { errorMessage } from '@/lib/api/messages';
import { formatDay } from '@/lib/dates';
import { leave } from '@/lib/navigation';
import { useAuth } from '@/store/auth';
import { space } from '@/theme/tokens';

type Channel = 'phone' | 'email';
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Owners see every role; a manager invites to roles already in use, never the owner's. */
function useRoleChoices(): RoleSummary[] {
  const user = useAuth((s) => s.user);
  const roles = useRoles();
  const team = useTeam();
  if (isAdmin(user)) return (roles.data ?? []).filter((r) => r.name !== 'ADMIN');
  return rolesFromTeam(team.data ?? []).filter((r) => r.name !== 'ADMIN');
}

/** Invite someone by phone or email, then share the link (the server doesn't send it). */
export default function InviteScreen() {
  const [created, setCreated] = useState<CreatedInvite | null>(null);
  return created ? <ShareInvite invite={created} /> : <InviteForm onCreated={setCreated} />;
}

function InviteForm({ onCreated }: { onCreated: (invite: CreatedInvite) => void }) {
  const { t } = useTranslation();
  const roles = useRoleChoices();
  const create = useCreateInvite();
  const [channel, setChannel] = useState<Channel>('phone');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [roleId, setRoleId] = useState<string | null>(null);
  const [errors, setErrors] = useState<{ contact?: string; role?: boolean }>({});

  function submit() {
    const e164 = channel === 'phone' ? toE164India(phone) : null;
    const found = {
      contact: channel === 'phone' ? (e164 ? undefined : t('auth.phoneInvalid')) : EMAIL.test(email.trim()) ? undefined : t('auth.emailInvalid'),
      role: !roleId,
    };
    setErrors(found);
    if (found.contact || found.role || !roleId) return;
    create.mutate(channel === 'phone' ? { phone: e164!, roleId } : { email: email.trim().toLowerCase(), roleId }, { onSuccess: onCreated });
  }

  return (
    <Screen edges={['top', 'bottom']}>
      <FormHeader kind="close" title={t('invite.newTitle')} subtitle={t('invite.newSubtitle')} />
      <SegmentedControl
        value={channel}
        onChange={setChannel}
        options={[
          { value: 'phone', label: t('auth.phone') },
          { value: 'email', label: t('auth.email') },
        ]}
      />
      {channel === 'phone' ? (
        <TextField
          label={t('auth.phone')}
          value={phone}
          onChangeText={setPhone}
          keyboardType="phone-pad"
          placeholder={t('auth.phonePlaceholder')}
          error={errors.contact}
          testID="invite-phone"
        />
      ) : (
        <TextField
          label={t('auth.email')}
          value={email}
          onChangeText={setEmail}
          keyboardType="email-address"
          autoCapitalize="none"
          autoComplete="off"
          placeholder={t('auth.emailPlaceholder')}
          error={errors.contact}
          testID="invite-email"
        />
      )}
      <ChoiceChips
        label={t('team.roleLabel')}
        value={roleId}
        onChange={setRoleId}
        options={roles.map((r) => ({ value: r.id, label: t(`team.roleNames.${r.name}`, { defaultValue: r.name }) }))}
        testID="invite-role"
      />
      {errors.role && <Text variant="caption" tone="danger">{t('team.pickRole')}</Text>}
      {create.isError && <Banner message={errorMessage(create.error, t)} />}
      <Button label={t('invite.create')} icon="send-outline" loading={create.isPending} onPress={submit} testID="invite-create" />
    </Screen>
  );
}

function ShareInvite({ invite }: { invite: CreatedInvite }) {
  const { t } = useTranslation();
  const farm = useAuth((s) => s.user?.organization?.name) ?? '';
  const message = inviteMessage(t, farm, invite);
  const role = t(`team.roleNames.${invite.role.name}`, { defaultValue: invite.role.name });

  return (
    <Screen edges={['top', 'bottom']} contentStyle={styles.content}>
      <FormHeader kind="close" title={t('invite.readyTitle')} subtitle={t('invite.readySubtitle', { who: invite.phone ?? invite.email, role })} />
      <Card>
        <View style={styles.card}>
          <Text selectable>{message}</Text>
          <Text variant="caption" tone="muted">
            {t('invite.expires', { date: formatDay(invite.expiresAt) })}
          </Text>
        </View>
      </Card>
      <Button label={t('invite.share')} icon="share-variant" onPress={() => void Share.share({ message })} testID="invite-share" />
      <Text variant="caption" tone="muted">
        {t('invite.onceOnly')}
      </Text>
      <Button variant="ghost" label={t('invite.done')} onPress={() => leave('/team')} testID="invite-done" />
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { gap: space.lg },
  card: { gap: space.sm },
});
