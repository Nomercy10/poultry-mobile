import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { Banner } from '@/components/ui/banner';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { FormHeader } from '@/components/ui/form-header';
import { ListRow } from '@/components/ui/list-row';
import { Screen } from '@/components/ui/screen';
import { Section } from '@/components/ui/section';
import { Text } from '@/components/ui/text';
import { can, isAdmin } from '@/features/auth/permissions';
import { usePlan } from '@/features/plans/use-plan';
import { useTeam } from '@/features/team/api';
import { inviteContact, type PendingInvite, useInvites, useRevokeInvite } from '@/features/team/invites';
import { canAddPerson, countedPeople, type TeamUser } from '@/features/team/model';
import { errorMessage } from '@/lib/api/messages';
import { confirm } from '@/lib/confirm';
import { formatDay, relativeDay } from '@/lib/dates';
import { useAuth } from '@/store/auth';
import { useTheme } from '@/theme/use-theme';

/** Everyone with a login: the owner, managers and workers. */
export default function TeamScreen() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const user = useAuth((s) => s.user);
  const plan = usePlan();
  const team = useTeam();
  const people = team.data ?? [];
  const active = people.filter((p) => p.status === 'ACTIVE');
  const others = people.filter((p) => p.status !== 'ACTIVE');
  const invites = useInvites();
  const pending = invites.data ?? [];
  // Pending invites hold places on the plan, as the server counts them.
  const roomLeft = canAddPerson(plan, people, pending.length);
  const limit = plan.limits.people;

  return (
    <Screen edges={['top', 'bottom']} refreshing={team.isRefetching} onRefresh={() => void team.refetch()}>
      <FormHeader
        title={t('team.title')}
        subtitle={
          team.data && Number.isFinite(limit) ? t('team.usage', { count: countedPeople(people) + pending.length, limit }) : undefined
        }
      />
      {can(user, 'USER', 'CREATE') && (
        <View style={styles.add}>
          <Button
            label={t('invite.inviteButton')}
            icon="send-outline"
            onPress={() => router.push('/team/invite')}
            disabled={!team.data || !roomLeft}
            testID="invite-member"
          />
          <Button
            variant="secondary"
            label={t('team.add')}
            icon="account-plus-outline"
            onPress={() => router.push('/team/member')}
            disabled={!team.data || !roomLeft}
            testID="add-member"
          />
          <Text variant="caption" tone="muted">
            {t('invite.addHint')}
          </Text>
          {team.data && !roomLeft && (
            <>
              <Text variant="caption" tone="muted">
                {t('team.limitReached', { count: limit, plan: t(`plans.${plan.id}`) })}
              </Text>
              <Button variant="ghost" compact label={t('team.seePlans')} onPress={() => router.push('/plans')} />
            </>
          )}
        </View>
      )}
      {isAdmin(user) && (
        <ListRow
          icon="shield-account-outline"
          title={t('more.roles')}
          subtitle={t('team.rolesHint')}
          onPress={() => router.push('/team/roles')}
          testID="open-roles"
        />
      )}
      {team.isError && <Banner message={errorMessage(team.error, t)} actionLabel={t('common.retry')} onAction={() => void team.refetch()} />}
      {team.isPending ? (
        <ActivityIndicator color={colors.primary} />
      ) : people.length === 0 && !team.isError ? (
        <EmptyState icon="account-group-outline" title={t('team.empty')} />
      ) : (
        <>
          {pending.length > 0 && (
            <Section title={t('invite.pending')}>
              {pending.map((i) => (
                <InviteRow key={i.id} invite={i} canCancel={can(user, 'USER', 'CREATE')} />
              ))}
            </Section>
          )}
          {active.length > 0 && (
            <Section title={t('team.active')}>
              {active.map((p) => (
                <MemberRow key={p.id} person={p} isMe={p.id === user?.id} />
              ))}
            </Section>
          )}
          {others.length > 0 && (
            <Section title={t('team.notActive')}>
              {others.map((p) => (
                <MemberRow key={p.id} person={p} isMe={p.id === user?.id} />
              ))}
            </Section>
          )}
        </>
      )}
    </Screen>
  );
}

function MemberRow({ person, isMe }: { person: TeamUser; isMe: boolean }) {
  const { t } = useTranslation();
  const seen = person.lastLoginAt
    ? (() => {
        const day = relativeDay(person.lastLoginAt);
        return t('team.lastSeen', { when: day ? t(`common.${day}`) : formatDay(person.lastLoginAt) });
      })()
    : t('team.neverSignedIn');
  return (
    <ListRow
      icon={person.status === 'ACTIVE' ? 'account-outline' : 'account-off-outline'}
      title={isMe ? t('team.you', { name: person.name }) : person.name}
      subtitle={`${person.email} · ${seen}`}
      badge={t(`team.roleNames.${person.role.name}`, { defaultValue: person.role.name })}
      badgeTone={person.role.name === 'ADMIN' ? 'primary' : 'neutral'}
      onPress={() => router.push({ pathname: '/team/member', params: { id: person.id } })}
      testID={`member-${person.id}`}
    />
  );
}

function InviteRow({ invite, canCancel }: { invite: PendingInvite; canCancel: boolean }) {
  const { t } = useTranslation();
  const revoke = useRevokeInvite();
  const who = inviteContact(invite);
  return (
    <ListRow
      icon="email-fast-outline"
      title={who}
      subtitle={t('invite.expires', { date: formatDay(invite.expiresAt) })}
      badge={t(`team.roleNames.${invite.role.name}`, { defaultValue: invite.role.name })}
      onPress={
        canCancel && !revoke.isPending
          ? () =>
              void confirm(t('invite.cancelConfirm', { who }), t('invite.cancel'), t('common.cancel')).then(
                (yes) => yes && revoke.mutate(invite.id),
              )
          : undefined
      }
      testID={`invite-${invite.id}`}
    />
  );
}

const styles = StyleSheet.create({
  add: { gap: 4 },
});
