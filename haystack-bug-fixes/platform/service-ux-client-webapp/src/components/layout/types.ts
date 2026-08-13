import type { TranslationTokens } from '@/src/libs/i18n/types'

export interface RootLayoutWrapperProps {
  children: React.ReactNode
  forceRouteId?: string
  forceTokens?: TranslationTokens
  header?: React.ReactNode
  sidebar?: React.ReactNode
}
