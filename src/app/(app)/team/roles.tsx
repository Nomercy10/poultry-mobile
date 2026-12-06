import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator } from 'react-native';

import { Banner } from '@/components/ui/banner';
import { Button } from '@/components/ui/button';
import { FormHeader } from '@/components/ui/form-header';
import { ListRow } from '@/components/ui/list-row';
import { Screen } from '@/components/ui/screen';
import { Section } from '@/components/ui/section';
import { Text } from '@/components/ui/text';
import { useRoles } from '@/features/team/api';
import { isAdminRole } from '@/features/team/model';
import { errorMessage } from '@/lib/api/messages';
import { useTheme } from '@/theme/use-theme';

/** What each role may do. Owner only (the server's /roles is ADMIN-only). */
export default function RolesScreen() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const roles = useRoles();

  return (
    <Screen edges={['top', 'bottom']} refreshing={roles.isRefetching} onRefresh={() => void roles.refetch()}>
      <FormHeader title={t('more.roles')} />
      <Text tone="muted">{t('roles.intro')}</Text>
      <Button label={t('roles.add')} icon="shield-plus-outline" onPress={() => router.push('/team/role')} testID="add-role" />
      {roles.isError && <Banner message={errorMessage(roles.error, t)} actionLabel={t('common.retry')} onAction={() => void roles.refetch()} />}
      {roles.isPending ? (
        <ActivityIndicator color={colors.primary} />
      ) : (
        <Section>
          {(roles.data ?? []).map((role) => {
            const people = role._count?.users ?? 0;
            const perms = role.rolePermissions.length;
            return (
              <ListRow
                key={role.id}
                icon={isAdminRole(role) ? 'shield-crown-outline' : 'shield-account-outline'}
                title={t(`team.roleNames.${role.name}`, { defaultValue: role.name })}
                subtitle={[
                  t('roles.people', { count: people }),
                  isAdminRole(role) ? t('roles.everything') : t('roles.permissions', { count: perms }),
                ].join(' · ')}
                badge={role.isSystem ? t('roles.builtIn') : undefined}
                onPress={() => router.push({ pathname: '/team/role', params: { id: role.id } })}
                testID={`role-${role.name}`}
              />
            );
          })}
        </Section>
      )}
    </Screen>
  );
}
