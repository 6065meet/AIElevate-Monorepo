import type { IEnvironment } from '@/src/environment/types'

declare global {
  namespace Express {
    interface Locals {
      environment: IEnvironment
      // Prevent using other non-defined properties
      [key: string]: never
    }
  }
}
