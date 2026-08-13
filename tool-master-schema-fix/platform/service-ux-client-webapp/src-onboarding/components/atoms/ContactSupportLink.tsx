import type { PropsWithChildren } from 'react'
import { OnboardingLink } from '@/src-onboarding/components/atoms/OnboardingLink'

const SUPPORT_EMAIL = 'support@ailevate.com'

/**
 * Inline support link. Delegates to OnboardingLink with the support email.
 */
export function ContactSupportLink({
  children
}: PropsWithChildren): React.ReactElement {
  return (
    <OnboardingLink href={`mailto:${SUPPORT_EMAIL}`}>
      {children ?? 'contact Ailevate support'}
    </OnboardingLink>
  )
}
