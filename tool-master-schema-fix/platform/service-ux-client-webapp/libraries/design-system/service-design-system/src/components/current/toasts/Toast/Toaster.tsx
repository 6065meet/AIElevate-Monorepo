import { useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { LoadingSpinner } from '@/service-design-system/components/current/animations/LoadingSpinner'
import { useDarkMode } from '@/service-design-system/hooks/useDarkMode'
import { cn } from '@/service-design-system/lib/utils'
import { ToastSelectors } from '@/service-design-system/selectors/components/Toast'
import { TOAST_DURATION_SUCCESS } from './constants'
import {
  Toast,
  ToastClose,
  type ToastPosition,
  ToastProvider,
  ToastViewport
} from './Toast'
import { type ToasterToast, useToast } from './useToast'

const TOAST_CONTAINER_ID = 'toast-container'

const DEFAULT_CLOSE_BUTTON_ARIA_LABEL = 'Hide notification'

/**
 * Lazily creates the fixed, full-viewport portal target the toasts render
 * into. The `#toast-container` styles in `src/styles/toast.css` keep it
 * interactive even when a modal marks the rest of the page as inert.
 */
function getOrCreateToastContainer() {
  let container = document.getElementById(TOAST_CONTAINER_ID)

  if (!container) {
    container = document.createElement('div')
    container.id = TOAST_CONTAINER_ID
    container.style.position = 'fixed'
    container.style.top = '0'
    container.style.left = '0'
    container.style.width = '100vw'
    container.style.height = '100vh'
    container.style.pointerEvents = 'none'
    container.style.zIndex = '9999'
    document.body.appendChild(container)
  }

  return container
}

export interface ToasterProps {
  /**
   * Accessible label applied to each toast's close button.
   * @default 'Hide notification'
   */
  closeButtonAriaLabel?: string
}

/**
 * Renders every toast raised via `toast(...)` / `useToast()` into a
 * document-level portal, grouped by position. Mount exactly once, near the
 * root of the app.
 */
export function Toaster({
  closeButtonAriaLabel = DEFAULT_CLOSE_BUTTON_ARIA_LABEL
}: ToasterProps = {}) {
  const { toasts } = useToast()
  const dark = useDarkMode()
  const containerRef = useRef<HTMLElement | null>(null)

  useEffect(() => {
    containerRef.current = getOrCreateToastContainer()
  }, [])

  if (!containerRef.current) {
    return null
  }

  // Group toasts by position
  const toastsByPosition = new Map<ToastPosition, ToasterToast[]>()
  for (const toastItem of toasts) {
    const position = toastItem.position || 'top center'
    const group = toastsByPosition.get(position)
    if (group) {
      group.push(toastItem)
    } else {
      toastsByPosition.set(position, [toastItem])
    }
  }

  return createPortal(
    <div data-testid={ToastSelectors.provider}>
      <ToastProvider>
        {[...toastsByPosition.entries()].map(([position, positionToasts]) => (
          <div key={position}>
            {positionToasts.map(
              ({
                id,
                title,
                description,
                action,
                variant,
                // Loading toasts follow the Figma spec: spinner + text, no
                // close button (they are dismissed programmatically). Callers
                // can still opt back in with an explicit isDismissable.
                isDismissable = variant !== 'loading',
                duration = TOAST_DURATION_SUCCESS,
                position: _position, // Extract position to avoid passing it to Toast
                testIdKey,
                ...props
              }) => (
                <Toast
                  data-testid={ToastSelectors.container}
                  key={id}
                  variant={variant}
                  className={cn('py-4 pr-4 pl-6 gap-4', dark ? 'dark' : '')}
                  duration={duration}
                  {...props}
                >
                  <div
                    className="flex items-center gap-2 flex-1 text-left"
                    onPointerDown={
                      // If duration is infinite, force the user to close the toast by clicking on the cross icon only
                      duration === Number.POSITIVE_INFINITY
                        ? e => e.stopPropagation()
                        : undefined
                    }
                  >
                    {variant === 'loading' && (
                      <LoadingSpinner
                        ariaLive="off"
                        className="shrink-0"
                        testId={ToastSelectors.loadingAnimation}
                        testIdKey={testIdKey}
                      />
                    )}
                    <div className="flex flex-col gap-1 flex-1">
                      <div
                        data-testid={ToastSelectors.title}
                        data-testid-key={testIdKey}
                        className="font-bold leading-normal"
                      >
                        {title}
                      </div>
                      {description && (
                        <div
                          className="text-sm font-medium"
                          data-testid={ToastSelectors.description}
                          data-testid-key={testIdKey}
                        >
                          {description}
                        </div>
                      )}
                    </div>
                  </div>
                  {action}
                  {isDismissable && (
                    <div className="flex self-start">
                      <ToastClose
                        aria-label={closeButtonAriaLabel}
                        data-testid={ToastSelectors.closeButton}
                      />
                    </div>
                  )}
                </Toast>
              )
            )}
            <ToastViewport position={position} />
          </div>
        ))}
      </ToastProvider>
    </div>,
    containerRef.current
  )
}
