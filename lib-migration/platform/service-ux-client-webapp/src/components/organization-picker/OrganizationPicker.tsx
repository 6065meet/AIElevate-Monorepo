import { BasicPicker } from '@ailevate/design-system'
import { observer } from 'mobx-react-lite'
import { useStores } from '@/src/hooks/useStores'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'

export const OrganizationPicker = observer(() => {
  const { t, tPlural } = useTypedI18n()
  const { organizationFilterStore } = useStores()

  // Don't render if loading, error, or no data
  if (organizationFilterStore.isOrganizationsDataLoading) {
    return null
  }

  // Convert organizations to the format expected by BasicPicker
  const organizationOptions =
    organizationFilterStore.allOrganizations?.map(organization => ({
      id: organization.id || '',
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
    if (isClearing && organizationFilterStore.isOrganizationsDataLoading) {
      console.log(
        '🚫 OrganizationPicker: Ignoring selection clearing during data operations'
      )
      return
    }

    // Allow clearing only if it's a substantial change (user likely deselected items)
    // or if no organizations are available (legitimate empty state)
    const availableOptions = organizationOptions.length
    if (
      isClearing &&
      availableOptions > 0 &&
      currentIds.length > newIds.length + 2
    ) {
      // If we're losing more than 2 selections at once with available options, it's likely a lifecycle issue
      console.log(
        '🚫 OrganizationPicker: Ignoring bulk selection clearing (likely lifecycle issue)'
      )
      return
    }

    organizationFilterStore.setIds(newIds)
  }
  return (
    <div
      className="organization-picker-wrapper"
      data-testid="organization-picker-wrapper"
    >
      <BasicPicker
        className="organization-picker print:hidden"
        options={organizationOptions}
        optionKey="id"
        optionLabel="name"
        placeholder={t('organizationPicker.buttonLabel')}
        selectedCountLabel={count =>
          t('organizationPicker.selectedCountLabel', { count })
        }
        totalCountLabel={count =>
          tPlural('organizationPicker.totalCountLabel', { count })
        }
        selectedIds={organizationFilterStore.ids || []}
        onChange={handleChange}
        triggerMinWidthMenuOpen="384px"
      />
    </div>
  )
})
