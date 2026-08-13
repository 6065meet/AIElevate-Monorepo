import React from 'react'
import type { Nullable } from '@/library-common-resources/types/helpers'
import type { RootStore } from '../stores/RootStore'

/**
 * Provide the root store to the app.
 */
const ContextStores = React.createContext<Nullable<RootStore>>(null)

export default ContextStores
