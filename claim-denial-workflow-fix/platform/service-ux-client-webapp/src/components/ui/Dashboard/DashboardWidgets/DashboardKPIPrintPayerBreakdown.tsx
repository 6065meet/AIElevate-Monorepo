import { TestSelectors } from '@/library-common-resources/testing'
import { isDefined } from '@/library-common-resources/utils/predicates'
import {
  DEFAULT_MAX_SERIES,
  DEFAULT_OTHER_LABEL
} from '@/src/entities/charts/ChartDataBaseEntity'
import type {
  FormattedDataSet,
  FormattedLabeledSeries
} from '@/src/entities/charts/ChartDataGroupByEntity'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import type {
  DashboardKPIWidgetStore,
  UnitNamespace
} from '@/src/stores/DashboardStore'
import CarcCodeTag from './CarcCodeTag'

interface DashboardKPIPrintPayerBreakdownProps {
  widgetStore: DashboardKPIWidgetStore
}

export const DashboardKPIPrintPayerBreakdown = ({
  widgetStore
}: DashboardKPIPrintPayerBreakdownProps) => {
  const { i18n } = useTypedI18n()
  const unitNamespace: UnitNamespace =
    widgetStore.options.printBreakdownTranslationNamespace || 'common.unitsFull'
  const sortByDescendingValue = (
    group: FormattedLabeledSeries
  ): FormattedLabeledSeries => {
    return {
      ...group,
      data: [...group.data].sort((a, b) => b.value - a.value)
    }
  }

  const sortByAscendingValue = (
    group: FormattedLabeledSeries
  ): FormattedLabeledSeries => {
    return {
      ...group,
      data: [...group.data].sort((a, b) => a.value - b.value)
    }
  }

  const sortByDescendingFormattedKey = (
    group: FormattedLabeledSeries
  ): FormattedLabeledSeries => {
    return {
      ...group,
      data: [...group.data].sort((a, b) =>
        b.keyFormatted.localeCompare(a.keyFormatted)
      )
    }
  }

  const sortByAscendingFormattedKey = (
    group: FormattedLabeledSeries
  ): FormattedLabeledSeries => {
    return {
      ...group,
      data: [...group.data].sort((a, b) =>
        a.keyFormatted.localeCompare(b.keyFormatted)
      )
    }
  }

  const truncateGroupData = (
    group: FormattedLabeledSeries,
    max: number
  ): FormattedLabeledSeries => {
    if (!group.data) return group
    return {
      ...group,
      data: group.data.slice(0, max)
    }
  }
  const applyWidgetStoreSort = (
    group: FormattedLabeledSeries
  ): FormattedLabeledSeries => {
    switch (widgetStore.sortOn) {
      case 'value':
        return widgetStore.sortDirection === 'asc'
          ? sortByAscendingValue(group)
          : sortByDescendingValue(group)
      case 'label':
        return widgetStore.sortDirection === 'asc'
          ? sortByAscendingFormattedKey(group)
          : sortByDescendingFormattedKey(group)
    }
    return sortByDescendingValue(group)
  }

  const truncateGroupDataWithOther = (
    group: FormattedLabeledSeries,
    maxSeries: number = DEFAULT_MAX_SERIES ?? 5,
    otherLabel: string = DEFAULT_OTHER_LABEL
  ): FormattedLabeledSeries => {
    if (!group.data || group.data.length <= maxSeries) return group

    const sortedData = applyWidgetStoreSort(group)
    const topItems = sortedData.data.slice(0, maxSeries)
    const remainingItems = sortedData.data.slice(maxSeries)

    if (remainingItems.length === 0) {
      return sortedData
    }
    // Calculate the "Other" value by summing remaining items
    const otherValue = remainingItems.reduce((acc, item) => acc + item.value, 0)
    const otherItem = {
      key: 'other',
      keyFormatted: i18n.t(`${otherLabel}`) || otherLabel,
      value: otherValue,
      valueFormatted: i18n.t(`${unitNamespace}.${group.currentValue.unit}`, {
        count: otherValue
      })
    }

    return {
      ...sortedData,
      data: [...topItems, otherItem]
    }
  }

  const getOrderedAndFilteredGroupData = (
    group: FormattedLabeledSeries
  ): FormattedLabeledSeries | null => {
    if (!group.data) return null

    // First see if we need to sort this group differently than the default for this widget:
    switch (group.label) {
      case 'aging_buckets':
        return group // should already be ordered and have a standard number of buckets that isn't too long (currently just 4 groups)
      case 'carc_codes': {
        // We need to return the top 5 carc codes instead:
        const allCardCodesDesc = sortByDescendingValue(group)
        const topCarcCodes = truncateGroupData(allCardCodesDesc, 5) // we can make this configurable later if needed
        const newCurrentValue = {
          ...group.currentValue,
          value: topCarcCodes.data.reduce((acc, item) => acc + item.value, 0)
        }
        const newLabel = 'top_carc_codes_written_off'
        return {
          ...topCarcCodes,
          label: newLabel,
          currentValue: newCurrentValue,
          labelFormatted: i18n.t(`common.labels.${newLabel}`),
          valueFormatted: i18n.t(`${unitNamespace}.${newCurrentValue.unit}`, {
            count: newCurrentValue.value
          })
        }
      }
    }
    return truncateGroupDataWithOther(group)
  }

  /**
   * Determines if a group should use special formatting for its data items
   */
  const shouldUseSpecialFormatting = (groupLabel: string): boolean => {
    return groupLabel === 'top_carc_codes_written_off'
  }

  /**
   * Renders the key content with appropriate formatting based on group type
   */
  const renderKeyContent = (item: FormattedDataSet, groupLabel: string) => {
    if (shouldUseSpecialFormatting(groupLabel)) {
      return <CarcCodeTag value={item.keyFormatted} className="text-lg" />
    }

    // Check if this is the "Other" bucket and apply italic styling
    if (item.key === 'other') {
      return <span className="font-medium italic">{item.keyFormatted}</span>
    }

    return <span className="font-medium">{item.keyFormatted}</span>
  }

  const breakdownData = widgetStore.breakdownData?.getFormattedBreakdownData(
    null,
    unitNamespace
  )
  if (!breakdownData?.length) return null

  // Get filtered and truncated data for all:
  const truncatedAndFilteredGroups = breakdownData
    .map(group => {
      const filteredData = getOrderedAndFilteredGroupData(group)
      return filteredData
    })
    .filter(group => isDefined(group))

  return (
    <div
      className="flex flex-1 flex-col gap-1 min-w-[23.25rem] text-base"
      data-testid={
        TestSelectors.webapp.DashboardKPIPrintPayerBreakdownSelectors.container
      }
    >
      {truncatedAndFilteredGroups.map(group => (
        <div
          key={group.key}
          className="mb-4"
          data-testid={
            TestSelectors.webapp.DashboardKPIPrintPayerBreakdownSelectors.group
          }
          data-testid-key={group.key}
        >
          <div
            className="flex items-end justify-between mb-2"
            data-testid={
              TestSelectors.webapp.DashboardKPIPrintPayerBreakdownSelectors
                .groupHeader
            }
            data-testid-key={group.key}
          >
            <span
              className="font-semibold text-xl"
              data-testid={
                TestSelectors.webapp.DashboardKPIPrintPayerBreakdownSelectors
                  .groupLabel
              }
              data-testid-key={group.key}
            >
              {group.labelFormatted}
            </span>
            <div className="flex-1 mx-2 flex items-end">
              <div
                className="w-full border-t border-dotted border-gray-400 h-2"
                role="presentation"
                aria-hidden="true"
              />
            </div>
            <div className="flex items-center gap-2">
              <span
                className="font-semibold text-xl"
                data-testid={
                  TestSelectors.webapp.DashboardKPIPrintPayerBreakdownSelectors
                    .groupValue
                }
                data-testid-key={group.key}
              >
                {group.valueFormatted}
              </span>
            </div>
          </div>
          <ol
            className="list-none ml-4 gap-2 flex flex-col"
            data-testid={
              TestSelectors.webapp.DashboardKPIPrintPayerBreakdownSelectors
                .dataList
            }
            data-testid-key={group.key}
          >
            {group.data.map(item => (
              <li
                key={item.key}
                className="flex items-end justify-between"
                data-testid={
                  TestSelectors.webapp.DashboardKPIPrintPayerBreakdownSelectors
                    .dataItem
                }
                data-testid-key={`${group.key}--${item.key}`}
              >
                <span
                  data-testid={
                    TestSelectors.webapp
                      .DashboardKPIPrintPayerBreakdownSelectors.dataItemKey
                  }
                  data-testid-key={`${group.key}--${item.key}`}
                >
                  {renderKeyContent(item, group.label)}
                </span>
                <div className="flex-1 mx-2 flex items-end">
                  <div
                    className="w-full border-t border-dotted border-gray-400 h-2"
                    role="presentation"
                    aria-hidden="true"
                  />
                </div>
                <div className="flex items-center gap-2">
                  <span
                    className="text-black"
                    data-testid={
                      TestSelectors.webapp
                        .DashboardKPIPrintPayerBreakdownSelectors.dataItemValue
                    }
                    data-testid-key={`${group.key}--${item.key}`}
                  >
                    {item.valueFormatted}
                  </span>
                </div>
              </li>
            ))}
          </ol>
        </div>
      ))}
    </div>
  )
}
