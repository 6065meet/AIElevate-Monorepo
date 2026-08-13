import React from 'react'
import type { RootStore } from '@/web/stores/RootStore'

/**
 * React context carrying the app root store.
 */
const ContextStores = React.createContext<RootStore | null>(null)

export default ContextStores
