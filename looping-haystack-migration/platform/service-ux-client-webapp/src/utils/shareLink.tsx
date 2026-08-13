import { TextField } from '@/service-design-system'
import type { useToast } from '@/src/hooks/useToast'

/**
 * Options for the shareLink function
 */
export interface ShareLinkOptions {
  /** The URL to copy to the clipboard */
  url: string
  /** The toast function from useToast hook */
  toast: ReturnType<typeof useToast>['toast']
  /** Success toast title (e.g., "Link Copied!") */
  successTitle: string
  /** Error toast title (e.g., "Failed to Copy Link") */
  errorTitle: string
  /** Error toast description text */
  errorDescription: string
  /** Aria label for the error text field */
  errorTextFieldLabel: string
}

/**
 * Utility function to copy a URL to the clipboard and show appropriate toast notifications.
 *
 * @example
 * ```tsx
 * import { shareLink } from '@/src/utils/shareLink'
 *
 * const { t } = useTypedI18n()
 * const { toast } = useToast()
 *
 * const handleShare = () => {
 *   shareLink({
 *     url: window.location.href,
 *     toast,
 *     successTitle: t('routes.dashboard.tools.shareReport.successToast.title'),
 *     errorTitle: t('routes.dashboard.tools.shareReport.errorToast.title'),
 *     errorDescription: t('routes.dashboard.tools.shareReport.errorToast.description'),
 *     errorTextFieldLabel: t('routes.dashboard.tools.shareReport.errorToast.textfield.label')
 *   })
 * }
 * ```
 */
export function shareLink({
  url,
  toast,
  successTitle,
  errorTitle,
  errorDescription,
  errorTextFieldLabel
}: ShareLinkOptions) {
  navigator.clipboard
    .writeText(url)
    .then(() => {
      toast({
        title: successTitle,
        variant: 'success'
      })
    })
    .catch(() => {
      // Show a toast with a text field for manual copying if clipboard API fails
      toast({
        title: errorTitle,
        description: (
          <>
            <p>{errorDescription}</p>
            <TextField
              onFocus={e => {
                e.target.select()
              }}
              value={url}
              autoFocus
              aria-label={errorTextFieldLabel}
            />
          </>
        ),
        variant: 'destructive'
      })
    })
}
