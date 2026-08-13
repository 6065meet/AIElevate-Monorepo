import React, { createContext, useContext, useMemo } from 'react'
import { cn } from '@/service-design-system/lib/utils'
import { MetricTileSelectors } from '@/service-design-system/selectors/components'

export type MetricTileVariant = 'default' | 'error' | 'success'

interface MetricTileContextValue {
  variant: MetricTileVariant
}

const MetricTileContext = createContext<MetricTileContextValue>({
  variant: 'default'
})

const valueVariantClass: Record<MetricTileVariant, string> = {
  default: 'text-[var(--tokens-base-text)]',
  error: 'text-[var(--tokens-error-base)]',
  success: 'text-[var(--tokens-success-base)]'
}

export interface MetricTileTermProps extends React.HTMLAttributes<HTMLElement> {
  testId?: string
  testIdKey?: string
  ref?: React.Ref<HTMLElement>
}

function MetricTileTerm({
  className,
  testId,
  testIdKey,
  ref,
  ...props
}: MetricTileTermProps) {
  return (
    <dt
      ref={ref}
      data-testid={testId ?? MetricTileSelectors.term}
      data-testid-key={testIdKey}
      className={cn(
        'text-[0.75rem] font-normal leading-[150%] text-[var(--tokens-nav-head)]',
        className
      )}
      {...props}
    />
  )
}

export interface MetricTileValueProps
  extends React.HTMLAttributes<HTMLElement> {
  testId?: string
  testIdKey?: string
  ref?: React.Ref<HTMLElement>
}

function MetricTileValue({
  className,
  testId,
  testIdKey,
  ref,
  ...props
}: MetricTileValueProps) {
  const { variant } = useContext(MetricTileContext)

  return (
    <dd
      ref={ref}
      data-testid={testId ?? MetricTileSelectors.value}
      data-testid-key={testIdKey}
      className={cn(
        'text-[0.875rem] font-bold leading-[150%]',
        valueVariantClass[variant],
        className
      )}
      {...props}
    />
  )
}

export interface MetricTileProps
  extends React.HTMLAttributes<HTMLDListElement> {
  variant?: MetricTileVariant
  term?: React.ReactNode
  value?: React.ReactNode
  testId?: string
  testIdKey?: string
  ref?: React.Ref<HTMLDListElement>
}

function hasSlotInTree(
  nodes: React.ReactNode,
  slotType: React.ElementType
): boolean {
  let found = false

  React.Children.forEach(nodes, child => {
    if (found) return
    if (!React.isValidElement<{ children?: React.ReactNode }>(child)) return

    if (child.type === slotType) {
      found = true
      return
    }

    if (child.props.children && hasSlotInTree(child.props.children, slotType)) {
      found = true
    }
  })

  return found
}

function MetricTile({
  className,
  variant = 'default',
  term,
  value,
  testId,
  testIdKey,
  ref,
  children,
  ...props
}: MetricTileProps) {
  const contextValue = useMemo(() => ({ variant }), [variant])

  const hasTermSlot = hasSlotInTree(children, MetricTileTerm)
  const hasValueSlot = hasSlotInTree(children, MetricTileValue)

  return (
    <MetricTileContext.Provider value={contextValue}>
      <dl
        ref={ref}
        data-testid={testId ?? MetricTileSelectors.container}
        data-testid-key={testIdKey}
        data-variant={variant}
        className={cn(
          'flex flex-col items-start gap-[var(--spacing-half-standard-4,0.25rem)] rounded-[var(--border-radius-base-6,0.375rem)] bg-[var(--tokens-base-bg-sub)] px-[var(--spacing-double-16,1rem)] py-[var(--spacing-standard-8,0.5rem)]',
          className
        )}
        {...props}
      >
        {!hasTermSlot && term !== undefined && (
          <MetricTileTerm>{term}</MetricTileTerm>
        )}
        {!hasValueSlot && value !== undefined && (
          <MetricTileValue>{value}</MetricTileValue>
        )}
        {children}
      </dl>
    </MetricTileContext.Provider>
  )
}

export { MetricTile, MetricTileTerm, MetricTileValue }
