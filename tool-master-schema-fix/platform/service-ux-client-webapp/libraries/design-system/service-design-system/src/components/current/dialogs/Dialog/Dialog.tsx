import { cva, type VariantProps } from 'class-variance-authority'
import { X } from 'lucide-react'
import {
  type ComponentProps,
  useCallback,
  useContext,
  useEffect,
  useMemo
} from 'react'
import {
  Button as AriaButton,
  Dialog as AriaDialog,
  type DialogProps as AriaDialogProps,
  Modal as AriaModal,
  composeRenderProps,
  OverlayTriggerStateContext
} from 'react-aria-components'
import {
  DialogFooter,
  DialogHeader,
  DialogOverlay,
  DialogTitle,
  DialogTrigger
} from '@/service-design-system/components/ui/dialog'
import { Button, type ButtonProps } from '@/service-design-system/index'
import { useDialogTranslations } from '@/service-design-system/lib/translations'
import { cn } from '@/service-design-system/lib/utils'
import { DialogSelectors } from '@/service-design-system/selectors/components'

// Default element IDs to keep interactive when modal is open (stable reference)
const DEFAULT_KEEP_OPEN_ELEMENT_IDS = ['toast-container']

// Default CSS selectors for elements to keep interactive when modal is open.
// Includes browser extension entry-points that inject UI outside the React root
// (e.g. Bitwarden's notification bar) which would otherwise become inert and
// unclickable while a modal is active.
const DEFAULT_KEEP_OPEN_ELEMENT_SELECTORS = ['bit-notification-bar-root']

// Simple state provider for non-modal dialogs without triggers or even a modal overlay
function DialogStateProvider({
  children,
  isOpen = false,
  onOpenChange
}: {
  children: React.ReactNode
  isOpen?: boolean
  onOpenChange?: (isOpen: boolean) => void
}) {
  // Create a minimal state object that matches what DialogContent expects
  const state = useMemo(
    () => ({
      isOpen,
      setOpen: (open: boolean) => onOpenChange?.(open),
      open: () => onOpenChange?.(true),
      close: () => onOpenChange?.(false),
      toggle: () => onOpenChange?.(!isOpen)
    }),
    [isOpen, onOpenChange]
  )

  return (
    <OverlayTriggerStateContext.Provider value={state}>
      {children}
    </OverlayTriggerStateContext.Provider>
  )
}

interface DialogContentProps
  extends Omit<React.ComponentProps<typeof AriaModal>, 'children'>,
    VariantProps<typeof sheetVariants> {
  children?: AriaDialogProps['children']
  role?: AriaDialogProps['role']
  closeButton?: boolean
  closeButtonAriaLabel?: string
  closeButtonChildren?: React.ReactNode
  modal?: boolean
  'aria-label'?: string
  testId?: string
  testIdKey?: string
  contentClassName?: string
}
export interface DialogProps
  extends Omit<DialogContentProps, 'children' | 'UNSTABLE_portalContainer'>,
    Omit<ComponentProps<typeof DialogTrigger>, 'children'> {
  isOpen?: boolean
  defaultOpen?: boolean
  onOpenChange?: (isOpen: boolean) => void
  triggerButton?: ButtonProps
  triggerButtonLabel?: React.ReactNode | string
  children?: React.ReactNode
  content?: React.ReactNode | string
  contentWrapper?: React.HTMLAttributes<HTMLDivElement>
  footer?: ComponentProps<typeof DialogFooter>
  footerContent?: React.ReactNode | string
  footerCloseButtonLabel?: string
  footerCloseButton?: ButtonProps
  title?: React.ReactNode | string
  titleProps?: Omit<ComponentProps<typeof DialogTitle>, 'children'>
  header?: ComponentProps<typeof DialogHeader>
  modal?: boolean
  isDismissable?: boolean
  overlay?: Omit<
    ComponentProps<typeof DialogOverlay>,
    | 'isDismissable'
    | 'shouldCloseOnInteractOutside'
    | 'isOpen'
    | 'defaultOpen'
    | 'onOpenChange'
  >
  shouldKeepOpenElementIds?: string[]
  /**
   * CSS selectors for elements that must remain interactive (i.e. never become
   * `inert`) while this modal is open. Useful for browser-extension UI that is
   * injected outside the React root and has no stable `id` attribute.
   * Defaults to `['bit-notification-bar-root']` to keep password-manager
   * notification bars (e.g. Bitwarden) usable inside form modals/drawers.
   */
  shouldKeepOpenElementSelectors?: string[]
}

