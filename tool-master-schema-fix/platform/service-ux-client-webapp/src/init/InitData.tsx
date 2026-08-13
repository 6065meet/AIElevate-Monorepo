import { observer } from 'mobx-react-lite'
import { useEffect } from 'react'
import { useErrorBoundary } from 'react-error-boundary'
import { useStores } from '@/src/hooks/useStores'
import { useDebugLog } from '../hooks/useDebugLog'
import { usePrefersColorSchemeDark } from '../hooks/usePrefersColorSchemeDark'

export interface InitDataProps extends React.PropsWithChildren {}

/***
 * Initialize data for stores that need it.
 * Only used in the root App component, not it tests to avoid side effects.
 */
export const InitData = observer((props: InitDataProps) => {
  const {
    dashboardStore,
    accountsStore,
    claimFlowStore,
    organizationsStore,
    userStore,
    rbacStore,
    dataPollerStore
  } = useStores()

  const logger = useDebugLog()
  const { showBoundary } = useErrorBoundary()
  const canInitializeAuthenticatedStores =
    userStore.isAuthenticated && userStore.hasValidatedAuthenticatedSession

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
    if (canInitializeAuthenticatedStores) {
      logger.info(
        'InitData: authenticated session validated, initializing stores'
      )

      // Initialize this store-level sync once so computed consumers remain side-effect free.
      dataPollerStore.initializeOrganizationStatusRecoverySync()

      void organizationsStore
        .init({ throwOnFailure: true })
        .then(() => {
          logger.info('InitData: organizationsStore initialized')
          dashboardStore.init()
          logger.info('InitData: dashboardStore initialized')
          accountsStore.init()
          logger.info('InitData: accountsStore initialized')
          claimFlowStore.init()
          logger.info('InitData: claimFlowStore initialized')

          if (rbacStore.userCanAccessRoute('/ehr-connection')) {
            // Start organization status polling after organizationsStore is initialized
            dataPollerStore.startOrganizationStatusPoller()
            logger.info('InitData: organization status polling started')
          }
        })
        .catch(error => {
          logger.error(
            'InitData: organizationsStore failed to initialize',
            error
          )
          showBoundary(error)
        })

      // Set up window focus listener to refetch organizations
      const handleWindowFocus = () => {
        organizationsStore.handleWindowFocus()
      }

      window.addEventListener('focus', handleWindowFocus)

      // Cleanup function to remove the event listener
      return () => {
        window.removeEventListener('focus', handleWindowFocus)
      }
    }

    logger.info(
      'InitData: skipping authenticated store initialization until session validation completes'
    )

    // Stop polling if conditions aren't met
    dataPollerStore.stopOrganizationStatusPoller()
    logger.info('InitData: organization status polling stopped')
  }, [canInitializeAuthenticatedStores, showBoundary])

  return props.children
})
