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
 * Converts a relative URL to an absolute URL using window.location
 * @param url - The URL to convert (can be relative or absolute)
 * @returns An absolute URL
 */
function ensureAbsoluteUrl(url: string): string {
  // Check if URL already has a schema (http:// or https://)
  if (url.match(/^https?:\/\//i)) {
    return url
  }

  // If URL doesn't start with /, add it
  const normalizedPath = url.startsWith('/') ? url : `/${url}`

  // Construct absolute URL from current window.location
  const { protocol, host } = window.location
  return `${protocol}//${host}${normalizedPath}`
}

/**
 * Utility function to copy a URL to the clipboard and show appropriate toast notifications.
 * Automatically converts relative URLs to absolute URLs for sharing.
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
 *     url: '/dashboard/report/123', // Relative URL will be converted to absolute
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
  // Ensure URL is absolute before copying to clipboard
  const absoluteUrl = ensureAbsoluteUrl(url)

  navigator.clipboard
    .writeText(absoluteUrl)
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
              value={absoluteUrl}
              autoFocus
              aria-label={errorTextFieldLabel}
            />
          </>
        ),
        variant: 'destructive'
      })
    })
}
