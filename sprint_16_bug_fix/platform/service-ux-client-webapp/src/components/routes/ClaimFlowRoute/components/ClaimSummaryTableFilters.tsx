import {
  BasicDateRangePicker,
  Button,
  Popover,
  PopoverDialog,
  PopoverTrigger,
  type StandardRangeId,
  TextField
} from '@ailevate/design-system'
import type { CalendarDate } from '@internationalized/date'
import type { RangeValue } from '@react-types/shared'
import { PlusIcon } from 'lucide-react'
import { observer } from 'mobx-react-lite'
import { useCallback, useMemo } from 'react'
import { ClaimDomain } from '@/library-common-resources/validators/domains/Claim'
import { useStores } from '@/src/hooks/useStores'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import { getTranslatedRanges } from '@/src/libs/helpers/dates'
import { getDebugLogger } from '@/src/libs/logger'
import { DEFAULT_COLUMN_ORDER } from '@/src/stores/ClaimFlowStore'
import { ClaimFilter } from '../ClaimFilter'
import { FilterToggleCheckbox } from '../FilterToggleCheckbox'
import {
  FILTER_CONFIGS,
  getFiltersSortedByColumnOrder,
  SPECIAL_FILTERS
} from '../filterConfigs'
import { PotentialRevenueFilter } from './PotentialRevenueFilter'

interface ClaimSummaryTableFiltersProps {
  organizationIds: string[]
  onSearchChange: (value: string) => void
}

