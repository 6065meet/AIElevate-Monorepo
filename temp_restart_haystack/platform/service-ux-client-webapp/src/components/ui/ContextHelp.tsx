import { mergeProps } from '@react-aria/utils'
import { useTooltipTriggerState } from '@react-stately/tooltip'
import type { TooltipTriggerProps } from '@react-types/tooltip'
import { type ReactNode, useCallback, useRef, useState } from 'react'
import { useOverlayPosition, useTooltip, useTooltipTrigger } from 'react-aria'
import { createPortal } from 'react-dom'
import { TestSelectors } from '@/library-common-resources/testing'
import { cn } from '@/src/libs/utils'

export interface ContextHelpProps extends TooltipTriggerProps {
  children: ReactNode
  content?: ReactNode
  /** Override the default data-testid for the trigger button */
  testId?: string
  /** Key to append to data-testid-key attribute */
  testIdKey?: string
  /** Class name applied to the trigger button */
  className?: string
  /** Accessible label for the trigger button when text content alone is not descriptive enough */
  ariaLabel?: string
}

export const ContextHelp = ({
  children,
  content,
  testId = TestSelectors.webapp.ContextHelpSelectors.trigger,
  testIdKey,
  className,
  ariaLabel,
  ...props
}: ContextHelpProps) => {
  const state = useTooltipTriggerState(props)
  const triggerRef = useRef(null)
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
    targetRef: triggerRef,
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

  return (
    <>
      {/*
        This is the focusable wrapper. We use a button element for proper
        semantic accessibility. The button is styled to remove default
        button appearance and behave as a transparent wrapper.
      */}
      <button
        {...mergeProps(triggerProps, {
          onFocus: (e: React.FocusEvent<HTMLButtonElement>) => {
            // Prevent focus event from bubbling and opening the tooltip immediately
            if (e.target === e.currentTarget) {
              state.open()
            }
          },
          onClick: () => {
            // Show tooltip immediately on click
            state.open()
          },
          onKeyDown: (e: React.KeyboardEvent<HTMLButtonElement>) => {
            // Ensure Enter key opens tooltip
            if (e.key === 'Enter') {
              e.preventDefault()
              state.open()
            }
          }
        })}
        ref={triggerRef}
        type="button"
        aria-label={ariaLabel}
        data-testid={testId}
        data-testid-key={testIdKey}
        className={cn(
          'cursor-help bg-transparent border-none p-0 m-0 font-inherit text-inherit transition-colors focus-visible:ring-ring focus-visible:outline-none  focus-visible:ring-2 focus-visible:rounded-md text-start',
          className
        )}
      >
        {children}
      </button>
      {state.isOpen &&
        createPortal(
          <div
            {...combinedTooltipProps}
            {...overlayProps}
            ref={overlayCallbackRef}
            data-testid={TestSelectors.webapp.ContextHelpSelectors.tooltip}
            data-testid-key={testIdKey}
            className="z-50 rounded-md border bg-popover text-popover-foreground shadow-md outline-none data-[entering]:animate-in data-[entering]:fade-in-0 data-[entering]:zoom-in-95 data-[exiting]:animate-out data-[exiting]:fade-out-0 data-[exiting]:zoom-out-95 data-[placement=bottom]:slide-in-from-top-2 data-[placement=left]:slide-in-from-right-2 data-[placement=right]:slide-in-from-left-2 data-[placement=top]:slide-in-from-bottom-2"
            data-placement={placement}
          >
            <span className="p-4 outline-0 max-w-sm block">{content}</span>
          </div>,
          document.body
        )}
    </>
  )
}
