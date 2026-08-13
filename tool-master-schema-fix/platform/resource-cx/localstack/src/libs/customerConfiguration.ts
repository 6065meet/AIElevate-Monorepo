import type { Arguments } from '@/src/types'

/**
 * Restricts the currently supported non-ailevate customer mode.
 */
export function assertSupportedCustomerConfiguration(args: Arguments): void {
  if (args.customer === 'ailevate') {
    return
  }

  if (args.preset !== 'cx' || args.env !== 'prod') {
    throw new Error(
      'Non-ailevate customers are currently only supported with --preset cx --env prod.'
    )
  }
}
