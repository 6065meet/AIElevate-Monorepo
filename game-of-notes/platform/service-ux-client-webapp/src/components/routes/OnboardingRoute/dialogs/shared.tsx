import { OnboardingWelcomeDialogSelectors } from '@/library-common-resources/testing/selectors/webapp'
import { Paragraph } from '@/service-design-system'
import { cn } from '@/src/libs/utils'

export const OnboardingModalHeading = ({
  icon,
  title,
  description,
  id,
  variant = 'default'
}: {
  icon?: React.ReactNode
  title?: React.ReactNode
  description?: React.ReactNode
  id?: string
  variant?: 'default' | 'centered'
}) => {
  if (!title && !description && !icon) return null
  return (
    <div
      className={cn('flex flex-col gap-4', {
        'items-center': variant === 'centered'
      })}
      id={id}
    >
      {icon && <div>{icon}</div>}
      {(title || description) && (
        <div
          className={cn('flex flex-col gap-2', {
            'items-center text-center': variant === 'centered'
          })}
        >
          {title && <OnboardingModalTitle>{title}</OnboardingModalTitle>}
          {description && (
            <OnboardingModalDescription>
              {description}
            </OnboardingModalDescription>
          )}
        </div>
      )}
    </div>
  )
}

export const OnboardingModalTitle = ({
  children
}: {
  children: React.ReactNode
}) => {
  return (
    <div className="scroll-m-20 text-foreground -tracking-[0.009rem] font-semibold text-[1.5rem] leading-[130%]">
      {children}
    </div>
  )
}

export const OnboardingModalDescription = ({
  children
}: {
  children: React.ReactNode
}) => {
  return (
    <Paragraph data-testid={OnboardingWelcomeDialogSelectors.description}>
      {children}
    </Paragraph>
  )
}
