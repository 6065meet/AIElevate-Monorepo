import type { FallbackProps } from 'react-error-boundary'
import { ContactSupportLink } from '@/src-onboarding/components/atoms/ContactSupportLink'

/**
 * Full-page error fallback for onboarding rendering exceptions.
 * Logs the error to the console and shows a minimal, user-facing message.
 */
export function OnboardingErrorFallback({ error }: FallbackProps) {
  console.error('[Onboarding] Unhandled rendering error', error)

  return (
    <div className="flex min-h-screen w-full flex-col items-center justify-center bg-white px-6 text-center">
      <h1 className="mb-3 text-xl font-semibold text-gray-900">
        Something went wrong
      </h1>
      <p className="max-w-lg text-sm text-gray-500">
        An unexpected error occurred while loading the onboarding setup. Please
        refresh the page. If the problem persists, <ContactSupportLink />.
      </p>
    </div>
  )
}
