import { observer } from 'mobx-react-lite'
import { useEffect } from 'react'
import { useStores } from '@/src/hooks/useStores'
import { SiteMode } from '../enums/SiteMode'
import { useDebugLog } from '../hooks/useDebugLog'
import { usePrefersColorSchemeDark } from '../hooks/usePrefersColorSchemeDark'
import { ROUTES } from '../routes/config/routeConstants'

export interface InitDataProps extends React.PropsWithChildren {}

/***
 * Initialize data for stores that need it.
 * Only used in the root App component, not it tests to avoid side effects.
 */
export const InitData = observer((props: InitDataProps) => {
  const {
    rootStore,
    onboardingStore,
    dashboardStore,
    accountsStore,
    claimFlowStore,
    organizationFilterStore,
    userStore,
    rbacStore,
    dataPollerStore
  } = useStores()

  const logger = useDebugLog()
  const siteMode = rootStore.siteMode

  // get the dark mode value based on the user preference
  // call useEffect to set the body class to dark or light
  const prefersDark = usePrefersColorSchemeDark()

  useEffect(() => {
    logger.info(
      'InitData: toggling document body class `dark` based on prefersDark:',
      prefersDark
    )
    // Instead of relying on the design system to detect dark mode,
    // we set the body class directly here to ensure consistency across the app.
    // the design system hook `useDarkMode` checks for these classes first,
    // so this will ensure that components using that hook
    // will render correctly according to the user's preference (dark or light).
    // We do not yet have these preferences stored server-side or in user settings,
    // so this is purely based on the user's system preference.

    const html = document.documentElement
    const body = document.body

    // `dark` class: enables dark mode when using `useDarkMode` hook from the design system
    body.classList.toggle('dark', prefersDark)
    html.classList.toggle('dark', prefersDark)
    // `light` class: forces light mode when using `useDarkMode` hook from the design system
    body.classList.toggle('light', !prefersDark)
    html.classList.toggle('light', !prefersDark)
  }, [prefersDark])

  useEffect(() => {
    logger.info('InitData: initializing userStore')
    userStore.init()
  }, [])

  useEffect(() => {
    if (
      userStore.isAuthenticated &&
      !onboardingStore.onboardingSteps &&
      !onboardingStore.isLoading
    ) {
      logger.info(
        'InitData: loading onboarding steps because they are not loaded yet even though user is authenticated'
      )
      onboardingStore.loadOnboardingSteps()
      return
    }

    if (userStore.isAuthenticated && siteMode === SiteMode.NORMAL) {
      logger.info('InitData: user is authenticated, initializing stores')
      organizationFilterStore.init().then(() => {
        logger.info('InitData: organizationFilterStore initialized')
        dashboardStore.init()
        logger.info('InitData: dashboardStore initialized')
        accountsStore.init()
        logger.info('InitData: accountsStore initialized')
        claimFlowStore.init()
        logger.info('InitData: claimFlowStore initialized')

        if (rbacStore.userCanAccessRoute(ROUTES.EHR_CONNECTION)) {
          // Start organization status polling after organizationFilterStore is initialized
          dataPollerStore.startOrganizationStatusPoller()
          logger.info('InitData: organization status polling started')
        }
      })

      // Set up window focus listener to refetch organizations
      const handleWindowFocus = () => {
        organizationFilterStore.handleWindowFocus()
      }

      window.addEventListener('focus', handleWindowFocus)

      // Cleanup function to remove the event listener
      return () => {
        window.removeEventListener('focus', handleWindowFocus)
      }
    }

    logger.info(
      'InitData: skipping store initialization because' +
        (userStore.isAuthenticated
          ? ' siteMode is not NORMAL'
          : ' user is not authenticated')
    )

    // Stop polling if conditions aren't met
    dataPollerStore.stopOrganizationStatusPoller()
    logger.info('InitData: organization status polling stopped')
  }, [userStore.isAuthenticated, siteMode])

  return props.children
})
