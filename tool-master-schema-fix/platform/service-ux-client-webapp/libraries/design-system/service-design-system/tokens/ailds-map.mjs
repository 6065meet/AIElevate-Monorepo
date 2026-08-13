/**
 * AILDS → Figma token bridge mapping (AI-14917).
 *
 * Keys are the legacy AILDS custom properties (consumed as hsl(var(--x))
 * throughout tailwind.config.mts); values are token paths in
 * tokens/figma/tokens.json, resolved per mode by build-tokens.mjs and
 * emitted as HSL triplets into src/tokens/generated/ailds-bridge.css.
 *
 * This file is the human-reviewed intent mapping — values flow from Figma.
 * Unmapped legacy vars (see UNMAPPED below) keep their hand-written values.
 */

export const AILDS_BRIDGE = {
  // Surfaces & text
  background: 'tokens.base.bg',
  foreground: 'tokens.base.text',
  'dialog-background': 'tokens.base.bg-drawer',
  card: 'tokens.base.card',
  'card-foreground': 'tokens.base.text',
  popover: 'tokens.base.tooltip-bg',
  'popover-foreground': 'tokens.base.text',
  border: 'tokens.base.border',
  input: 'tokens.base.border',
  ring: 'tokens.base.text',
  muted: 'tokens.neutral.bg-50',
  'muted-foreground': 'text.muted',
  accent: 'tokens.nav.hover-bg',
  'accent-foreground': 'tokens.base.text',

  // Primary button family
  primary: 'tokens.button.primary.primary-bg',
  'primary-foreground': 'tokens.button.text-base',
  'primary-hover': 'tokens.button.primary.primary-active-bg',
  'primary-hover-foreground': 'tokens.button.text-base',
  'primary-outline-hover': 'tokens.button.light-primary.light-primary-active-bg',
  'primary-outline-hover-foreground': 'tokens.button.light-primary.light-primary-text',
  'primary-disabled': 'tokens.disabled.disabled-bg',
  'primary-disabled-foreground': 'tokens.disabled.disabled-text-icon',

  // Secondary button family (the purple → navy shift lands here)
  secondary: 'tokens.button.secondary.primary-bg',
  'secondary-foreground': 'tokens.button.text-base',
  'secondary-hover': 'tokens.button.secondary.primary-active-bg',
  'secondary-hover-foreground': 'tokens.button.text-base',
  'secondary-outline-hover': 'tokens.button.light-secondary.light-primary-active-bg',
  'secondary-outline-hover-foreground': 'tokens.button.light-secondary.light-primary-text',
  'secondary-disabled': 'tokens.disabled.disabled-bg',
  'secondary-disabled-foreground': 'tokens.disabled.disabled-text-icon',

  // Destructive button family.
  // NOTE: foregrounds deliberately use button.text-base, NOT
  // button.destruct.destruct-text — that token is mis-aliased in Figma to
  // disabled gray (1.3–1.9:1 on red; see token-diff.md §7). Switch to the
  // Figma token once design fixes the alias.
  destructive: 'tokens.button.destruct.destruct-bg',
  'destructive-foreground': 'tokens.button.text-base',
  'destructive-hover': 'tokens.button.destruct.destruct-hover-bg',
  'destructive-hover-foreground': 'tokens.button.text-base',
  'destructive-outline-hover': 'tokens.button.light-destruct.light-destruct-hover-bg',
  'destructive-outline-hover-foreground': 'tokens.button.light-destruct.light-destruct-text',
  'destructive-disabled': 'tokens.disabled.disabled-bg',
  'destructive-disabled-foreground': 'tokens.disabled.disabled-text-icon',

  // Outline/mono button family
  outline: 'tokens.button.mono.mono-border',
  'outline-foreground': 'tokens.button.mono.mono-text',
  // nav.hover-bg, not the mono spec's mono-hover-bg: identical in light,
  // one step lighter in dark (#4c4a4f vs #28272a) so the hover survives on
  // popover/drawer surfaces that are themselves #28272a. Flagged to design.
  'outline-hover': 'tokens.nav.hover-bg',
  'outline-hover-foreground': 'tokens.button.mono.mono-text',
  'outline-disabled-foreground': 'tokens.disabled.disabled-light-text-icon',

  // Links
  'button-link': 'tokens.button.link.mono-text',

  // Header / footer chrome. base.footer (secondary-800) is a marketing
  // surface, not the app footer — app footer stays on base surfaces.
  'basic-header-background': 'tokens.base.bg',
  'basic-header-foreground': 'tokens.base.text',
  'basic-header-border': 'tokens.base.border',
  'basic-footer-background': 'tokens.base.bg',
  'basic-footer-foreground': 'tokens.base.text',
  'basic-footer-border': 'tokens.base.border-sub',

  // Sidebar → nav tokens
  'sidebar-background': 'tokens.nav.bg',
  'sidebar-foreground': 'tokens.nav.text',
  'sidebar-border': 'tokens.base.border',
  'sidebar-subpanel-background': 'tokens.nav.bg',
  'sidebar-subpanel-foreground': 'tokens.nav.text',
  'sidebar-subpanel-border': 'tokens.base.border-sub'
}

/**
 * Deliberately NOT bridged (keep legacy values); revisit with design:
 * - switch-*            no Toggle tokens in Figma yet
 * - chart-* / series-*  colored chart series live only in the Figma ARCHIVE
 * - skeleton*           legacy mapped vars, no Figma counterpart
 * - ailds-colors-*      internal legacy primitives; die with the block
 * - radius              non-color; radius tokens ship via measurements
 */
export const UNMAPPED = ['switch-*', 'chart-*', 'skeleton*', 'radius']
