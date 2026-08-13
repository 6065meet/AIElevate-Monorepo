import { ChevronDown } from 'lucide-react'
import {
  type ComponentPropsWithoutRef,
  cloneElement,
  isValidElement,
  type ReactElement,
  type ReactNode,
  useId,
  useRef
} from 'react'
import {
  Button,
  ButtonSubVariant,
  ButtonVariant
} from '@/service-design-system/components/current/buttons/Button/Button'
import { PositionableLabel } from '@/service-design-system/components/current/labels/PositionableLabel'
import { ScrollablePopover } from '@/service-design-system/components/current/popovers/Popover/Popover'
import { basicTagVariants } from '@/service-design-system/components/current/tags/BasicTag/BasicTag'
import { Headline } from '@/service-design-system/components/current/typography/Headline/Headline'
import { PopoverTrigger } from '@/service-design-system/components/ui/popover'
import {
  type ComponentSize,
  getMinHeightClass
} from '@/service-design-system/lib/componentSizes'
import { getPopoverOpenTriggerClasses } from '@/service-design-system/lib/popoverOpenControlStyles'
import { useFilterPopoverTranslations } from '@/service-design-system/lib/translations/DesignSystemTranslationsContext'
import { cn } from '@/service-design-system/lib/utils'
import { FilterPopoverSelectors } from '@/service-design-system/selectors/components'

export interface FilterPopoverRow {
  key: string
  label: ReactNode
  control: ReactNode
  controlSize?: ComponentSize
  labelPortalTargetRef?: (node: HTMLDivElement | null) => void
  labelId?: string
  controlId?: string
}

export interface FilterPopoverProps {
  rows: ReadonlyArray<FilterPopoverRow>
  activeFilterCount?: number
  onClearAllFilters?: () => void
  triggerButtonProps?: Omit<
    ComponentPropsWithoutRef<typeof Button>,
    | 'children'
    | 'onPress'
    | 'aria-pressed'
    | 'isDisabled'
    | 'testId'
    | 'testIdKey'
  >
  popoverPlacement?: ComponentPropsWithoutRef<
    typeof ScrollablePopover
  >['placement']
  isDisabled?: boolean
  isClearAllDisabled?: boolean
  testId?: string
  testIdKey?: string
  popoverTestId?: string
  popoverTestIdKey?: string
  triggerClassName?: string
  popoverClassName?: string
  contentClassName?: string
  rowClassName?: string
  rowLabelClassName?: string
  rowControlClassName?: string
  scrollClassName?: string
}

const filterCountBadgeClassName = basicTagVariants({
  variant: 'active',
  size: 'micro',
  shape: 'tag'
})

function getFocusableControl(
  container: HTMLElement | null
): HTMLElement | null {
  if (!container) {
    return null
  }

  return container.querySelector<HTMLElement>(
    [
      'button:not([disabled])',
      'input:not([disabled])',
      'select:not([disabled])',
      'textarea:not([disabled])',
      '[role="combobox"]',
      '[role="spinbutton"]',
      '[role="checkbox"]',
      '[tabindex]:not([tabindex="-1"])'
    ].join(',')
  )
}

function getStringProp(value: unknown): string | undefined {
  if (typeof value !== 'string') {
    return undefined
  }

  return value.trim().length > 0 ? value : undefined
}

