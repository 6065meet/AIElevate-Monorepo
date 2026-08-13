/**
 * DescriptionList Component Selectors
 */
export const DescriptionListSelectors = {
  container: 'description-list--container',
  labels: {
    container: 'description-list--labels-container',
    term: 'description-list--labels-term',
    details: 'description-list--labels-details'
  },
  item: {
    container: 'definition-item--container',
    term: 'definition-term--term',
    details: 'definition-details--details'
  }
} as const
