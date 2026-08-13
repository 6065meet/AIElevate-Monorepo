import type * as AccordionPrimitive from '@radix-ui/react-accordion'
import * as React from 'react'
import {
  Accordion as JollyAccordion,
  AccordionContent as JollyAccordionContent,
  AccordionItem as JollyAccordionItem,
  AccordionTrigger as JollyAccordionTrigger
} from '@/service-design-system/components/ui/accordion'
import { AccordionSelectors } from '@/service-design-system/selectors/components'
import { getTestIdKey } from '@/service-design-system/selectors/helpers/getTestIdKey'

export type AccordionProps = (
  | AccordionPrimitive.AccordionSingleProps
  | AccordionPrimitive.AccordionMultipleProps
) & {
  testId?: string
  testIdKey?: string
}

export interface AccordionItemProps
  extends React.ComponentPropsWithoutRef<typeof JollyAccordionItem> {
  testId?: string
  testIdKey?: string
}

export interface AccordionTriggerProps
  extends React.ComponentPropsWithoutRef<typeof JollyAccordionTrigger> {
  testId?: string
  testIdKey?: string
}

export interface AccordionContentProps
  extends React.ComponentPropsWithoutRef<typeof JollyAccordionContent> {
  testId?: string
  testIdKey?: string
}

export const Accordion = React.forwardRef<
  React.ElementRef<typeof JollyAccordion>,
  AccordionProps
>(({ testId, testIdKey, ...props }, forwardedRef) => {
  const ref = forwardedRef
  return (
    <JollyAccordion
      ref={ref}
      data-testid={testId ?? AccordionSelectors.root}
      data-testid-key={getTestIdKey(testIdKey, props)}
      {...props}
    />
  )
})
Accordion.displayName = 'Accordion'

export const AccordionItem = React.forwardRef<
  React.ElementRef<typeof JollyAccordionItem>,
  AccordionItemProps
>(({ testId, testIdKey, ...props }, forwardedRef) => {
  const ref = forwardedRef
  return (
    <JollyAccordionItem
      ref={ref}
      data-testid={testId ?? AccordionSelectors.item}
      data-testid-key={getTestIdKey(testIdKey, props)}
      {...props}
    />
  )
})
AccordionItem.displayName = 'AccordionItem'

export const AccordionTrigger = React.forwardRef<
  React.ElementRef<typeof JollyAccordionTrigger>,
  AccordionTriggerProps
>(({ testId, testIdKey, ...props }, forwardedRef) => {
  const ref = forwardedRef
  return (
    <JollyAccordionTrigger
      ref={ref}
      data-testid={testId ?? AccordionSelectors.trigger}
      data-testid-key={getTestIdKey(testIdKey, props)}
      {...props}
    />
  )
})
AccordionTrigger.displayName = 'AccordionTrigger'

export const AccordionContent = React.forwardRef<
  React.ElementRef<typeof JollyAccordionContent>,
  AccordionContentProps
>(({ testId, testIdKey, ...props }, forwardedRef) => {
  const ref = forwardedRef
  return (
    <JollyAccordionContent
      ref={ref}
      data-testid={testId ?? AccordionSelectors.content}
      data-testid-key={getTestIdKey(testIdKey, props)}
      {...props}
    />
  )
})
AccordionContent.displayName = 'AccordionContent'
