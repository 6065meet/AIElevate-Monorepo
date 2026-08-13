import { mergeProps } from '@react-aria/utils'
import { useTooltipTriggerState } from '@react-stately/tooltip'
import type { TooltipTriggerProps } from '@react-types/tooltip'
import type React from 'react'
import { type ReactNode, useCallback, useRef, useState } from 'react'
import { useOverlayPosition, useTooltip, useTooltipTrigger } from 'react-aria'
import { createPortal } from 'react-dom'
import { TestSelectors } from '@/library-common-resources/testing'
import { cn } from '@/src/libs/utils'

const CONTEXT_HELP_POSITION_TARGET_SELECTOR =
  '[data-context-help-position-target="true"]'

export const CONTEXT_HELP_POSITION_TARGET_PROPS = {
  'data-context-help-position-target': 'true'
} as const

export interface ContextHelpProps extends TooltipTriggerProps {
  children: ReactNode
  content?: ReactNode
  /** Override the default data-testid for the trigger button */
  testId?: string
  /** Key to append to data-testid-key attribute for the trigger button */
  testIdKey?: string
  /** Key to append to data-testid-key attribute for the tooltip overlay; falls back to testIdKey if omitted */
  tooltipTestIdKey?: string
  /** Class name applied to the trigger button */
  className?: string
  /** Accessible label for the trigger button when text content alone is not descriptive enough */
  ariaLabel?: string
  /** Additional class names applied to the tooltip content wrapper, e.g. to override the default max-w-sm */
  contentClassName?: string
  /** Underlying trigger element; use `div` when wrapping an existing interactive control. */
  triggerComponent?: 'button' | 'div'
  /**
   * When true and `triggerComponent="button"`, the tooltip also opens/closes on
   * pointer enter/leave in addition to the default click/focus behaviour.
   * Has no effect when `triggerComponent="div"` (which is always hover-driven).
   */
  openOnHover?: boolean
  /**
   * When true, clicks on the trigger do not bubble to ancestors. Use when the
   * trigger sits inside a clickable container (e.g. a sortable grid header)
   * whose click behaviour should not fire when opening the tooltip.
   */
  stopClickPropagation?: boolean
}

