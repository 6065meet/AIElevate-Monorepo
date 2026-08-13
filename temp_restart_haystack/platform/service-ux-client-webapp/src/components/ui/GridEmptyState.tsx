import type { GridApi } from 'ag-grid-community'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import type { TranslationKeysWithoutInterpolations } from '@/src/libs/i18n/types'
import { cn } from '@/src/libs/utils'

interface GridEmptyStateProps extends React.HTMLAttributes<HTMLDivElement> {
  message: string
  /** Optional subtitle shown below the main message (e.g. filter hint) */
  subtitle?: string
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
  ...props
}: GridEmptyStateProps) => (
  <div
    className={cn(
      'h-full flex items-center justify-center text-neutral-500 dark:text-neutral-400',
      className
    )}
    role={role}
    {...props}
  >
    <div className="text-center space-y-4">
      <p className="text-lg font-bold leading-[150%] text-[var(--tokens-nav-text-sub)]">
        {message}
      </p>
      {subtitle && (
        <p className="text-sm text-neutral-400 dark:text-neutral-500">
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
  // biome-ignore lint/suspicious/noExplicitAny: AG Grid's GridApi uses generics internally
  api?: GridApi<any>
  message?: string
  /** External filter state override — use when filtering is done outside AG Grid (e.g. React state). */
  hasActiveFilters?: boolean
}) => {
  const { t } = useTypedI18n()
  const message = messageProp ?? t('common.noData')
  const hasFilters = hasActiveFiltersProp ?? api?.isAnyFilterPresent() ?? false
  return (
    <GridEmptyState
      message={message}
      subtitle={
        hasFilters
          ? t('components.dataGrid.noResults.tryRemovingFilters')
          : undefined
      }
    />
  )
}

/**
 * Factory that creates a stable no-rows overlay component from a translation key.
 * Intended for raw AgGridReact instances where a React FC ref is required.
 * Call once at module level to keep the reference stable across renders.
 * The resulting overlay is filter-aware: when any AG Grid filter is active it
 * appends the standard "Try adjusting your search or filters" hint.
 *
 * @example
 * const RolesNoRowsOverlay = makeNoRowsOverlay('routes.roles.noRows.title')
 */
export const makeNoRowsOverlay = (
  key: TranslationKeysWithoutInterpolations
): React.FC => {
  return function NoRowsOverlay(props: {
    // biome-ignore lint/suspicious/noExplicitAny: AG Grid's GridApi uses generics internally
    api?: GridApi<any>
  }) {
    const { t } = useTypedI18n()
    return <FilterAwareNoRowsOverlay api={props.api} message={t(key)} />
  }
}
