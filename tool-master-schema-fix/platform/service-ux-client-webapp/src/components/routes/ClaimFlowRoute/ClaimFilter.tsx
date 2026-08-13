import { useCallback, useEffect, useState } from 'react'
import { getExceptionMessage } from '@/library-common-resources/errors/exceptions'
import { isDefined } from '@/library-common-resources/utils/predicates'
import { BasicPicker, Skeleton } from '@/service-design-system'
import type { ClaimTermsFilter } from '@/src/components/routes/ClaimFlowRoute/types'
import { useEnvironment } from '@/src/hooks/useStores'
import { useToast } from '@/src/hooks/useToast'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import { getDebugLogger } from '@/src/libs/logger'

const TRANS_BASE = 'routes.claimFlow.1.filters' as const

export interface StaticFilterOption {
  label: string
  value: string
  /**
   * Additional raw API values that this static option supersedes. Any dynamic
   * option whose value appears here will be filtered out so the static option
   * acts as the sole representative entry.
   * E.g. the backend returns '(unknown)' for missing CARC codes, but the
   * static option uses '' as its canonical filter value — so '(unknown)'
   * should be listed as an alias to prevent it appearing as a duplicate.
   */
  aliasValues?: string[]
}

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
   * Translation key prefix for this filter (e.g., 'routes.claimFlow.1.filters.patientName')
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
  testIdKey?: string
  /**
   * Optional static options that are always shown at the top of the picker,
   * regardless of the current search term. Useful for special sentinel values
   * like the "no CARC code" entry.
   */
  staticOptions?: StaticFilterOption[]
  /**
   * Whether the filter is in a loading state. Shows a skeleton instead of the control.
   */
  isLoading?: boolean
}

export const ClaimFilter = ({
  searchField,
  selectedIds,
  onChange,
  translationKeyPrefix,
  isVisible,
  organizationIds,
  renderLabel,
  testIdKey,
  staticOptions,
  isLoading
}: ClaimFilterProps) => {
  const { t, tPlural } = useTypedI18n()
  const { claimsV1RestService } = useEnvironment()
  const { toast } = useToast()
  const logger = getDebugLogger()

  // State to store fetched label when options haven't loaded yet
  const [fetchedLabel, setFetchedLabel] = useState<string | null>(null)

  // Cache all options we fetch from the server (value -> label mapping).
  // Pre-seeded with static options so their labels are immediately available
  // without waiting for the first searchOptions call (e.g. when the filter
  // mounts with a pre-selected static value like the unknown-denial-code entry).
  const [optionsCache, setOptionsCache] = useState<Map<string, string>>(() => {
    const seed = new Map<string, string>()
    staticOptions?.forEach(o => seed.set(o.value, o.label))
    return seed
  })

  // Create the search function for this specific field
  const searchOptions = useCallback(
    async (searchTerm: string) => {
      try {
        const response = await claimsV1RestService.getFilterOptions({
          field: searchField,
          search: searchTerm,
          organizationIds,
          limit: 50
        })
        const dynamicOptions = response.options.map((option: string) => ({
          label: renderLabel ? renderLabel(option) : option,
          value: option
        }))

        // Filter out values that are already represented by a static option
        const staticValues = new Set([
          ...(staticOptions?.map(o => o.value) ?? []),
          ...(staticOptions?.flatMap(o => o.aliasValues ?? []) ?? [])
        ])
        const filteredOptions = dynamicOptions.filter(
          o => !staticValues.has(o.value)
        )

        // Static options (e.g. "no CARC code") always appear at the top; they
        // are filtered from the dynamic list above to prevent duplication.
        const allOptions = [...(staticOptions ?? []), ...filteredOptions]

        // Update cache with new options
        setOptionsCache(prevCache => {
          const newCache = new Map(prevCache)
          allOptions.forEach(option => {
            newCache.set(option.value, option.label)
          })
          return newCache
        })

        return allOptions
      } catch (error) {
        logger.error(
          `[ClaimFilter] Error fetching ${searchField} options:`,
          error
        )
        return []
      }
    },
    [
      claimsV1RestService,
      searchField,
      organizationIds,
      logger,
      renderLabel,
      staticOptions
    ]
  )

  // Fetch label for the first selected item if options haven't loaded yet
  useEffect(() => {
    const fetchLabelForSelectedItem = async () => {
      if (selectedIds.length !== 1) {
        // Reset fetched label when conditions no longer apply
        setFetchedLabel(null)
        return
      }

      const selectedValue = selectedIds[0]

      // Client-side label: renderLabel can resolve it without a server call
      if (renderLabel) {
        setFetchedLabel(renderLabel(selectedValue))
        return
      }

      // Static option: already known upfront — no network round-trip needed
      const staticMatch = staticOptions?.find(o => o.value === selectedValue)
      if (staticMatch) {
        setFetchedLabel(staticMatch.label)
        return
      }

      // Otherwise fetch from server
      try {
        const options = await searchOptions(selectedValue)
        const matchingOption = options.find(o => o.value === selectedValue)
        if (matchingOption) {
          setFetchedLabel(matchingOption.label)
        }
      } catch (error) {
        logger.error(
          `[ClaimFilter] Error fetching label for selected item:`,
          error
        )
        toast({
          title: t(`${TRANS_BASE}.fetchLabelError.title`),
          description: getExceptionMessage(
            error,
            t(`${TRANS_BASE}.fetchLabelError.description`)
          ),
          variant: 'destructive'
        })
      }
    }

    fetchLabelForSelectedItem()
  }, [selectedIds, renderLabel, staticOptions, searchOptions, logger])

  if (!isVisible) {
    return null
  }

  if (isLoading) {
    return <Skeleton className="h-8 w-24 rounded-full" />
  }

  return (
    <BasicPicker
      isHighlighted={selectedIds.length > 0}
      size="sm"
      options={searchOptions}
      optionKey="value"
      optionLabel="label"
      triggerLabelMaxWidth="80px"
      placeholder={t(`${TRANS_BASE}.${translationKeyPrefix}.placeholder`)}
      aria-label={t(`${TRANS_BASE}.${translationKeyPrefix}.placeholder`)}
      testIdKey={testIdKey ?? searchField}
      selectedCountLabel={count =>
        t(`${TRANS_BASE}.${translationKeyPrefix}.selectedCountLabel`, { count })
      }
      totalCountLabel={count =>
        tPlural(`${TRANS_BASE}.${translationKeyPrefix}.totalCountLabel`, {
          count
        })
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
          `${TRANS_BASE}.${translationKeyPrefix}.activeFilterLabel`,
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
