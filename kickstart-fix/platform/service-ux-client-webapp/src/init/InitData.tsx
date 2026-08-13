import { observer } from 'mobx-react-lite'
import { useEffect } from 'react'
import { useStores } from '@/src/hooks/useStores'
import { SiteMode } from '../enums/SiteMode'
import { useDebugLog } from '../hooks/useDebugLog'
import { usePrefersColorSchemeDark } from '../hooks/usePrefersColorSchemeDark'

export interface InitDataProps extends React.PropsWithChildren {}

const EHR_CONNECTION_ROUTE = '/ehr-connection' as const
/***
 * Initialize data for stores that need it.
 * Only used in the root App component, not it tests to avoid side effects.
 */
export const InitData = observer((props: InitDataProps) => {
  const {
    onboardingStore,
    dashboardStore,
    accountsStore,
    claimFlowStore,
    organizationFilterStore,
    userStore,
    rootStore,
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
    document.body.classList.toggle('dark', prefersDark)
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

        if (userStore.currentUserCanAccessRoute(EHR_CONNECTION_ROUTE)) {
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
