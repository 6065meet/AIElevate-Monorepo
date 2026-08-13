import type { ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { Button } from '@/service-design-system/components/current/buttons/Button'
import { ErrorPageTemplateSelectors } from '@/service-design-system/selectors/components'

export interface ErrorPageTemplateProps {
  title: ReactNode
  subtitle: ReactNode
  buttonText: ReactNode
  /**
   * What the action button does:
   * - 'reload' reloads the current page
   * - 'back' navigates to the same-origin referrer, or '/' as a fallback
   * - a function for custom behavior
   * @default 'back'
   */
  buttonBehavior?: 'reload' | 'back' | (() => void)
  /**
   * When true the page renders inline (flex child); otherwise it is rendered
   * into a full-screen portal on document.body
   * @default false
   */
  embedded?: boolean
  /** Override the default data-testid selector */
  testId?: string
  /**
   * Illustration column content — e.g. a Lottie animation with fallback
   * handling (owned by the consumer)
   */
  animation?: ReactNode
  /**
   * Slot rendered before the action button — e.g. a contact-support link
   */
  supportLink?: ReactNode
  /**
   * Document head management slot — e.g. a theme/document-title template
   */
  head?: ReactNode
}

/**
 * Full-page error layout: title, subtitle, support link + action button on the
 * left, an illustration on the right. Renders into a portal unless `embedded`.
 */
export const ErrorPageTemplate = ({
  title,
  subtitle,
  buttonText,
  buttonBehavior = 'back',
  embedded = false,
  testId,
  animation,
  supportLink,
  head
}: ErrorPageTemplateProps) => {
  const handleButtonClick = () => {
    if (typeof buttonBehavior === 'function') {
      buttonBehavior()
    } else if (buttonBehavior === 'reload') {
      window.location.reload()
    } else {
      // Default 'back' behavior
      if (
        document.referrer &&
        new URL(document.referrer).origin === window.location.origin
      ) {
        window.location.href = document.referrer
      } else {
        window.location.href = '/'
      }
    }
  }

  const content = (
    <div
      data-testid={testId ?? ErrorPageTemplateSelectors.container}
      className={
        embedded
          ? 'flex flex-1 w-full bg-token-base-bg'
          : 'fixed top-0 left-0 z-[9999] w-screen h-screen bg-token-base-bg'
      }
    >
      {head}
      <div
        className={
          embedded
            ? 'md:grid md:grid-cols-2 md:gap-4 md:items-center md:justify-center max-w-[52.6875rem] mx-auto min-h-full w-full flex-1'
            : 'md:grid md:grid-cols-2 md:gap-4 md:items-center md:justify-center max-w-[52.6875rem] mx-auto h-full '
        }
      >
        <div className="p-[2.5rem] flex flex-col gap-[2.5rem] ">
          <h1 className="text-[2rem] leading-[130%] tracking-[-0.036rem]">
            {title}
          </h1>
          <p className="text-[1.1rem] leading-[150%]">{subtitle}</p>
          <p className="flex gap-6">
            {supportLink}
            <Button onClick={handleButtonClick}>{buttonText}</Button>
          </p>
        </div>
        <div>{animation}</div>
      </div>
    </div>
  )

  if (embedded) {
    return content
  }

  return createPortal(content, document.body)
}
