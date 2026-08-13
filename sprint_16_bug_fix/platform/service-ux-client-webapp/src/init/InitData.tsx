import { observer } from 'mobx-react-lite'
import { useEffect } from 'react'
import { useStores } from '@/src/hooks/useStores'
import { useDebugLog } from '../hooks/useDebugLog'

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
    organizationFilterStore,
    userStore
  } = useStores()
  const logger = useDebugLog()

  useEffect(() => {
    logger.info('InitData: initializing userStore')
    userStore.init()
  }, [])
  useEffect(() => {
    if (userStore.isAuthenticated) {
      logger.info('InitData: user is authenticated, initializing stores')
      organizationFilterStore.init().then(() => {
        logger.info('InitData: organizationFilterStore initialized')
        dashboardStore.init()
        logger.info('InitData: dashboardStore initialized')
        accountsStore.init()
        logger.info('InitData: accountsStore initialized')
        claimFlowStore.init()
        logger.info('InitData: claimFlowStore initialized')
      })
    } else {
      logger.info(
        'InitData: user is not authenticated, skipping store initialization'
      )
    }
  }, [userStore.isAuthenticated])

  return props.children
})
