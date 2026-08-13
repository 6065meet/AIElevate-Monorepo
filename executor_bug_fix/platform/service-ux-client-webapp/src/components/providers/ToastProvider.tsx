import { useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { ToastSelectors } from '@/library-common-resources/testing/selectors/webapp'
import { useDarkMode } from '@/service-design-system'
import {
  ToastProvider as ShadcnToastProvider,
  Toast,
  ToastClose,
  type ToastPosition,
  ToastViewport
} from '@/src/components/ui/toast'
import { useToast } from '@/src/hooks/useToast'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import { cn } from '@/src/libs/utils'

function getOrCreateToastContainer() {
  const TOAST_CONTAINER_ID = 'toast-container'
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

export function ToastProvider() {
  const { toasts } = useToast()
  const dark = useDarkMode()
  const { t } = useTypedI18n()
  const containerRef = useRef<HTMLElement | null>(null)

  useEffect(() => {
    containerRef.current = getOrCreateToastContainer()

    // Observer to watch for inert attribute changes and remove them from toast container
    // this doesn't help with the tab loop trap that the modal is introducing, but should allow clicking on interactive elements
    const observer = new MutationObserver(mutations => {
      mutations.forEach(mutation => {
        if (
          mutation.type === 'attributes' &&
          mutation.attributeName === 'inert'
        ) {
          const target = mutation.target as HTMLElement
          if (target.id === 'toast-container' && target.hasAttribute('inert')) {
            target.removeAttribute('inert')
          }
        }
      })
    })

    if (containerRef.current) {
      observer.observe(containerRef.current, {
        attributes: true,
        attributeFilter: ['inert']
      })
    }

    return () => {
      observer.disconnect()
    }
  }, [])

  if (!containerRef.current) {
    return null
  }

  // Group toasts by position
  const toastsByPosition = toasts.reduce(
    (acc, toast) => {
      const position = toast.position || 'top center'
      if (!acc[position]) {
        acc[position] = []
      }
      acc[position].push(toast)
      return acc
    },
    {} as Record<ToastPosition, typeof toasts>
  )

  return createPortal(
    <div data-testid={ToastSelectors.provider}>
      <ShadcnToastProvider>
        {Object.entries(toastsByPosition).map(([position, positionToasts]) => (
          <div key={position}>
            {positionToasts.map(
              ({
                id,
                title,
                description,
                action,
                isDismissable = true,
                duration = 5000,
                position: _position, // Extract position to avoid passing it to Toast
                testIdKey,
                ...props
              }) => (
                <Toast
                  data-testid={ToastSelectors.container}
                  key={id}
                  className={cn('p-4 gap-4', dark ? 'dark' : '')}
                  duration={duration}
                  {...props}
                >
                  <div className="flex flex-col gap-1 flex-1 text-left">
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
                  {action}
                  {isDismissable && (
                    <div className="flex self-start">
                      <ToastClose
                        aria-label={t('toast.closeButtonAriaLabel')}
                        data-testid={ToastSelectors.closeButton}
                      />
                    </div>
                  )}
                </Toast>
              )
            )}
            <ToastViewport position={position as ToastPosition} />
          </div>
        ))}
      </ShadcnToastProvider>
    </div>,
    containerRef.current
  )
}
