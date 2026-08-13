import { observer } from 'mobx-react-lite'
import { TestSelectors } from '@/library-common-resources/testing'
import { BasicPicker } from '@/service-design-system'
import { useStores } from '@/src/hooks/useStores'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import { handleChange } from './OrganizationPicker.handlers'

export const OrganizationPicker = observer(() => {
  const { t } = useTypedI18n()
  const { organizationsStore } = useStores()

  if (
    organizationsStore.hasOrganizationLoadCompleted &&
    !organizationsStore.hasOrganizations
  ) {
    return null
  }

  return (
    <div
      className="organization-picker-wrapper"
      data-testid={TestSelectors.webapp.OrganizationPickerSelectors.wrapper}
    >
      <BasicPicker
        isLoading={!organizationsStore.hasOrganizationLoadCompleted}
        className="organization-picker print:hidden"
        options={organizationsStore.allOrganizations ?? []}
        optionKey="id"
        optionLabel="name"
        placeholder={
          organizationsStore.hasOrganizationLoadCompleted
            ? t('organizationPicker.buttonLabel')
            : t('organizationPicker.loadingLabel')
        }
        showAllLabel={
          organizationsStore.hasOrganizationLoadCompleted
            ? t('organizationPicker.showAllLabel')
            : t('organizationPicker.loadingLabel')
        }
        selectedIds={organizationsStore.ids ?? []}
        onChange={handleChange(organizationsStore)}
        triggerMinWidthMenuOpen="384px"
        isDisabled={organizationsStore.isLoading}
        testIdKey={
          TestSelectors.webapp.OrganizationPickerSelectors.testIdKeys
            .basicPicker
        }
      />
    </div>
  )
})
