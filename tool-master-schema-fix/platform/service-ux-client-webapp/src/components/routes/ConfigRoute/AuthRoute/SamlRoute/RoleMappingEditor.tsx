import { observer } from 'mobx-react-lite'
import { GroupBasedRoleAssignments } from '@/src/components/ui/GroupBasedRoleAssignments/GroupBasedRoleAssignments'
import { useStores } from '@/src/hooks/useStores'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'

export const RoleMappingEditor = observer(function RoleMappingEditor() {
  const { t } = useTypedI18n()
  const { samlConfigurationStore: store } = useStores()

  return (
    <GroupBasedRoleAssignments
      profiles={store.profiles}
      onAddProfile={() => store.addProfile()}
      onUpdateProfile={(index, updates) => store.updateProfile(index, updates)}
      onRemoveProfile={index => store.removeProfile(index)}
      labels={{
        sectionTitle: t('routes.config.saml.defaultRoleMapping'),
        sectionDescription: t(
          'routes.config.saml.defaultRoleMappingDescription'
        ),
        groupNameHeader: t('routes.config.saml.groupName'),
        roleHeader: t('routes.config.saml.role'),
        groupNamePlaceholder: t('routes.config.saml.groupNamePlaceholder'),
        rolePlaceholder: t('routes.config.saml.rolePlaceholder'),
        addButton: t('routes.config.saml.addGroup'),
        removeAriaLabel: t('routes.config.saml.removeRole'),
        tableAriaLabel: t('routes.config.saml.defaultRoleMapping')
      }}
    />
  )
})
