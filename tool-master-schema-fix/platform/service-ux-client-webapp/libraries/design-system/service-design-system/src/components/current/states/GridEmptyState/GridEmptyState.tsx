import type { GridApi } from 'ag-grid-community'
import type { ReactNode } from 'react'
import { useGridEmptyStateTranslations } from '@/service-design-system/lib/translations'
import { cn } from '@/service-design-system/lib/utils'
import { GridEmptyStateSelectors } from '@/service-design-system/selectors/components'

const DEFAULT_NO_DATA_LABEL = 'No data'
const DEFAULT_ADJUST_FILTERS_HINT = 'Try adjusting your search or filters'

export interface GridEmptyStateProps
  extends React.HTMLAttributes<HTMLDivElement> {
  message: ReactNode
  /** Optional subtitle shown below the main message (e.g. filter hint) */
  subtitle?: ReactNode
  /** Override the default data-testid selector */
  testId?: string
  /** Set the data-testid-key attribute */
  testIdKey?: string
}

/**
 * Shared empty-state layout used by all grid no-rows overlays.
 * Renders a centred message with consistent styling, and an optional subtitle line.
 * Accepts any HTML div attributes (e.g. data-* for debugging) which are forwarded to the root element.
 */
export const GridEmptyState = ({
  message,
  subtitle,
  className,
  role = 'status',
  testId,
  testIdKey,
  ...props
}: GridEmptyStateProps) => (
  <div
    className={cn(
      'h-full flex items-center justify-center text-neutral-500 dark:text-neutral-400',
      className
    )}
    role={role}
    data-testid={testId ?? GridEmptyStateSelectors.container}
    data-testid-key={testIdKey}
    {...props}
  >
    <div className="text-center space-y-4">
      <p
        className="text-lg font-bold leading-[150%] text-token-nav-text-sub"
        data-testid={GridEmptyStateSelectors.message}
      >
        {message}
      </p>
      {subtitle && (
        <p
          className="text-sm text-neutral-400 dark:text-neutral-500"
          data-testid={GridEmptyStateSelectors.subtitle}
        >
          {subtitle}
        </p>
      )}
    </div>
  </div>
)

/**
 * AG Grid React FC overlay that shows the no-rows message and, when any filter is
 * active (checked via the grid API), adds the standard "Try adjusting your search
 * or filters" hint below it.
 *
 * AG Grid passes `api` as a prop to React FC overlay components automatically.
 * An optional `message` can be supplied via `noRowsOverlayComponentParams`; if
 * omitted the component falls back to the generic "No data" translation.
 */
export const FilterAwareNoRowsOverlay = ({
  api,
  message: messageProp,
  hasActiveFilters: hasActiveFiltersProp
}: {
  api?: GridApi<unknown>
  message?: ReactNode
  /** External filter state override — use when filtering is done outside AG Grid (e.g. React state). */
  hasActiveFilters?: boolean
}) => {
  const { translations } = useGridEmptyStateTranslations()
  const message =
    messageProp ?? translations.noDataLabel ?? DEFAULT_NO_DATA_LABEL
  const hasFilters = hasActiveFiltersProp ?? api?.isAnyFilterPresent() ?? false
  return (
    <GridEmptyState
      message={message}
      subtitle={
        hasFilters
          ? (translations.adjustFiltersHint ?? DEFAULT_ADJUST_FILTERS_HINT)
          : undefined
      }
    />
  )
}
