import { observer } from 'mobx-react-lite'
import { TestSelectors } from '@/library-common-resources/testing'
import { BasicPicker } from '@/service-design-system'
import { useStores } from '@/src/hooks/useStores'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'

export const OrganizationPicker = observer(() => {
  const { t, tPlural } = useTypedI18n()
  const { organizationFilterStore } = useStores()

  // Don't render if organization load has not completed yet
  if (organizationFilterStore.hasOrganizationLoadCompleted === false) {
    return null
  }

  // Convert organizations to the format expected by BasicPicker
  const organizationOptions =
    organizationFilterStore.allOrganizations?.map(organization => ({
      id: organization.id,
      name: organization.name
    })) || []

  // Don't render if there are no organization options
  if (organizationOptions.length === 0) {
    return null
  }

  // Create the handler for changes
  const handleChange = (selectedItems: { id: string; name: string }[]) => {
    const newIds = selectedItems.map(item => item.id)

    // Check if we're trying to clear selections while we have valid current selections
    const currentIds = organizationFilterStore.ids || []
    const isClearing = newIds.length === 0 && currentIds.length > 0

    // Don't clear selections if we're currently loading data or refetching
    // This prevents design system component from clearing during lifecycle events
    if (isClearing && organizationFilterStore.isLoading) {
      console.log(
        '🚫 OrganizationPicker: Ignoring selection clearing during data operations'
      )
      return
    }

    organizationFilterStore.setIds(newIds)
  }
  return (
    <div
      className="organization-picker-wrapper"
      data-testid={TestSelectors.webapp.OrganizationPickerSelectors.wrapper}
    >
      <BasicPicker
        className="organization-picker print:hidden"
        options={organizationOptions}
        optionKey="id"
        optionLabel="name"
        placeholder={t('organizationPicker.buttonLabel')}
        showAllLabel={t('organizationPicker.showAllLabel')}
        selectedIds={organizationFilterStore.ids || []}
        onChange={handleChange}
        triggerMinWidthMenuOpen="384px"
        isDisabled={organizationFilterStore.isLoading}
        testIdKey={
          TestSelectors.webapp.OrganizationPickerSelectors.testIdKeys
            .basicPicker
        }
      />
    </div>
  )
})
