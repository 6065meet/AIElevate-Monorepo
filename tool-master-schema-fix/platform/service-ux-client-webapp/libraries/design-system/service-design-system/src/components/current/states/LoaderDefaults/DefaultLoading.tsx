import type { ReactNode } from 'react'
import { LoadingSpinner } from '@/service-design-system/components/current/animations/LoadingSpinner'
import { useDefaultLoadingTranslations } from '@/service-design-system/lib/translations'
import { cn } from '@/service-design-system/lib/utils'
import { DefaultLoadingSelectors } from '@/service-design-system/selectors/components'

const DEFAULT_LOADING_LABEL = 'Loading…'

export interface DefaultLoadingProps {
  /** Override the default loading label (defaults to the defaultLoading translations) */
  label?: ReactNode
  /** Optional custom CSS class for the container */
  className?: string
  /** Override the default data-testid selector */
  testId?: string
  /** Set the data-testid-key attribute */
  testIdKey?: string
}

/**
 * Default loading component used by Loader and QueryLoader
 * Displays a centered loading animation with a translatable label
 */
export function DefaultLoading({
  label,
  className,
  testId,
  testIdKey
}: DefaultLoadingProps) {
  const { translations } = useDefaultLoadingTranslations()

  return (
    <div
      data-attr-name="DefaultLoading"
      data-testid={testId ?? DefaultLoadingSelectors.container}
      data-testid-key={testIdKey}
      className={cn('flex items-center justify-center p-8 h-full', className)}
    >
      <div className="flex flex-col items-center gap-3">
        <LoadingSpinner width="40px" />
        <div
          className="text-muted-foreground"
          data-testid={DefaultLoadingSelectors.label}
        >
          {label ?? translations.loadingLabel ?? DEFAULT_LOADING_LABEL}
        </div>
      </div>
    </div>
  )
}
