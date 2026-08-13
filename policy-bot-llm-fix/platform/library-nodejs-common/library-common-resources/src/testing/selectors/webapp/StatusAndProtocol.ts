/**
 * Status and Protocol Component Selectors
 * Webapp-specific component for displaying status and protocol information.
 */

export const StatusAndProtocolSelectors = {
  /** Container */
  container: 'status-and-protocol--container',
  status: {
    /** Status section */
    section: 'status-and-protocol--status-section',
    /** Status label */
    label: 'status-and-protocol--status-label',
    /** Status value */
    value: 'status-and-protocol--status-value'
  },
  protocol: {
    /** Protocol section */
    section: 'status-and-protocol--protocol-section',
    /** Protocol label */
    label: 'status-and-protocol--protocol-label',
    /** Protocol value */
    value: 'status-and-protocol--protocol-value'
  }
} as const
