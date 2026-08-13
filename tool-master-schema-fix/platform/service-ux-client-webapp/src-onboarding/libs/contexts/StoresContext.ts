import React from 'react'
import type { Nullable } from '@/library-common-resources/types/helpers'
import type { RootStore } from '@/src-onboarding/stores/RootStore'

/**
 * Context that provides onboarding root store.
 */
const StoresContext = React.createContext<Nullable<RootStore>>(null)

export default StoresContext
