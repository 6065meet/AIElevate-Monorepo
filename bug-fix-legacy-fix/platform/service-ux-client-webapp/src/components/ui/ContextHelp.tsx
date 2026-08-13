import { mergeProps } from '@react-aria/utils'
import { useTooltipTriggerState } from '@react-stately/tooltip'
import type { TooltipTriggerProps } from '@react-types/tooltip'
import { type ReactNode, useRef } from 'react'
import { useTooltip, useTooltipTrigger } from 'react-aria'
import { TestSelectors } from '@/library-common-resources/testing'

export interface ContextHelpProps extends TooltipTriggerProps {
  children: ReactNode
  content?: ReactNode
  isTooltipEnabled?: boolean
  /** Override the default data-testid for the trigger button */
  testId?: string
  /** Key to append to data-testid-key attribute */
  testIdKey?: string
}

export const ContextHelp = ({
  children,
  content,
  isTooltipEnabled = true,
  testId = TestSelectors.webapp.ContextHelpSelectors.trigger,
  testIdKey,
  ...props
}: ContextHelpProps) => {
  const state = useTooltipTriggerState(props)
  const ref = useRef(null)
  // useTooltipTrigger manages opening and closing the tooltip
  const { triggerProps, tooltipProps: triggerTooltipProps } = useTooltipTrigger(
    props,
    state,
    ref
  )

  // useTooltip provides ARIA attributes to the tooltip itself
  const { tooltipProps } = useTooltip(props, state)
  // If tooltip is explicitly disabled or content is not provided, return children directly
  if (!isTooltipEnabled || !content) {
    return <>{children}</>
  }
  // Use mergeProps to combine the props from both hooks
  const combinedTooltipProps = mergeProps(tooltipProps, triggerTooltipProps)

  return (
    <div className="relative inline-block">
      {/* 
        This is the focusable wrapper. We use a button element for proper
        semantic accessibility. The button is styled to remove default
        button appearance and behave as a transparent wrapper.
      */}
      <button
        {...triggerProps}
        ref={ref}
        type="button"
        data-testid={testId}
        data-testid-key={testIdKey}
        className="cursor-help bg-transparent border-none p-0 m-0 font-inherit text-inherit transition-colors focus-visible:ring-ring focus-visible:outline-none  focus-visible:ring-2 focus-visible:rounded-md"
        onFocus={e => {
          // Prevent focus event from bubbling and opening the tooltip immediately
          if (e.target === e.currentTarget) {
            state.open()
          }
        }}
        onClick={() => {
          // Show tooltip immediately on click
          state.open()
        }}
        onKeyDown={e => {
          // Ensure Enter key opens tooltip
          if (e.key === 'Enter') {
            e.preventDefault()
            state.open()
          }
        }}
      >
        {children}
      </button>
      {state.isOpen && (
        <div
          {...combinedTooltipProps}
          data-testid={TestSelectors.webapp.ContextHelpSelectors.tooltip}
          data-testid-key={testIdKey}
          className="absolute z-50 rounded-md border bg-popover text-popover-foreground shadow-md outline-none data-[entering]:animate-in data-[entering]:fade-in-0 data-[entering]:zoom-in-95 data-[exiting]:animate-out data-[exiting]:fade-out-0 data-[exiting]:zoom-out-95 data-[placement=bottom]:slide-in-from-top-2 data-[placement=left]:slide-in-from-right-2 data-[placement=right]:slide-in-from-left-2 data-[placement=top]:slide-in-from-bottom-2"
          style={{
            // Position the tooltip dynamically above the trigger
            top: '8px',
            left: '50%',
            transform: 'translate(-50%, -100%)'
          }}
        >
          <span className="p-4 outline-0 max-w-sm">{content}</span>
        </div>
      )}
    </div>
  )
}
