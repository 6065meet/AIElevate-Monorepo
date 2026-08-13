import { createPortal } from 'react-dom'
import { cn } from '@/service-design-system/lib/utils'
import { LoadingSpinnerSelectors } from '@/service-design-system/selectors/components'
import './LoadingSpinner.css'

const NAMESPACE = 'ailds-'
const COMPONENT_CLASS = `${NAMESPACE}loader`
export const LOADING_SPINNER_DEFAULTS = {
  ariaLabel: 'Loading…',
  ariaLive: 'assertive',
  width: '36px'
} as const

/**
 * Named sizes per the Figma LoadingSpinner component (DS file, node 595:56):
 * `micro` = 32px box, `small` = 48px box. The app also uses in-between and
 * larger widths, so the free-form `width` prop remains the escape hatch.
 */
export const LOADING_SPINNER_SIZES = {
  micro: '32px',
  small: '48px'
} as const

export type LoadingSpinnerSize = keyof typeof LOADING_SPINNER_SIZES

export interface LoadingSpinnerProps {
  ariaLabel?: string
  ariaLive?: 'off' | 'polite' | 'assertive'
  /** Figma-named size; takes precedence over `width` when set. */
  size?: LoadingSpinnerSize
  width?: string
  block?: undefined | 'parent' | 'screen'
  className?: string
  testId?: string
  testIdKey?: string
}

export function LoadingSpinner({
  ariaLabel = LOADING_SPINNER_DEFAULTS.ariaLabel,
  ariaLive = LOADING_SPINNER_DEFAULTS.ariaLive,
  size,
  width = LOADING_SPINNER_DEFAULTS.width,
  block,
  className,
  testId,
  testIdKey
}: LoadingSpinnerProps) {
  const resolvedWidth = size ? LOADING_SPINNER_SIZES[size] : width
  const content = (
    <div
      className={cn(
        COMPONENT_CLASS,
        block && [
          block === 'screen' ? 'fixed' : 'absolute',
          'inset-0',
          'flex',
          'flex-col',
          'justify-center',
          'items-center',
          block === 'screen' ? 'z-[999]' : 'z-10',
          'cursor-wait',
          'animate-block',
          'rounded-[inherit]',
          'overflow-hidden',
          block === 'screen' ? 'w-screen h-screen' : 'w-full h-full'
        ],
        className
      )}
    >
      <div
        data-testid={testId ?? LoadingSpinnerSelectors.container}
        data-testid-key={testIdKey}
        className={`${COMPONENT_CLASS}--triple-dot`}
        role="status"
        aria-label={ariaLabel}
        aria-live={ariaLive}
        style={{ width: resolvedWidth }}
      />
    </div>
  )

  if (block === 'screen') {
    return createPortal(content, document.body)
  }

  return content
}
