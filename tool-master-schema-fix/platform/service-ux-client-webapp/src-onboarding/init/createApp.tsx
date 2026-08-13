import { createRoot } from 'react-dom/client'
import { RouterProvider } from 'react-router-dom'
import { createEnvironment } from '@/src-onboarding/environment/createEnvironment'
import StoresContext from '@/src-onboarding/libs/contexts/StoresContext'
import { router } from '@/src-onboarding/routes/router'
import { RootStore } from '@/src-onboarding/stores/RootStore'

/**
 * Initializes onboarding environment and mounts onboarding app.
 */
export async function createApp(): Promise<void> {
  const rootContainer = document.getElementById('root')

  if (!rootContainer) {
    throw new Error('Root node container not found')
  }

  const environment = await createEnvironment()
  const rootStore = new RootStore(environment)

  // for debugging purposes
  window.__ROOT_STORE = rootStore

  createRoot(rootContainer).render(
    <StoresContext.Provider value={rootStore}>
      <RouterProvider router={router} />
    </StoresContext.Provider>
  )
}