export const ClaimSummaryTableFilters = observer(
  ({ organizationIds, onSearchChange }: ClaimSummaryTableFiltersProps) => {
    const { t, i18nHelpers } = useTypedI18n()
    const { claimFlowStore } = useStores()
    const debugLogger = getDebugLogger()

    // Helper function to render claim status labels with translations
    const renderClaimStatusLabel = useCallback(
      (status: string) => {
        // we have to validate this status is one of the known statuses
        const validStatus = ClaimDomain.typeguards.ensureClaimStatus(status)
        if (!validStatus) {
          debugLogger.warn(
            `Invalid claim status encountered in filter: ${status}`
          )
          return status // fallback to raw value if invalid
        }
        return t(`routes.claimFlow.claimStatus.${validStatus}`)
      },
      [t]
    )

    // Filter constants and helpers
    const ALLOW_FILTER_OF_HIDDEN_COLUMNS = false

    // Compute filter visibility in a single object to avoid repetitive boolean variables
    const filterCanBeToggled = useMemo(() => {
      const getFilterCanBeToggled = (
        columnKey: keyof typeof claimFlowStore.columnVisibility
      ) =>
        ALLOW_FILTER_OF_HIDDEN_COLUMNS ||
        claimFlowStore.columnVisibility[columnKey]

      // Create an object with all filter visibility states
      const baseFilters = FILTER_CONFIGS.reduce(
        (acc, config) => {
          acc[config.searchField] = getFilterCanBeToggled(
            config.visibilityProperty as keyof typeof claimFlowStore.columnVisibility
          )
          return acc
        },
        {} as Record<ClaimDomain.ClaimFilterFieldEnum, boolean>
      )

      // Add the lastUpdated filter which is handled separately
      const lastUpdated = getFilterCanBeToggled(
        SPECIAL_FILTERS.lastUpdated
          .visibilityProperty as keyof typeof claimFlowStore.columnVisibility
      )

      // Add the potentialRevenue filter which is handled separately
      const potentialRevenue = getFilterCanBeToggled('potentialAmount')

      return {
        ...baseFilters,
        lastUpdated,
        potentialRevenue
      }
    }, [claimFlowStore.columnVisibility, ALLOW_FILTER_OF_HIDDEN_COLUMNS])

    // Show add/remove filter button if there are any toggleable filters available
    const showAddOrRemoveFilterOptionsButton =
      Object.values(filterCanBeToggled).some(Boolean)

    // Helper function to get filter data for each filter config
    const getFilterData = useCallback(
      (config: (typeof FILTER_CONFIGS)[0]) => {
        const selectedValues: Record<
          ClaimDomain.ClaimFilterFieldEnum,
          string[]
        > = {
          patientName: claimFlowStore.selectedPatientNames,
          id: claimFlowStore.selectedClaimIds,
          patientId: claimFlowStore.selectedPatientIds,
          payer: claimFlowStore.selectedPayers,
          claimStatus: claimFlowStore.selectedClaimStatuses,
          encounterId: claimFlowStore.selectedEncounterIds,
          potentialAmount: [] // Range filter - not used in this context but required by type
        }

        const setterMethods: Record<
          ClaimDomain.ClaimFilterFieldEnum,
          (values: string[]) => void
        > = {
          patientName:
            claimFlowStore.setSelectedPatientNames.bind(claimFlowStore),
          id: claimFlowStore.setSelectedClaimIds.bind(claimFlowStore),
          patientId: claimFlowStore.setSelectedPatientIds.bind(claimFlowStore),
          payer: claimFlowStore.setSelectedPayers.bind(claimFlowStore),
          claimStatus:
            claimFlowStore.setSelectedClaimStatuses.bind(claimFlowStore),
          encounterId:
            claimFlowStore.setSelectedEncounterIds.bind(claimFlowStore),
          potentialAmount: () => {} // Range filter - not used in this context but required by type
        }

        return {
          canBeToggled: filterCanBeToggled[config.searchField] ?? false,
          isCurrentlyShown:
            claimFlowStore.visibleFilters[
              config.visibilityProperty as keyof typeof claimFlowStore.visibleFilters
            ] ?? false,
          selectedIds: selectedValues[config.searchField] ?? [],
          onChange: setterMethods[config.searchField] ?? (() => {})
        }
      },
      [filterCanBeToggled, claimFlowStore]
    )

    // Get filters sorted by column order
    const sortedFilters = useMemo(() => {
      return getFiltersSortedByColumnOrder(DEFAULT_COLUMN_ORDER)
    }, [])

    // Helper function to render individual filters based on their type
    const renderFilter = useCallback(
      (filterConfig: ReturnType<typeof getFiltersSortedByColumnOrder>[0]) => {
        switch (filterConfig.type) {
          case 'potentialRevenue':
            if (
              !filterCanBeToggled.potentialRevenue ||
              !claimFlowStore.visibleFilters.potentialRevenue
            ) {
              return null
            }
            return (
              <PotentialRevenueFilter
                key="potentialRevenue"
                selectedRange={claimFlowStore.selectedPotentialRevenueRange}
                onRangeChange={range => {
                  claimFlowStore.setSelectedPotentialRevenueRange(range)
                }}
                t={t}
              />
            )

          case 'lastUpdated':
            if (
              !filterCanBeToggled.lastUpdated ||
              !claimFlowStore.visibleFilters.lastUpdated
            ) {
              return null
            }
            return (
              <BasicDateRangePicker<StandardRangeId>
                key="lastUpdated"
                isHighlighted={!!claimFlowStore.selectedLastUpdatedRange}
                size="sm"
                groupByYear
                buttonAriaLabel={t(
                  'routes.claimFlow.filters.lastUpdated.label'
                )}
                value={claimFlowStore.selectedLastUpdatedRange}
                defaultRangeId="custom"
                onChange={(range: RangeValue<CalendarDate> | null) => {
                  claimFlowStore.setSelectedLastUpdatedRange(range)
                }}
                ranges={getTranslatedRanges(i18nHelpers)}
                customRangeLabel={t(
                  'routes.claimFlow.filters.lastUpdated.customRangeLabel'
                )}
                wrapperProps={{ className: 'w-fit' }}
                showClearButton={!!claimFlowStore.selectedLastUpdatedRange}
              />
            )

          case 'standard': {
            const filterData = getFilterData(filterConfig.config)
            if (!filterData.canBeToggled) return null

            return (
              <ClaimFilter
                key={filterConfig.config.searchField}
                searchField={filterConfig.config.searchField}
                selectedIds={filterData.selectedIds}
                onChange={filterData.onChange}
                translationKeyPrefix={filterConfig.config.translationKeyPrefix}
                isVisible={filterData.isCurrentlyShown}
                organizationIds={organizationIds}
                renderLabel={
                  filterConfig.config.searchField === 'claimStatus'
                    ? renderClaimStatusLabel
                    : undefined
                }
              />
            )
          }

          default:
            return null
        }
      },
      [
        filterCanBeToggled,
        claimFlowStore,
        t,
        i18nHelpers,
        getFilterData,
        organizationIds,
        renderClaimStatusLabel
      ]
    )

    return (
      <div className="flex flex-wrap gap-2 items-center justify-between print:hidden">
        <div className="flex flex-wrap gap-2 items-center">
          {/* Render all filters in column order */}
          {sortedFilters.map(renderFilter).filter(Boolean)}

          {/* Add filter button */}
          {showAddOrRemoveFilterOptionsButton && (
            <div className="relative">
              {/* Filter popover */}
              <PopoverTrigger>
                <Button
                  size="sm"
                  variant="outline"
                  className="px-2"
                  iconBefore={<PlusIcon size={16} />}
                  aria-label={t('common.labels.addFilter')}
                />
                <Popover data-testid="filter-popover">
                  <PopoverDialog>
                    <div className="flex flex-col gap-2">
                      {/* Render filter checkboxes in the same column order */}
                      {sortedFilters
                        .map(filterConfig => {
                          switch (filterConfig.type) {
                            case 'potentialRevenue':
                              if (!filterCanBeToggled.potentialRevenue)
                                return null
                              return (
                                <FilterToggleCheckbox
                                  key="potentialRevenue"
                                  isSelected={
                                    claimFlowStore.visibleFilters
                                      .potentialRevenue
                                  }
                                  onChange={(isSelected: boolean) => {
                                    claimFlowStore.setFilterVisibility(
                                      'potentialRevenue',
                                      isSelected
                                    )
                                  }}
                                  label={t(
                                    'routes.claimFlow.filters.potentialRevenue.label'
                                  )}
                                />
                              )

                            case 'lastUpdated':
                              if (!filterCanBeToggled.lastUpdated) return null
                              return (
                                <FilterToggleCheckbox
                                  key="lastUpdated"
                                  isSelected={
                                    claimFlowStore.visibleFilters.lastUpdated
                                  }
                                  onChange={(isSelected: boolean) => {
                                    claimFlowStore.setFilterVisibility(
                                      'lastUpdated',
                                      isSelected
                                    )
                                  }}
                                  label={t(
                                    'routes.claimFlow.filters.lastUpdated.label'
                                  )}
                                />
                              )

                            case 'standard': {
                              const filterData = getFilterData(
                                filterConfig.config
                              )
                              if (!filterData.canBeToggled) return null

                              return (
                                <FilterToggleCheckbox
                                  key={filterConfig.config.searchField}
                                  isSelected={filterData.isCurrentlyShown}
                                  onChange={(isSelected: boolean) => {
                                    claimFlowStore.setFilterVisibility(
                                      filterConfig.config.visibilityProperty,
                                      isSelected
                                    )
                                  }}
                                  label={t(
                                    `routes.claimFlow.filters.${filterConfig.config.translationKeyPrefix}.placeholder`
                                  )}
                                />
                              )
                            }

                            default:
                              return null
                          }
                        })
                        .filter(Boolean)}
                    </div>
                  </PopoverDialog>
                </Popover>
              </PopoverTrigger>
            </div>
          )}
        </div>

        <TextField
          placeholder={t('routes.claimFlow.search.placeholder')}
          value={claimFlowStore.searchInput}
          onChange={onSearchChange}
          type="search"
          className="w-[20rem]"
          aria-label={t('routes.claimFlow.search.ariaLabel')}
        />
      </div>
    )
  }
)
