import { observer } from 'mobx-react-lite'
import { createPortal } from 'react-dom'
import { DesignSystemProvider } from '../providers/DesignSystemProvider'
import ConnectionLostPage from './ConnectionLostPage'

/**
 * Displays a full-screen connection lost error page
 */
export default observer(function ConnectionLostError() {
  return createPortal(
    <DesignSystemProvider>
      <div className="fixed top-0 left-0 z-[9999] w-screen h-screen bg-token-base-bg-page">
        <div className="root-layout-content flex flex-1 screen:overflow-auto h-screen">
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
})
