import { observer } from 'mobx-react-lite'
import { createPortal } from 'react-dom'
import { useStores } from '@/src/hooks/useStores'
import { DesignSystemProvider } from '../providers/DesignSystemProvider'
import ConnectionLostPage from './ConnectionLostPage'
import ConnectionLostSidebar from './ConnectionLostSidebar'

/**
 * Component that monitors for connection lost state and shows
 * a full layout with collapsed sidebar and connection lost page
 */
export default observer(function ConnectionLostMonitor() {
  const { userStore } = useStores()

  // If connection is lost, render a complete layout with collapsed sidebar
  if (userStore.isConnectionLost) {
    console.log(
      '🔴 ConnectionLostMonitor: Connection lost detected, showing ConnectionLostPage'
    )
    return createPortal(
      <DesignSystemProvider>
        <div className="fixed top-0 left-0 z-[9999] w-screen h-screen bg-[#F5F5F5] dark:bg-[#2E2E2E]">
          <div className="root-layout-content flex flex-1 screen:overflow-auto h-screen">
            <ConnectionLostSidebar />
            <div className="flex flex-col flex-1 h-full">
              <main className="flex-1 h-full screen:overflow-auto flex flex-col">
                <ConnectionLostPage />
              </main>
            </div>
          </div>
        </div>
      </DesignSystemProvider>,
      document.body
    )
  }

  return null // This component doesn't render anything when connection is fine
})