const sheetVariants = cva(
  [
    'fixed z-50 gap-4 bg-dialog-background shadow-lg transition ease-in-out',
    /* Entering */
    'data-[entering]:duration-500 data-[entering]:animate-in',
    /* Exiting */
    'data-[exiting]:duration-300  data-[exiting]:animate-out'
  ],
  {
    variants: {
      side: {
        top: 'inset-x-0 top-0 border-b data-[entering]:slide-in-from-top data-[exiting]:slide-out-to-top',
        bottom:
          'inset-x-0 bottom-0 border-t data-[entering]:slide-in-from-bottom data-[exiting]:slide-out-to-bottom',
        left: 'inset-y-0 left-0 h-full w-3/4 border-r data-[entering]:slide-in-from-left data-[exiting]:slide-out-to-left sm:max-w-sm',
        right:
          'inset-y-0 right-0 h-full w-3/4  border-l data-[entering]:slide-in-from-right data-[exiting]:slide-out-to-right sm:max-w-sm'
      }
    }
  }
)
const DialogContent = ({
  className,
  children,
  side,
  role,
  modal = true,
  closeButton = true,
  closeButtonAriaLabel,
  closeButtonChildren = <X className="size-4" />,
  'aria-label': ariaLabel,
  testId,
  testIdKey,
  contentClassName,
  ...props
}: DialogContentProps) => {
  const state = useContext(OverlayTriggerStateContext)
  // Get translations
  const { translations } = useDialogTranslations()

  // Use provided closeButtonAriaLabel, or fall back to context translations, or default
  const finalCloseButtonAriaLabel =
    closeButtonAriaLabel ?? translations?.closeButtonAriaLabel ?? 'Close'
  const dialog = (
    <AriaDialog
      role={role}
      data-testid={testId ?? DialogSelectors.container}
      data-testid-key={testIdKey}
      className={cn(
        !side && 'grid h-full gap-4',
        'h-full outline-none',
        contentClassName
      )}
      aria-label={ariaLabel}
    >
      {composeRenderProps(children, (children, renderProps) => (
        <>
          {children}
          {closeButton && (
            <AriaButton
              onPress={renderProps.close}
              data-testid={DialogSelectors.closeButton}
              data-testid-key={testIdKey}
              className="absolute right-4 top-4 rounded-sm opacity-70 ring-offset-background transition-opacity data-[disabled]:pointer-events-none data-[entering]:bg-accent data-[entering]:text-muted-foreground data-[hovered]:opacity-100 data-[focused]:outline-none data-[focused]:ring-2 data-[focused]:ring-ring data-[focused]:ring-offset-2"
              aria-label={finalCloseButtonAriaLabel}
            >
              {closeButtonChildren}
            </AriaButton>
          )}
        </>
      ))}
    </AriaDialog>
  )
  const wrapperClassName = cn(
    // A dialog is an elevated card surface, so establish the card skeleton
    // context the same way the Card component does. Without this, Skeletons
    // rendered inside a dialog inherit the page-level `--skeleton` (which is
    // card-colored) and render invisibly against the card-colored dialog
    // background.
    '[--skeleton:var(--surface-card-skeleton)] [--skeleton-contrast:var(--surface-card-skeleton-contrast)]',
    side
      ? sheetVariants({ side, className: 'h-full p-6' })
      : 'fixed left-[50vw] top-1/2 z-50 w-full max-w-lg -translate-x-1/2 -translate-y-1/2 border bg-dialog-background p-6 shadow-lg duration-200 data-[exiting]:duration-300 data-[entering]:animate-in data-[exiting]:animate-out data-[entering]:fade-in-0 data-[exiting]:fade-out-0 data-[entering]:zoom-in-95 data-[exiting]:zoom-out-95 data-[entering]:slide-in-from-left-1/2 data-[entering]:slide-in-from-top-[48%] data-[exiting]:slide-out-to-left-1/2 data-[exiting]:slide-out-to-top-[48%] sm:rounded-lg md:w-full',
    className
  )
  return modal ? (
    <AriaModal className={wrapperClassName} {...props}>
      {dialog}
    </AriaModal>
  ) : (
    state?.isOpen && (
      <div
        className={wrapperClassName}
        {...Object.fromEntries(
          Object.entries(props).filter(
            ([key]) =>
              key !== 'shouldCloseOnInteractOutside' &&
              key !== 'isEntering' &&
              key !== 'isExiting' &&
              key !== 'isOpen' &&
              key !== 'isDismissable' &&
              key !== 'defaultOpen' &&
              key !== 'onOpenChange'
          )
        )}
      >
        {dialog}
      </div>
    )
  )
}
export function Dialog({
  isDismissable = true,
  triggerButton,
  triggerButtonLabel,
  children,
  content,
  contentWrapper = { className: 'flex flex-col space-y-1.5' },
  title,
  titleProps,
  header,
  footer,
  footerContent,
  footerCloseButton,
  footerCloseButtonLabel,
  overlay,
  modal = true,
  isOpen = undefined,
  defaultOpen = false,
  closeButton = true,
  closeButtonAriaLabel,
  closeButtonChildren = <X className="size-4" />,
  onOpenChange,
  testId,
  testIdKey,
  shouldCloseOnInteractOutside,
  shouldKeepOpenElementIds = DEFAULT_KEEP_OPEN_ELEMENT_IDS,
  shouldKeepOpenElementSelectors = DEFAULT_KEEP_OPEN_ELEMENT_SELECTORS,
  ...props
}: DialogProps) {
  // Get translations
  const { translations } = useDialogTranslations()

  // Use provided labels, or fall back to context translations, or defaults
  const finalCloseButtonAriaLabel =
    closeButtonAriaLabel ?? translations?.closeButtonAriaLabel ?? 'Close'

  // Only use the provided footerCloseButtonLabel, no fallback needed
  const finalFooterCloseButtonLabel = footerCloseButtonLabel

  // Create content props with overflow-hidden className
  const { className, ...restProps } = props
  const contentClassName = className
    ? `${className} overflow-hidden`
    : 'overflow-hidden'
  const contentProps = { ...restProps, className: contentClassName }

  // Stabilize shouldKeepOpenElementIds array reference to prevent unnecessary re-renders
  // This memoizes the array based on its contents, not its reference
  const stableShouldKeepOpenElementIds = useMemo(() => {
    return shouldKeepOpenElementIds
  }, [JSON.stringify(shouldKeepOpenElementIds)])

  const stableShouldKeepOpenElementSelectors = useMemo(() => {
    return shouldKeepOpenElementSelectors
  }, [JSON.stringify(shouldKeepOpenElementSelectors)])

  // Default shouldCloseOnInteractOutside behavior that checks if click is within
  // any of the specified elements (e.g., toast containers, popovers, etc.)
  // Can be overridden by passing a custom function via shouldCloseOnInteractOutside prop
  const defaultShouldCloseOnInteractOutside = useCallback(
    (element: Element) => {
      for (const elementId of stableShouldKeepOpenElementIds) {
        const keepOpenElement = document.getElementById(elementId)
        if (keepOpenElement?.contains(element)) {
          return false
        }
      }
      return true
    },
    [stableShouldKeepOpenElementIds]
  )

  const finalShouldCloseOnInteractOutside =
    shouldCloseOnInteractOutside ?? defaultShouldCloseOnInteractOutside

  // Remove inert attribute from shouldKeepOpenElementIds/shouldKeepOpenElementSelectors
  // when modal is open. This ensures those elements remain interactive even when a
  // modal is active (React Aria sets `inert` on everything outside the modal).
  useEffect(() => {
    if (!modal || !isOpen) {
      return
    }

    // Keyed by the element node itself so both ID-found and selector-found
    // elements use the same observer bookkeeping.
    const attributeObservers = new Map<HTMLElement, MutationObserver>()

    // Watch a single element: remove `inert` immediately if present, then keep
    // watching so any future addition is also removed.
    const observeElementNode = (element: HTMLElement) => {
      if (attributeObservers.has(element)) {
        return
      }

      const observer = new MutationObserver(mutations => {
        mutations.forEach(mutation => {
          if (
            mutation.type === 'attributes' &&
            mutation.attributeName === 'inert'
          ) {
            const target = mutation.target as HTMLElement
            if (target.hasAttribute('inert')) {
              target.removeAttribute('inert')
            }
          }
        })
      })

      observer.observe(element, {
        attributes: true,
        attributeFilter: ['inert']
      })

      attributeObservers.set(element, observer)

      // Remove inert if it's already present
      if (element.hasAttribute('inert')) {
        element.removeAttribute('inert')
      }
    }

    const observeById = (elementId: string) => {
      const element = document.getElementById(elementId)
      if (element) observeElementNode(element)
    }

    const observeBySelector = (selector: string) => {
      document.querySelectorAll<HTMLElement>(selector).forEach(el => {
        observeElementNode(el)
      })
    }

    // Set up observers for elements that already exist
    for (const elementId of stableShouldKeepOpenElementIds) {
      observeById(elementId)
    }
    for (const selector of stableShouldKeepOpenElementSelectors) {
      observeBySelector(selector)
    }

    // Set up a DOM observer to watch for new elements being added
    const domObserver = new MutationObserver(mutations => {
      mutations.forEach(mutation => {
        if (mutation.type === 'childList') {
          mutation.addedNodes.forEach(node => {
            // Check if the added node or any of its children match our target IDs
            if (node instanceof HTMLElement) {
              if (node.id && stableShouldKeepOpenElementIds.includes(node.id)) {
                observeElementNode(node)
              }
              // Also check children of the added node
              stableShouldKeepOpenElementIds.forEach(elementId => {
                const element = node.querySelector(`#${CSS.escape(elementId)}`)
                if (element instanceof HTMLElement) {
                  observeElementNode(element)
                }
              })
              // Check by CSS selector too
              stableShouldKeepOpenElementSelectors.forEach(selector => {
                if (node.matches(selector)) {
                  observeElementNode(node)
                }
                node.querySelectorAll<HTMLElement>(selector).forEach(el => {
                  observeElementNode(el)
                })
              })
            }
          })
        }
      })
    })

    // Observe the entire document for new elements
    domObserver.observe(document.body, {
      childList: true,
      subtree: true
    })

    return () => {
      domObserver.disconnect()
      attributeObservers.forEach(observer => {
        observer.disconnect()
      })
      attributeObservers.clear()
    }
  }, [
    modal,
    isOpen,
    stableShouldKeepOpenElementIds,
    stableShouldKeepOpenElementSelectors
  ])

  // Combine children and content
  const contentAndChildrenCombined =
    content && children ? (
      <>
        <div>{content}</div>
        <div>{children}</div>
      </>
    ) : (
      content || children
    )

  const dialogContent = (
    <DialogContent
      modal={modal}
      closeButton={closeButton}
      closeButtonAriaLabel={finalCloseButtonAriaLabel}
      closeButtonChildren={closeButtonChildren}
      isOpen={modal ? undefined : isOpen}
      isDismissable={modal ? undefined : isDismissable}
      defaultOpen={modal ? undefined : defaultOpen}
      onOpenChange={modal ? undefined : onOpenChange}
      testId={testId}
      testIdKey={testIdKey}
      {...contentProps}
    >
      {({ close }) => (
        <>
          <DialogHeader
            data-testid={DialogSelectors.header}
            data-testid-key={testIdKey}
            {...header}
          >
            {title && (
              <DialogTitle
                data-testid={DialogSelectors.title}
                data-testid-key={testIdKey}
                {...titleProps}
              >
                {title}
              </DialogTitle>
            )}
          </DialogHeader>
          <div
            data-testid={DialogSelectors.content}
            data-testid-key={testIdKey}
            {...contentWrapper}
          >
            {contentAndChildrenCombined}
          </div>
          {(footerContent || finalFooterCloseButtonLabel) && (
            <DialogFooter
              data-testid={DialogSelectors.footer}
              data-testid-key={testIdKey}
              {...footer}
            >
              {finalFooterCloseButtonLabel && (
                <Button
                  {...footerCloseButton}
                  onPress={close}
                  testIdKey={testIdKey}
                >
                  {finalFooterCloseButtonLabel}
                </Button>
              )}
              {footerContent}
            </DialogFooter>
          )}
        </>
      )}
    </DialogContent>
  )
  if (!triggerButtonLabel) {
    // If no trigger button label is provided, render the dialog content directly
    if (modal) {
      return (
        <DialogOverlay
          data-testid={DialogSelectors.overlay}
          data-testid-key={testIdKey}
          isDismissable={isDismissable}
          isOpen={isOpen}
          defaultOpen={defaultOpen}
          onOpenChange={onOpenChange}
          {...overlay}
          shouldCloseOnInteractOutside={finalShouldCloseOnInteractOutside}
        >
          {dialogContent}
        </DialogOverlay>
      )
    }
    // For non-modal dialogs without triggers, use our custom state provider
    return (
      <DialogStateProvider isOpen={isOpen} onOpenChange={onOpenChange}>
        {dialogContent}
      </DialogStateProvider>
    )
  }
  return (
    <DialogTrigger
      isOpen={isOpen}
      defaultOpen={defaultOpen}
      onOpenChange={onOpenChange}
    >
      {triggerButtonLabel && (
        <Button
          data-testid={DialogSelectors.triggerButton}
          testIdKey={testIdKey}
          {...triggerButton}
        >
          {triggerButtonLabel}
        </Button>
      )}
      {modal ? (
        <DialogOverlay
          data-testid={DialogSelectors.overlay}
          data-testid-key={testIdKey}
          isDismissable={isDismissable}
          {...overlay}
          shouldCloseOnInteractOutside={finalShouldCloseOnInteractOutside}
        >
          {dialogContent}
        </DialogOverlay>
      ) : (
        dialogContent
      )}
    </DialogTrigger>
  )
}
