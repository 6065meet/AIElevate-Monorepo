/**
 * Datastore Connection Route Selectors
 * Selectors for the datastore connection setup and bootstrap process
 */

export const DatastoreBootstrapDialogSelectors = {
  /** Bootstrap dialog container */
  dialog: 'datastore-bootstrap-dialog',
  /** Loading animation during bootstrap */
  animation: 'datastore-bootstrap-animation'
} as const

export const DatastoreUpdatedModalSelectors = {
  /** Datastore updated modal container */
  modal: 'datastore-updated-modal'
} as const
