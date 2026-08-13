import type { Nullish } from '@/library-common-resources/types/helpers'
import type { UserDomain } from '@/library-common-resources/validators/domains/User'
import { Avatar, BasicMenu, MenuItem } from '@/service-design-system'
import { useStores } from '@/src/hooks/useStores'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'

const getFirstTwoAlphaNumericChars = (str: string) => {
  const alphanumericChars = str.replace(/[^a-zA-Z0-9]/g, '')
  return alphanumericChars.substring(0, 2).toUpperCase()
}
export default function UserMenu({
  user
}: {
  user: Nullish<UserDomain.UserAccount>
}) {
  const { t } = useTypedI18n()
  const { userStore } = useStores()

  if (!user) return null
  if (!user.email) return null

  const emailPrefixFirstTwoChars = getFirstTwoAlphaNumericChars(user.email)
  const logoutManually = () => {
    // prevent user from auto logging back in (in case auto_login in middleware is enabled)
    // this should ONLY occur if the user manually clicks the logout button
    userStore.setIsAutoLoginDisabled(true)

    setTimeout(() => {
      userStore.logout()
    }, 0)
  }

  return (
    <BasicMenu
      icon={<Avatar fallback={emailPrefixFirstTwoChars} />}
      variant="ghost"
      size="icon"
      data-testid="user-menu"
      buttonTestId="user-menu-button"
    >
      <MenuItem onAction={logoutManually} data-testid="user-logout">
        {t('usermenu.logout')}
      </MenuItem>
    </BasicMenu>
  )
}
