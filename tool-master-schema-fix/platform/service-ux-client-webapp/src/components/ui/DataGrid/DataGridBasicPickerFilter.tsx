import { observer } from 'mobx-react-lite'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  BasicPicker,
  DEFAULT_SELECT_ALL_THRESHOLD,
  LoadingSpinner,
  type PaginatedOptionsResponse
} from '@/service-design-system'
import { useToast } from '@/src/hooks/useToast'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import type {
  BaseDataGridStore,
  DataGridFilterConfig
} from '@/src/stores/GridStore'
import type { BaseUrlState } from '@/src/stores/GridStore/BaseDataGridStore'
import type { DataGridFilterUIConfig } from './DataGridFilterUIConfig'
import {
  applyRenderOption,
  resolveLang,
  toLangCallback
} from './DataGridFilterUtils'

type PickerOption = Record<string, unknown>

function getPickerOptionString(
  option: PickerOption,
  key: 'label' | 'stringLabel' | 'value'
): string | undefined {
  const value = option[key]

  return typeof value === 'string' ? value : undefined
}

function getPickerOptionLabel(option: PickerOption): string {
  return (
    getPickerOptionString(option, 'stringLabel') ??
    getPickerOptionString(option, 'label') ??
    ''
  )
}

function getPickerOptionValue(option: PickerOption): string | undefined {
  return getPickerOptionString(option, 'value')
}

