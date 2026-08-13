/**
 * Misc Component Selectors
 */
export const MiscSelectors = {
  status: {
    container: 'status--container',
    icon: 'status--icon',
    label: 'status--label'
  },
  skeleton: {
    root: 'skeleton--root'
  },
  boxLabel: {
    container: 'box-label--container',
    label: 'box-label--label',
    iconBefore: 'box-label--icon-before',
    iconAfter: 'box-label--icon-after'
  },
  displayValue: {
    fallbackContainer: 'display-value--fallback'
  },
  styledIcon: {
    container: 'styled-icon--container',
    icon: 'styled-icon--icon'
  }
} as const