export function FilterPopover({
  rows,
  activeFilterCount = 0,
  onClearAllFilters,
  triggerButtonProps,
  popoverPlacement,
  isDisabled = false,
  isClearAllDisabled,
  testId,
  testIdKey,
  popoverTestId,
  popoverTestIdKey,
  triggerClassName,
  popoverClassName,
  contentClassName,
  rowClassName,
  rowLabelClassName,
  rowControlClassName,
  scrollClassName
}: FilterPopoverProps) {
  const { translations } = useFilterPopoverTranslations()
  const instanceId = useId()
  const rowControlRefs = useRef<Record<string, HTMLDivElement | null>>({})

  const resolvedFilterLabel = translations.filterLabel ?? 'Filter'
  const resolvedTitleLabel = translations.title ?? 'Filters'
  const resolvedClearAllFiltersLabel =
    translations.clearAllFiltersLabel ?? 'Clear All Filters'

  const hasActiveFilters = activeFilterCount > 0
  const clearAllDisabled =
    isClearAllDisabled ?? (!hasActiveFilters || !onClearAllFilters)

  const {
    className: triggerButtonClassName,
    size: triggerButtonSize = 'md',
    iconAfter: triggerButtonIconAfter,
    ...triggerButtonPropsRest
  } = triggerButtonProps ?? {}

  const focusRowControl = (rowKey: string) => {
    const control = getFocusableControl(rowControlRefs.current[rowKey] ?? null)
    control?.focus()
  }

  const resolveRowControl = (
    control: ReactNode,
    controlId: string,
    labelId: string
  ): ReactNode => {
    if (!isValidElement(control)) {
      return control
    }

    const element = control as ReactElement<Record<string, unknown>>
    const props = element.props
    const isIntrinsic = typeof element.type === 'string'

    const nextProps: Record<string, unknown> = {}

    const existingControlId =
      getStringProp(props.controlId) ||
      getStringProp(props.triggerId) ||
      getStringProp(props.id)

    if (!existingControlId) {
      if (isIntrinsic) {
        nextProps.id = controlId
      } else {
        nextProps.controlId = controlId
        nextProps.triggerId = controlId
      }
    }

    if (!getStringProp(props['aria-labelledby'])) {
      nextProps['aria-labelledby'] = labelId
    }

    if (!isIntrinsic && !getStringProp(props.labelId)) {
      nextProps.labelId = labelId
    }

    if (Object.keys(nextProps).length === 0) {
      return control
    }

    return cloneElement(element, nextProps)
  }

  return (
    <PopoverTrigger>
      <Button
        {...triggerButtonPropsRest}
        variant={ButtonVariant.OUTLINE}
        subVariant={hasActiveFilters ? ButtonSubVariant.PRIMARY : undefined}
        size={triggerButtonSize}
        aria-pressed={hasActiveFilters}
        isDisabled={isDisabled}
        testId={testId ?? FilterPopoverSelectors.trigger}
        testIdKey={testIdKey}
        className={cn(
          'gap-2 px-3',
          getPopoverOpenTriggerClasses(),
          triggerClassName,
          triggerButtonClassName
        )}
        iconAfter={
          triggerButtonIconAfter ??
          (hasActiveFilters ? (
            <span
              data-testid={FilterPopoverSelectors.badge}
              className={filterCountBadgeClassName}
            >
              {String(activeFilterCount)}
            </span>
          ) : (
            <ChevronDown aria-hidden size={14} />
          ))
        }
      >
        {resolvedFilterLabel}
      </Button>

      <ScrollablePopover
        placement={popoverPlacement}
        className={cn('w-[35rem] max-w-[calc(100vw-2rem)]', popoverClassName)}
        scrollClassName={cn(
          'max-h-[70vh] overflow-hidden p-0 flex flex-col',
          scrollClassName
        )}
        data-testid={popoverTestId ?? FilterPopoverSelectors.popover}
        data-testid-key={popoverTestIdKey}
      >
        <div
          data-testid={FilterPopoverSelectors.content}
          className={cn(
            'flex min-w-[24rem] min-h-0 flex-col',
            contentClassName
          )}
        >
          <div className="flex items-center justify-between gap-4 px-4 pb-3 pt-4">
            <Headline
              level={3}
              variant="subheading"
              className="text-foreground [line-height:150%]"
            >
              {resolvedTitleLabel}
            </Headline>

            <Button
              size="sm"
              variant={ButtonVariant.OUTLINE}
              subVariant={ButtonSubVariant.PRIMARY}
              isDisabled={clearAllDisabled}
              onPress={onClearAllFilters}
              testId={FilterPopoverSelectors.clearAllButton}
            >
              {resolvedClearAllFiltersLabel}
            </Button>
          </div>

          <div className="min-h-0 overflow-y-auto px-4 pb-4 pt-1">
            <div className="grid grid-cols-[max-content_minmax(16rem,1fr)] items-start gap-x-2 gap-y-4">
              {rows.map((row, index) => {
                const usePortalLabel =
                  typeof row.labelPortalTargetRef === 'function'
                const rowLabelMinHeightClass = getMinHeightClass(
                  row.controlSize ?? 'md'
                )
                const controlElement = isValidElement(row.control)
                  ? (row.control as ReactElement<Record<string, unknown>>)
                  : null

                const controlIdFromProps =
                  controlElement !== null
                    ? getStringProp(controlElement.props.controlId) ||
                      getStringProp(controlElement.props.triggerId) ||
                      getStringProp(controlElement.props.id)
                    : undefined

                const resolvedControlId =
                  row.controlId ||
                  controlIdFromProps ||
                  `filter-popover-control-${instanceId}-${index}`

                const resolvedLabelId =
                  row.labelId || `filter-popover-label-${instanceId}-${index}`

                const resolvedControl = usePortalLabel
                  ? row.control
                  : resolveRowControl(
                      row.control,
                      resolvedControlId,
                      resolvedLabelId
                    )

                return (
                  <div
                    key={row.key}
                    data-testid={FilterPopoverSelectors.row}
                    data-testid-key={row.key}
                    className={cn('contents', rowClassName)}
                  >
                    <div
                      data-testid={FilterPopoverSelectors.rowLabel}
                      data-testid-key={row.key}
                      className={cn(
                        'flex min-w-0 items-center',
                        rowLabelMinHeightClass
                      )}
                    >
                      {usePortalLabel ? (
                        <div
                          ref={row.labelPortalTargetRef}
                          className={cn('w-full', rowLabelClassName)}
                        />
                      ) : (
                        <PositionableLabel
                          labelId={resolvedLabelId}
                          htmlFor={resolvedControlId}
                          label={row.label}
                          size="md"
                          containerClassName="w-full"
                          labelClassName={cn(
                            'w-full whitespace-nowrap text-sm font-medium text-foreground',
                            rowLabelClassName
                          )}
                          onLabelClick={() => focusRowControl(row.key)}
                        />
                      )}
                    </div>

                    <div
                      ref={node => {
                        rowControlRefs.current[row.key] = node
                      }}
                      data-testid={FilterPopoverSelectors.rowControl}
                      data-testid-key={row.key}
                      className={cn('min-w-0', rowControlClassName)}
                    >
                      {resolvedControl}
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        </div>
      </ScrollablePopover>
    </PopoverTrigger>
  )
}