export const DataGridBasicPickerFilter = observer(
  <
    TEntity extends object,
    TColumnId extends string = string,
    TSortableColumnId extends TColumnId = TColumnId,
    TFilterKey extends string = string,
    TUrlState extends
      BaseUrlState<TSortableColumnId> = BaseUrlState<TSortableColumnId>
  >({
    config,
    store,
    uiConfig,
    placeholderOverride,
    labelPortalTarget
  }: {
    config: DataGridFilterConfig<TFilterKey>
    store: BaseDataGridStore<
      TEntity,
      TColumnId,
      TSortableColumnId,
      TFilterKey,
      TUrlState
    >
    uiConfig?: DataGridFilterUIConfig
    placeholderOverride?: string
    labelPortalTarget?: HTMLElement | null
  }) => {
    const { toast } = useToast()
    const { t } = useTypedI18n()

    const staticOptions = useMemo(
      () =>
        config.staticOptions
          ? applyRenderOption(config.staticOptions, uiConfig?.renderOption)
          : undefined,
      [config.staticOptions, uiConfig?.renderOption]
    )

    const renderOptionRef = useRef(uiConfig?.renderOption)

    useEffect(() => {
      renderOptionRef.current = uiConfig?.renderOption
    }, [uiConfig?.renderOption])

    // Create search function with stable reference using useCallback pattern
    // This prevents flickering when selecting items from the list
    const searchOptions = useCallback(
      (searchTerm: string, page?: number) => {
        // Fetch from server for dynamic filters
        if (config.fetchOptions) {
          return config
            .fetchOptions(searchTerm, page)
            .then(options => {
              // Check if result is paginated
              const isPaginated =
                !Array.isArray(options) &&
                typeof options === 'object' &&
                'items' in options &&
                'hasMore' in options

              // Get the items array
              const items = isPaginated ? options.items : options

              // Apply custom rendering if provided
              const renderedOptions = applyRenderOption(
                items,
                renderOptionRef.current
              )

              // Return with pagination info if applicable
              if (isPaginated) {
                return {
                  items: renderedOptions,
                  hasMore: options.hasMore,
                  totalCount: options.totalCount
                }
              }

              return renderedOptions
            })
            .catch(error => {
              store.logger.error('Failed to fetch filter options:', error)
              toast({
                title: t('common.errors.fetchFilterOptions.title'),
                description: t('common.errors.fetchFilterOptions.description'),
                variant: 'destructive'
              })
              return []
            })
        }

        return []
      },
      [config.fetchOptions, toast, t, store.logger]
    )

    // Track whether async options have been fetched at least once.
    // Start as true when there are async options so we can keep the picker
    // disabled and show a loading indicator in the trigger label during the
    // initial preload, avoiding a flash of raw IDs in the trigger label.
    const [isPreloading, setIsPreloading] = useState(!!config.fetchOptions)

    const wrappedSearchOptions = useMemo(() => {
      function loadOptions(searchTerm: string, page?: number): PickerOption[]
      function loadOptions(
        searchTerm: string,
        page?: number
      ): Promise<PickerOption[]>
      function loadOptions(
        searchTerm: string,
        page?: number
      ): Promise<PaginatedOptionsResponse<PickerOption>>
      function loadOptions(
        searchTerm: string,
        page?: number
      ):
        | PickerOption[]
        | Promise<PickerOption[] | PaginatedOptionsResponse<PickerOption>> {
        const result = searchOptions(searchTerm, page)
        if (result instanceof Promise) {
          return result.finally(() => setIsPreloading(false))
        }

        setIsPreloading(false)
        return result
      }

      return loadOptions
    }, [searchOptions])

    const selectedIds = store.selectedFilters[config.filterKey] ?? []

    const [seedOptions, setSeedOptions] = useState<PickerOption[]>([])
    const resolvedSeedIdsRef = useRef<Set<string>>(new Set())

    useEffect(() => {
      const { fetchOptions, filterKey } = config
      if (!fetchOptions) return

      const staticValues = new Set(
        (staticOptions ?? []).map(option => getPickerOptionValue(option))
      )

      const idsToResolve = selectedIds.filter(
        id => !staticValues.has(id) && !resolvedSeedIdsRef.current.has(id)
      )

      if (idsToResolve.length === 0) return

      idsToResolve.forEach(id => resolvedSeedIdsRef.current.add(id))

      Promise.all(
        idsToResolve.map(id =>
          fetchOptions(id)
            .then(response => {
              const items = Array.isArray(response) ? response : response.items

              const match =
                items.find(option => option.value === id) ??
                items.find(
                  option => option.value.toLowerCase() === id.toLowerCase()
                )

              return match
                ? { label: match.label, value: id }
                : { label: id, value: id }
            })
            .catch(error => {
              store.logger.error(
                `Failed to resolve selected option for filter "${filterKey}":`,
                error
              )
              return { label: id, value: id }
            })
        )
      ).then(resolvedOptions => {
        const newOptions = applyRenderOption(
          resolvedOptions,
          renderOptionRef.current
        )

        setSeedOptions(previous => [...previous, ...newOptions])
      })
    }, [selectedIds, config, staticOptions, store.logger])
    const filterLabelText = resolveLang(config.lang.placeholder)
    const placeholderText = placeholderOverride ?? filterLabelText
    const pickerTotalCountLabel = useCallback(
      (
        count: number,
        context?: {
          loadedCount: number
          totalCount: number
          hasMore: boolean
        }
      ) => {
        const totalLabel = toLangCallback(config.lang.totalCountLabel)(count)

        if (
          context &&
          context.hasMore &&
          context.loadedCount < context.totalCount
        ) {
          return `${context.loadedCount}/${totalLabel}`
        }

        return totalLabel
      },
      [config.lang.totalCountLabel]
    )
    const customRenderTriggerLabel = uiConfig?.renderTriggerLabel
    const shouldUseBuiltInTriggerLabel =
      customRenderTriggerLabel === undefined &&
      (uiConfig?.triggerTextMode !== undefined ||
        uiConfig?.triggerLabelMode !== undefined)
    const pickerOptions = staticOptions ?? wrappedSearchOptions
    // Fixed static option sets that can never exceed the threshold don't need
    // the Select-all guard — disable it so Select all is simply always
    // available (and the info icon is omitted). Server-paginated and larger
    // static filters keep the default threshold. `undefined` defers to the
    // BasicPicker default.
    const selectAllThreshold =
      staticOptions && staticOptions.length <= DEFAULT_SELECT_ALL_THRESHOLD
        ? null
        : undefined
    const pickerRenderTriggerLabel =
      customRenderTriggerLabel !== undefined
        ? ({
            selectedIds: currentSelectedIds,
            selectedItems
          }: {
            selectedIds: string[]
            selectedItems: PickerOption[]
          }) =>
            customRenderTriggerLabel({
              selectedIds: currentSelectedIds,
              selectedItems,
              placeholderText
            })
        : shouldUseBuiltInTriggerLabel
          ? undefined
          : ({
              selectedIds: currentSelectedIds,
              selectedItems
            }: {
              selectedIds: string[]
              selectedItems: PickerOption[]
            }) => {
              if (currentSelectedIds.length === 0) {
                return placeholderText
              }

              // Get the label from the first selected item
              // Priority: custom renderLabel > selectedItems label
              let firstLabel = ''
              if (currentSelectedIds.length > 0) {
                if (uiConfig?.renderLabel && selectedItems.length > 0) {
                  const firstItem = selectedItems[0]
                  const originalLabel = getPickerOptionLabel(firstItem)
                  const firstValue = getPickerOptionValue(firstItem)

                  firstLabel = uiConfig.renderLabel(
                    firstValue ?? currentSelectedIds[0],
                    originalLabel
                  )
                } else if (selectedItems.length > 0) {
                  const firstItem = selectedItems[0]
                  firstLabel = getPickerOptionLabel(firstItem)
                }
              }

              const count = currentSelectedIds.length
              const activeLabel = resolveLang(config.lang.activeFilterLabel, {
                count,
                firstLabel
              })

              if (isPreloading && count === 1 && !firstLabel) {
                const countLabel = resolveLang(config.lang.totalCountLabel, {
                  count: 1
                })
                return (
                  <span className="inline-flex items-center gap-1">
                    {countLabel}
                    <LoadingSpinner width="16px" />
                  </span>
                )
              }

              if (!activeLabel && currentSelectedIds.length > 0) {
                return resolveLang(config.lang.totalCountLabel, { count })
              }

              return activeLabel || placeholderText
            }

    return (
      <BasicPicker
        key={config.filterKey}
        label={labelPortalTarget ? filterLabelText : undefined}
        labelPortalTarget={labelPortalTarget}
        isHighlighted={selectedIds.length > 0}
        size="sm"
        options={pickerOptions}
        optionKey="value"
        optionLabel="label"
        placeholder={placeholderText}
        aria-label={labelPortalTarget ? undefined : filterLabelText}
        className={uiConfig?.className}
        // Disable during the initial async preload to avoid a flash of raw IDs
        // before option names are resolved.
        isDisabled={isPreloading && selectedIds.length === 1}
        // Preload options for async filters so selected items have labels on mount
        preloadOptions={!!config.fetchOptions}
        seedOptions={seedOptions}
        // Pass the filter cache key to automatically invalidate cached options when data changes
        cacheKey={store.filterCacheKey}
        triggerTextMode={uiConfig?.triggerTextMode}
        triggerLabelMode={uiConfig?.triggerLabelMode}
        tagShape={uiConfig?.tagShape}
        getTagVariant={uiConfig?.getTagVariant}
        // Apply custom trigger label max width if provided
        triggerLabelMaxWidth={uiConfig?.triggerLabelMaxWidth}
        // Apply custom popover width if provided
        popoverWidth={uiConfig?.popoverWidth}
        // Hide the "Select all" / "Clear all" bulk controls when the filter
        // opts out — for server-paginated filters they can only act on the
        // loaded page, so they cap silently and mislead (AI-14322).
        showPopoverSelectAll={config.showSelectAll !== false}
        showPopoverClear={config.showSelectAll !== false}
        selectAllThreshold={selectAllThreshold}
        selectedCountLabel={toLangCallback(config.lang.selectedCountLabel)}
        totalCountLabel={pickerTotalCountLabel}
        renderTriggerLabel={pickerRenderTriggerLabel}
        selectedIds={selectedIds}
        onChangeBehavior={uiConfig?.onChangeBehavior ?? 'immediate'}
        immediateChangeDebounceMs={uiConfig?.immediateChangeDebounceMs}
        onChange={selectedItems => {
          store.setSelectedFilterValues(
            config.filterKey,
            selectedItems.flatMap(item => {
              const value = getPickerOptionValue(item)

              return value === undefined ? [] : [value]
            })
          )
        }}
        testIdKey={config.testIdKey ?? config.filterKey}
      />
    )
  }
)
