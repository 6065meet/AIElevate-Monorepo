import { observer } from 'mobx-react-lite'
import { Avatar, BasicMenu, MenuItem } from '@/service-design-system'
import { handleLogoutOnClick } from '@/src-onboarding/components/layout/handlers'
import { useStores } from '@/src-onboarding/hooks/useStores'

/**
 * Returns the first two alphanumeric uppercase characters from an email.
 */
function getAvatarInitials(email: string): string {
  const sanitized = email.replace(/[^a-zA-Z0-9]/g, '')

  if (!sanitized) {
    return 'AI'
  }

  return sanitized.slice(0, 2).toUpperCase()
}

/**
 * User menu shown in the onboarding right rail.
 */
export const OnboardingUserMenu = observer(() => {
  const { authStore } = useStores()

  const initials = getAvatarInitials(
    authStore.profileResponse?.user.email ?? ''
  )

  if (!authStore.isAuthenticated) {
    return null
  }

  return (
    <BasicMenu
      icon={<Avatar fallback={initials} />}
      variant="ghost"
      size="icon"
    >
      <MenuItem onAction={handleLogoutOnClick(authStore)}>Logout</MenuItem>
    </BasicMenu>
  )
})
