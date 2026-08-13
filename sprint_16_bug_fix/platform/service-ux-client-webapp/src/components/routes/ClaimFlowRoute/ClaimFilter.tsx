import { BasicPicker } from '@ailevate/design-system'
import { useCallback } from 'react'
import type { ClaimTermsFilter } from '@/src/components/routes/ClaimFlowRoute/types'
import { useEnvironment } from '@/src/hooks/useStores'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import { getDebugLogger } from '@/src/libs/logger'

interface ClaimFilterProps {
  /**
   * Field name to use for API search (e.g., 'patientName', 'id', 'payer')
   */
  searchField: ClaimTermsFilter
  /**
   * Currently selected values
   */
  selectedIds: string[]
  /**
   * Callback when selection changes
   */
  onChange: (selectedIds: string[]) => void
  /**
   * Translation key prefix for this filter (e.g., 'routes.claimFlow.filters.patientName')
   */
  translationKeyPrefix: ClaimTermsFilter
  /**
   * Whether this filter should be shown
   */
  isVisible: boolean
  /**
   * Organization IDs for filtering
   */
  organizationIds: string[]
  /**
   * Optional function to render custom labels for options
   * If not provided, the raw option value will be used as the label
   */
  renderLabel?: (value: string) => string
}

export const ClaimFilter = ({
  searchField,
  selectedIds,
  onChange,
  translationKeyPrefix,
  isVisible,
  organizationIds,
  renderLabel
}: ClaimFilterProps) => {
  const { t, tPlural } = useTypedI18n()
  const { claimsRestService } = useEnvironment()
  const logger = getDebugLogger()

  // Create the search function for this specific field
  const searchOptions = useCallback(
    async (searchTerm: string) => {
      try {
        const response = await claimsRestService.getFilterOptions({
          field: searchField,
          search: searchTerm,
          organizationIds,
          limit: 50
        })
        return response.options.map((option: string) => ({
          label: renderLabel ? renderLabel(option) : option,
          value: option
        }))
      } catch (error) {
        logger.error(
          `[ClaimFilter] Error fetching ${searchField} options:`,
          error
        )
        return []
      }
    },
    [claimsRestService, searchField, organizationIds, logger, renderLabel]
  )

  if (!isVisible) {
    return null
  }

  return (
    <BasicPicker
      isHighlighted={selectedIds.length > 0}
      size="sm"
      options={searchOptions}
      optionKey="value"
      optionLabel="label"
      triggerLabelMaxWidth="80px"
      placeholder={t(
        `routes.claimFlow.filters.${translationKeyPrefix}.placeholder`
      )}
      selectedCountLabel={count =>
        t(
          `routes.claimFlow.filters.${translationKeyPrefix}.selectedCountLabel`,
          { count }
        )
      }
      totalCountLabel={count =>
        tPlural(
          `routes.claimFlow.filters.${translationKeyPrefix}.totalCountLabel`,
          {
            count
          }
        )
      }
      renderTriggerLabel={({ selectedItems, totalSelected }) =>
        tPlural(
          `routes.claimFlow.filters.${translationKeyPrefix}.activeFilterLabel`,
          {
            count: totalSelected,
            first:
              renderLabel && selectedItems[0]?.value
                ? renderLabel(selectedItems[0].value)
                : selectedItems[0]?.label || ''
          }
        )
      }
      selectedIds={selectedIds}
      onChange={selectedItems => {
        onChange(selectedItems.map(item => item.value))
      }}
    />
  )
}
