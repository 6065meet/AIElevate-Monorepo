import type { RegisteredRouter, ToPathOption } from '@tanstack/react-router'

/**
 * Type for all valid route paths from TanStack Router
 * This type ensures type safety when working with route paths throughout the application
 */
export type ValidRoutePath = ToPathOption<RegisteredRouter, '/', '/'>
