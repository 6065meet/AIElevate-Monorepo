import { useCallback, useEffect, useState } from 'react'
import { isDefined } from '@/library-common-resources/utils/predicates'
import { BasicPicker } from '@/service-design-system'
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
  /**
   * Optional unique test key for the filter
   */
  testKey?: string
}

export const ClaimFilter = ({
  searchField,
  selectedIds,
  onChange,
  translationKeyPrefix,
  isVisible,
  organizationIds,
  renderLabel,
  testKey
}: ClaimFilterProps) => {
  const { t, tPlural } = useTypedI18n()
  const { claimsRestService } = useEnvironment()
  const logger = getDebugLogger()

  // State to store fetched label when options haven't loaded yet
  const [fetchedLabel, setFetchedLabel] = useState<string | null>(null)

  // Cache all options we fetch from the server (value -> label mapping)
  const [optionsCache, setOptionsCache] = useState<Map<string, string>>(
    new Map()
  )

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
        const options = response.options.map((option: string) => ({
          label: renderLabel ? renderLabel(option) : option,
          value: option
        }))

        // Update cache with new options
        setOptionsCache(prevCache => {
          const newCache = new Map(prevCache)
          options.forEach(option => {
            newCache.set(option.value, option.label)
          })
          return newCache
        })

        return options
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

  // Fetch label for the first selected item if options haven't loaded yet
  useEffect(() => {
    const fetchLabelForSelectedItem = async () => {
      // Only fetch if we have exactly one selected item and no renderLabel function
      // (renderLabel means the label is client-side, not from server)
      if (selectedIds.length === 1 && !renderLabel) {
        try {
          // Use searchOptions to fetch the specific item
          const options = await searchOptions(selectedIds[0])
          // Find the matching option by value
          const matchingOption = options.find(
            option => option.value === selectedIds[0]
          )
          if (matchingOption) {
            setFetchedLabel(matchingOption.label)
          }
        } catch (error) {
          logger.error(
            `[ClaimFilter] Error fetching label for selected item:`,
            error
          )
        }
      } else {
        // Reset fetched label when conditions no longer apply
        setFetchedLabel(null)
      }
    }

    fetchLabelForSelectedItem()
  }, [selectedIds, renderLabel, searchOptions, logger, searchField])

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
      aria-label={t(
        `routes.claimFlow.filters.${translationKeyPrefix}.placeholder`
      )}
      testId="claim-flow-filter"
      testIdKey={testKey || searchField}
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
      renderTriggerLabel={({ selectedItems, totalSelected }) => {
        // Determine the label to show for the first selected item
        let firstLabel = ''

        if (selectedIds.length === 0) {
          firstLabel = ''
        } else if (isDefined(renderLabel)) {
          // Client-side label rendering
          firstLabel = renderLabel(selectedIds[0])
        } else if (isDefined(selectedItems[0]?.label)) {
          // Options have loaded, use the label from selectedItems
          firstLabel = selectedItems[0].label
        } else {
          const cachedLabel = optionsCache.get(selectedIds[0])
          if (isDefined(cachedLabel)) {
            // Use cached label if available
            firstLabel = cachedLabel
          } else if (totalSelected === 0 && fetchedLabel) {
            // Options haven't loaded yet (totalSelected === 0), but we fetched the label
            firstLabel = fetchedLabel
          } else {
            // Fallback to the raw ID if nothing else is available
            firstLabel = selectedIds[0]
          }
        }

        return tPlural(
          `routes.claimFlow.filters.${translationKeyPrefix}.activeFilterLabel`,
          {
            count: selectedIds.length,
            first: firstLabel
          }
        )
      }}
      selectedIds={selectedIds}
      onChange={selectedItems => {
        onChange(selectedItems.map(item => item.value))
      }}
    />
  )
}
