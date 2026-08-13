import { createContext } from 'react'

interface BasicTagRenderContextValue {
  isDisabled?: boolean
  isInteractive?: boolean
}

const BasicTagRenderContext = createContext<BasicTagRenderContextValue | null>(
  null
)

export { BasicTagRenderContext, type BasicTagRenderContextValue }
