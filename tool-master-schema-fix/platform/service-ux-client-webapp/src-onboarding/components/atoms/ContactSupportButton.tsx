import { Button } from '@/service-design-system'

const SUPPORT_EMAIL = 'support@ailevate.com'

/**
 * Reusable "Contact Ailevate support" button that opens the default mail client.
 */
export function ContactSupportButton(): React.ReactElement {
  return (
    <Button
      variant="outline"
      onClick={() => {
        window.location.href = `mailto:${SUPPORT_EMAIL}`
      }}
    >
      Contact Ailevate support
    </Button>
  )
}
