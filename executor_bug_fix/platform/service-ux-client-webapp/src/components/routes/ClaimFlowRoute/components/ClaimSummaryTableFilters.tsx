import type { CalendarDate } from '@internationalized/date'
import type { RangeValue } from '@react-types/shared'
import { PlusIcon } from 'lucide-react'
import { observer } from 'mobx-react-lite'
import { useCallback, useMemo } from 'react'
import { ClaimFlowRouteSelectors } from '@/library-common-resources/testing/selectors/webapp'
import { ClaimDomain } from '@/library-common-resources/validators/domains/Claim'
import {
  BasicDateRangePicker,
  Button,
  Popover,
  PopoverDialog,
  PopoverTrigger,
  type StandardRangeId,
  TextField
} from '@/service-design-system'
import { useStores } from '@/src/hooks/useStores'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import { getTranslatedRanges } from '@/src/libs/helpers/dates'
import { getDebugLogger } from '@/src/libs/logger'
import { DEFAULT_COLUMN_ORDER } from '@/src/stores/ClaimFlowStore'
import { ClaimFilter } from '../ClaimFilter'
import { FilterToggleCheckbox } from '../FilterToggleCheckbox'
import {
  type FILTER_CONFIGS,
  getFiltersSortedByColumnOrder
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

    // All filters are now always available in the dropdown, regardless of column visibility
    // When a column is hidden, the filter is simply unchecked (not removed from the list)
    const showAddOrRemoveFilterOptionsButton = true

    // Helper function to get filter data for each filter config
    const getFilterData = useCallback(
      (config: (typeof FILTER_CONFIGS)[0]) => {
        const selectedValues: Partial<
          Record<ClaimDomain.ClaimFilterFieldEnum, string[]>
        > = {
          patientName: claimFlowStore.selectedPatientNames,
          id: claimFlowStore.selectedClaimIds,
          patientId: claimFlowStore.selectedPatientIds,
          payer: claimFlowStore.selectedPayers,
          claimStatus: claimFlowStore.selectedClaimStatuses,
          encounterId: claimFlowStore.selectedEncounterIds,
          denialCodes: claimFlowStore.selectedDenialCodes
        }

        const setterMethods: Partial<
          Record<ClaimDomain.ClaimFilterFieldEnum, (values: string[]) => void>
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
          denialCodes:
            claimFlowStore.setSelectedDenialCodes.bind(claimFlowStore)
        }

        return {
          isCurrentlyShown:
            claimFlowStore.visibleFilters[
              config.visibilityProperty as keyof typeof claimFlowStore.visibleFilters
            ] ?? false,
          selectedIds: selectedValues[config.searchField] ?? [],
          onChange: setterMethods[config.searchField] ?? (() => {})
        }
      },
      [claimFlowStore]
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
            // Always check visibility in visibleFilters, not column visibility
            if (!claimFlowStore.visibleFilters.potentialRevenue) {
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
            // Always check visibility in visibleFilters, not column visibility
            if (!claimFlowStore.visibleFilters.lastUpdated) {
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
                testId="claim-flow-filter"
                testIdKey="last-updated"
              />
            )

          case 'standard': {
            const filterData = getFilterData(filterConfig.config)
            // Only check if the filter is currently shown, not column visibility
            if (!filterData.isCurrentlyShown) return null

            return (
              <ClaimFilter
                key={filterConfig.config.searchField}
                searchField={filterConfig.config.searchField}
                selectedIds={filterData.selectedIds}
                onChange={filterData.onChange}
                translationKeyPrefix={filterConfig.config.translationKeyPrefix}
                isVisible={filterData.isCurrentlyShown}
                organizationIds={organizationIds}
                testKey={filterConfig.config.searchField}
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
        claimFlowStore,
        t,
        i18nHelpers,
        getFilterData,
        organizationIds,
        renderClaimStatusLabel
      ]
    )

    return (
      <div
        className="flex flex-wrap gap-2 items-center justify-between print:hidden"
        data-testid={ClaimFlowRouteSelectors.filters}
        data-testid-key="container"
      >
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
                  data-testid={ClaimFlowRouteSelectors.filterButton}
                  data-testid-key="add-filter"
                />
                <Popover data-testid={ClaimFlowRouteSelectors.filterPopover}>
                  <PopoverDialog>
                    <div className="flex flex-col gap-2">
                      {/* Render filter checkboxes in the same column order */}
                      {sortedFilters
                        .map(filterConfig => {
                          switch (filterConfig.type) {
                            case 'potentialRevenue':
                              // Always show the checkbox, regardless of column visibility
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
                                    // Show the column if the filter is being checked and the column is hidden
                                    if (
                                      isSelected &&
                                      !claimFlowStore.columnVisibility
                                        .potentialAmount
                                    ) {
                                      claimFlowStore.setColumnVisibility(
                                        'potentialAmount',
                                        true
                                      )
                                    }
                                  }}
                                  label={t(
                                    'routes.claimFlow.filters.potentialRevenue.label'
                                  )}
                                  testKey="potential-revenue"
                                />
                              )

                            case 'lastUpdated':
                              // Always show the checkbox, regardless of column visibility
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
                                    // Show the column if the filter is being checked and the column is hidden
                                    if (
                                      isSelected &&
                                      !claimFlowStore.columnVisibility
                                        .lastUpdated
                                    ) {
                                      claimFlowStore.setColumnVisibility(
                                        'lastUpdated',
                                        true
                                      )
                                    }
                                  }}
                                  label={t(
                                    'routes.claimFlow.filters.lastUpdated.label'
                                  )}
                                  testKey="last-updated"
                                />
                              )

                            case 'standard': {
                              const filterData = getFilterData(
                                filterConfig.config
                              )
                              // Always show the checkbox, regardless of column visibility

                              return (
                                <FilterToggleCheckbox
                                  key={filterConfig.config.searchField}
                                  isSelected={filterData.isCurrentlyShown}
                                  onChange={(isSelected: boolean) => {
                                    claimFlowStore.setFilterVisibility(
                                      filterConfig.config.visibilityProperty,
                                      isSelected
                                    )
                                    // Show the column if the filter is being checked and the column is hidden
                                    // Map filter visibility property to column ID
                                    const columnIdMap: Record<
                                      string,
                                      keyof typeof claimFlowStore.columnVisibility
                                    > = {
                                      patientName: 'patientName',
                                      id: 'id',
                                      patientId: 'patientId',
                                      payer: 'payer',
                                      claimStatus: 'claimStatus',
                                      encounterId: 'encounterId',
                                      denialCodes: 'denialCodes'
                                    }
                                    const columnId =
                                      columnIdMap[
                                        filterConfig.config.visibilityProperty
                                      ]
                                    if (
                                      isSelected &&
                                      columnId &&
                                      !claimFlowStore.columnVisibility[columnId]
                                    ) {
                                      claimFlowStore.setColumnVisibility(
                                        columnId,
                                        true
                                      )
                                    }
                                  }}
                                  label={t(
                                    `routes.claimFlow.filters.${filterConfig.config.translationKeyPrefix}.placeholder`
                                  )}
                                  testKey={filterConfig.config.searchField}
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
          data-testid={ClaimFlowRouteSelectors.input}
          data-testid-key="search"
        />
      </div>
    )
  }
)