export const ContextHelp = ({
  children,
  content,
  testId = TestSelectors.webapp.ContextHelpSelectors.trigger,
  testIdKey,
  tooltipTestIdKey,
  className,
  ariaLabel,
  contentClassName,
  triggerComponent = 'button',
  openOnHover = false,
  stopClickPropagation = false,
  ...props
}: ContextHelpProps) => {
  const state = useTooltipTriggerState(props)
  const triggerRef = useRef<HTMLElement | null>(null)
  const positionTargetRef = useRef<HTMLElement | null>(null)
  const overlayRef = useRef<HTMLDivElement | null>(null)
  // Track whether the overlay div is actually mounted in the DOM.
  // useOverlayPosition calls ResizeObserver.observe internally; passing isOpen:true
  // before the portal has committed causes observe(null) to throw. This flag gates
  // the position hook until the element is present.
  const [isOverlayMounted, setIsOverlayMounted] = useState(false)

  const overlayCallbackRef = useCallback((el: HTMLDivElement | null) => {
    overlayRef.current = el
    setIsOverlayMounted(el !== null)
  }, [])

  const getPositionTarget = useCallback(
    (el: HTMLElement | null) => {
      if (triggerComponent !== 'div' || !el) {
        return el
      }

      const markedPositionTarget = el.querySelector(
        CONTEXT_HELP_POSITION_TARGET_SELECTOR
      )

      if (markedPositionTarget instanceof HTMLElement) {
        return markedPositionTarget
      }

      const firstElementChild = el.firstElementChild

      return firstElementChild instanceof HTMLElement ? firstElementChild : el
    },
    [triggerComponent]
  )

  const triggerCallbackRef = useCallback(
    (el: HTMLElement | null) => {
      triggerRef.current = el
      positionTargetRef.current = getPositionTarget(el)
    },
    [getPositionTarget]
  )

  const syncPositionTarget = useCallback(() => {
    positionTargetRef.current = getPositionTarget(triggerRef.current)
  }, [getPositionTarget])

  // useTooltipTrigger manages opening and closing the tooltip
  const { triggerProps, tooltipProps: triggerTooltipProps } = useTooltipTrigger(
    props,
    state,
    triggerRef
  )

  // useTooltip provides ARIA attributes to the tooltip itself
  const { tooltipProps } = useTooltip(props, state)

  // useOverlayPosition calculates the optimal position for the tooltip.
  // isOpen is guarded by isOverlayMounted so that ResizeObserver.observe is only
  // called once the overlay div has been committed to the DOM by the portal.
  const { overlayProps, placement } = useOverlayPosition({
    targetRef: positionTargetRef,
    overlayRef,
    placement: 'top',
    offset: 8,
    isOpen: state.isOpen && isOverlayMounted
  })

  // If tooltip is explicitly disabled or content is not provided, return children directly
  if (props.isDisabled || !content) {
    return <>{children}</>
  }

  // Use mergeProps to combine the props from both hooks
  const combinedTooltipProps = mergeProps(tooltipProps, triggerTooltipProps)
  const overlayInteractionProps = mergeProps(combinedTooltipProps, overlayProps)
  const buttonAriaLabel = triggerComponent === 'button' ? ariaLabel : undefined

  const triggerElementProps = mergeProps(triggerProps, {
    onFocus: (event: React.FocusEvent<HTMLElement>) => {
      if (triggerComponent === 'div' || event.target === event.currentTarget) {
        syncPositionTarget()
        state.open()
      }
    },
    onMouseEnter: () => {
      if (triggerComponent === 'div' || openOnHover) {
        syncPositionTarget()
        state.open()
      }
    },
    onMouseLeave: () => {
      if (triggerComponent === 'div' || openOnHover) {
        state.close()
      }
    },
    onClick: (event: React.MouseEvent<HTMLElement>) => {
      if (stopClickPropagation) {
        event.stopPropagation()
      }

      if (triggerComponent === 'button') {
        state.open()
      }
    },
    onKeyDown: (event: React.KeyboardEvent<HTMLElement>) => {
      if (triggerComponent === 'button' && event.key === 'Enter') {
        event.preventDefault()
        state.open()
      }
    }
  })

  const tooltipOverlayProps: React.HTMLAttributes<HTMLDivElement> &
    React.AriaAttributes = {
    id: overlayInteractionProps.id,
    role: overlayInteractionProps.role,
    tabIndex: overlayInteractionProps.tabIndex,
    style: overlayInteractionProps.style,
    'aria-hidden': overlayInteractionProps['aria-hidden'],
    onBlur: event => {
      overlayInteractionProps.onBlur?.(event)
    },
    onFocus: event => {
      overlayInteractionProps.onFocus?.(event)
    },
    onMouseDown: event => {
      overlayInteractionProps.onMouseDown?.(event)
    },
    onMouseUp: event => {
      overlayInteractionProps.onMouseUp?.(event)
    },
    onMouseEnter: event => {
      overlayInteractionProps.onMouseEnter?.(event)
    },
    onMouseLeave: event => {
      overlayInteractionProps.onMouseLeave?.(event)
    },
    onPointerDown: event => {
      overlayInteractionProps.onPointerDown?.(event)
    },
    onPointerUp: event => {
      overlayInteractionProps.onPointerUp?.(event)
    },
    onPointerEnter: event => {
      overlayInteractionProps.onPointerEnter?.(event)
    },
    onPointerLeave: event => {
      overlayInteractionProps.onPointerLeave?.(event)
    },
    onTouchStart: event => {
      overlayInteractionProps.onTouchStart?.(event)
    },
    onTouchEnd: event => {
      overlayInteractionProps.onTouchEnd?.(event)
    }
  }

  return (
    <>
      {triggerComponent === 'button' ? (
        <button
          {...triggerElementProps}
          ref={triggerCallbackRef}
          type="button"
          aria-label={buttonAriaLabel}
          data-testid={testId}
          data-testid-key={testIdKey}
          className={cn(
            'cursor-help bg-transparent border-none p-0 m-0 font-inherit text-inherit transition-colors focus-visible:ring-ring focus-visible:outline-none focus-visible:ring-2 focus-visible:rounded-md text-start',
            className
          )}
        >
          {children}
        </button>
      ) : (
        <div
          {...triggerElementProps}
          ref={triggerCallbackRef}
          data-testid={testId}
          data-testid-key={testIdKey}
          className={className}
        >
          {children}
        </div>
      )}
      {state.isOpen &&
        createPortal(
          <div
            {...tooltipOverlayProps}
            ref={overlayCallbackRef}
            data-testid={TestSelectors.webapp.ContextHelpSelectors.tooltip}
            data-testid-key={tooltipTestIdKey ?? testIdKey}
            className="z-50 rounded-md border bg-popover text-popover-foreground shadow-md outline-none data-[entering]:animate-in data-[entering]:fade-in-0 data-[entering]:zoom-in-95 data-[exiting]:animate-out data-[exiting]:fade-out-0 data-[exiting]:zoom-out-95 data-[placement=bottom]:slide-in-from-top-2 data-[placement=left]:slide-in-from-right-2 data-[placement=right]:slide-in-from-left-2 data-[placement=top]:slide-in-from-bottom-2"
            data-placement={placement}
          >
            <div
              className={cn(
                'p-4 outline-0 max-w-sm block break-words',
                contentClassName
              )}
            >
              {content}
            </div>
          </div>,
          document.body
        )}
    </>
  )
}
