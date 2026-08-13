import { DisplaySelectors } from './Display'
import { EyebrowSelectors } from './Eyebrow'
import { HeadlineSelectors } from './Headline'

/**
 * Typography Component Selectors
 */
export const TypographySelectors = {
  eyebrow: EyebrowSelectors,
  headline: HeadlineSelectors,
  display: DisplaySelectors,
  heading: {
    root: 'heading--root'
  },
  list: {
    root: 'list--root'
  },
  paragraph: {
    root: 'paragraph--root'
  },
  text: {
    root: 'text--root'
  },
  pageTitle: {
    root: 'page-title--root'
  }
} as const
