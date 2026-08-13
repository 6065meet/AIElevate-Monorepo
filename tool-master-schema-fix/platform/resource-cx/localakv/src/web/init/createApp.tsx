import { RouterProvider } from '@tanstack/react-router'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import ContextStores from '@/web/contexts/ContextStores'
import { router } from '@/web/init/router'
import { createRootStore } from '@/web/stores/RootStore'

/**
 * Bootstraps and renders the web application.
 */
export function createApp() {
  const rootContainer = document.getElementById('root')

  if (!rootContainer) {
    throw new Error('Root container not found')
  }

  const rootStore = createRootStore()

  createRoot(rootContainer).render(
    <StrictMode>
      <ContextStores.Provider value={rootStore}>
        <RouterProvider router={router} />
      </ContextStores.Provider>
    </StrictMode>
  )
}
