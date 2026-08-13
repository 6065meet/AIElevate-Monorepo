# Changelog

:warning: Note that while this project is still `v0.Y.Z`, minor `Y` updates may contain breaking changes where patch `Z` changes should be backwards compatible to adhere to [SemVer](https://semver.org/#spec-item-4) until v1.0.0 is released.

## UNRELEASED CHANGES
- Added an `ag-grid-overrides.css` rule for `.ag-row.data-grid-row--last-clicked`, matching `.selected-row-highlight`'s background treatment (including the `.dark` `color-mix` variant). Backs `BaseDataGridStore.lastClickedRowClass`, a new `getRowClass` callback that highlights the row a user last clicked to navigate to a detail page, so returning to the grid restores a visual cue for where they left off.
- Added `ag-grid-overrides.css` rules so a sortable-but-unsorted column header's sort icon renders de-emphasized (`opacity: 0.5`) at rest and reads at full opacity on hover/focus (`.ag-header-cell.ag-header-active`), matching the column menu (kebab) button's existing reveal-on-hover treatment. Requires the app to set `defaultColDef.unSortIcon: true` so AG Grid renders the icon at all on unsorted columns instead of omitting it. The actions-column header is exempted from the kebab's hide-until-hover treatment (`opacity: 1` always) since its menu button is the header's only visible content — that header has no label text, so hiding it would leave the column looking empty at rest.
- Added a `cursor-help` default to `TooltipButton`'s trigger styling, matching the affordance the webapp's `ContextHelp` already uses. Tooltips only ever open on hover or keyboard-tab focus (never on click/tap, per the standard tooltip a11y pattern), so the `?`-style cursor on hover is the visual cue that the icon isn't a regular clickable button.
- Added `tooltip`/`tooltipDelay`/`tooltipButtonAriaLabel`/`tooltipTestIdKey` props to `TextField`. Setting `tooltip` auto-renders an info `TooltipButton` with that content flush inside the control's right side, so the affordance is visible without hovering first; the tooltip only opens on hover (after `tooltipDelay`, default 300ms) or keyboard focus of that button, not of the field's bordered control. When the clear button is also showing, it moves one slot left to sit immediately beside the info button instead of colliding with it (the leading `icon` is unaffected). Also added `getLeadingIconPositionClasses`, `getSecondaryTrailingIconPositionClasses`, `getDoubleTrailingIconPadding`, and `getIconSizeClass` helpers to `componentSizes.ts` (the last needed because tailwind-merge only treats `size-*` utilities as conflicting with other `size-*` utilities, so overriding TooltipButton's built-in `size-5` requires matching that family rather than `w-*`/`h-*`), and fixed the trailing clear-button padding reservation to use the existing size-aware `getTrailingIconPadding` helper instead of a hardcoded `pr-8`.
- Added a `surfaceStyle` prop (`'filled' | 'outline'`, default `'filled'`) to `Card` and `ActionCard`. `filled` keeps the existing behavior where the border color matches the fill (so it visually blends in); `outline` uses a visibly darker border over the same fill, for cases like the Recommended Actions list where a distinct row border is needed on top of a semantic (e.g. success) tone. Added a `style` parameter to `getSemanticToneSurfaceClasses` in `themeVariants.ts` to back this. Also updated `StyledIcon`'s `outline` variant for `success`/`error` colors to use the lighter `extra-light` background token (previously identical to `filled`'s more saturated `light` background, just with an added border) so `variant="outline"` reads as a lower-emphasis treatment rather than a bolder one.
- Added a `'fixed-width'` option to `DisplayValue`'s `name` prop. Renders the value (and empty-value fallback) in the design system's monospace/code font (`--font-family-code`) via an inline style on a wrapping `<span>`, replacing ad-hoc `className="font-mono"`-style overrides at call sites (e.g. IDs, procedure/charge codes).
- Updated `PlatformLogo` to the v2 Ailevate brand mark. The icon (triangle) is now always rendered in `#D95326` (Ailevate orange) regardless of dark/light context; only the wordmark text color adapts (`#142D52` in light mode, `#FFFFFF` in dark mode). Updated default `ariaLabel` from `"Revenue Recovery"` to `"Ailevate"`. The `iconOnly` and `dark` props are unchanged.
- Fixed `DescriptionList` vertical layout so the details column stays responsive when `termSizing="content"`. The value track now uses `grid-cols-[max-content_minmax(0,1fr)]` (the bare `1fr` carried an implicit `min-width: min-content`) and the vertical `DefinitionDetails` cell adds `min-w-0`, so wide non-wrapping values such as a `BasicTagGroup` shrink within the column and collapse into the `+N` overflow pill instead of widening the row past its container. Plain-text values are unaffected.
- Added `testId` prop to `TableContainerProps` so callers can override the container `data-testid` without an unsafe type assertion. Defaults to `TableSelectors.container` when omitted.
- Fixed focus-state rendering across composite controls. Input, select, and date-picker field focus indicators now use a CSS `outline` instead of a box-shadow `ring`, which left stale "ghost line" repaint trails on Windows/Linux GPU compositing inside transformed drawer/dialog sheets. `BasicTag`'s focus indicator is now an inset outline so it is no longer clipped to a sliver inside overflow-clipped containers (e.g. `BasicPicker` tags mode). Date-field segments now suppress the native focus ring that previously leaked through (`outline outline-0` is silently collapsed by tailwind-merge — use `outline-none`) and the focused segment uses a visible `bg-primary` fill with contrasting text instead of the near-invisible `bg-accent`. `Popover` and `Menu` containers received the same `outline-none` fix so they no longer paint a native focus ring when focused. ([#380](https://github.com/Ailevate-LLC/design-system/pull/380))
- **Breaking change:** `DenialCode` no longer wraps itself in a `BasicTagGroup`. The component now renders only a `BasicTag` (with an optional `TooltipTrigger` when `description` is provided), and callers are expected to place one or more `DenialCode` items inside a shared `<BasicTagGroup>` for arrow-key navigation to work. Added an `isInteractive` prop that is forwarded to `BasicTag`; pass `isInteractive={false}` when using `DenialCode` outside a `BasicTagGroup` (e.g., inside overflow popups) to prevent rendering an `AriaTag` without a `TagGroup` context. The previous `AriaButton` wrapper used when `description` was present has been removed — `BasicTag` (`AriaTag`) is now the direct `TooltipTrigger` target.
- Added `padding` prop (`'standard' | 'compact'`, default `'standard'`) to `ActionCard` so consumers can opt into a denser 8px root padding instead of the default 16px without resorting to `className` overrides. Also added an 8px left inset to the `leading` icon slot so leading icons sit with consistent breathing room from the card's edge padding, and reduced the `medium` fixed height from `5.5rem` to `3.5rem` so dense rows hug their (typically 2-line) content instead of leaving excess space above and below.
- Added `fixedRowHeight` prop to `DescriptionList` (vertical variant only). When true, every row cell is locked to `h-small` (40px) via the layout context so all rows share a uniform, static height. Sized to accommodate `micro` tags plus `p-2` padding.
- Added `termSizing` prop (`'equal' | 'content'`, default `'equal'`) to `DescriptionList` (vertical variant only). When `'content'`, the term column shrinks to its natural content width (`grid-cols-[max-content_1fr]`) so the details column gets the maximum available horizontal space. Useful when labels are short and values (e.g., tag groups) need room to avoid clipping. Default vertical layout now sizes the term column to its content (capped at 50%) via `fit-content(50%)` instead of a fixed 50/50 split, so short labels no longer reserve half the row while long labels still wrap as before.
- Added `normal` subVariant to `ButtonSubVariant` / `BUTTON_SUBVARIANTS` and wired it through `getVariantStyles` so that `Link` (and `Button`) with `variant="inline-link" subVariant="normal"` renders with `var(--tokens-base-text)` color and `font-normal` weight. Intended for inline underline affordances that should not draw the eye as a primary navigation element.
- Expanded `Tabs` / `TabPanel` layout composition with first-class props for common page-shell behavior: added `fill` / `allowShrink` to both, `paddingY` to `Tabs`, and `scrollable` / `scrollAreaBleed` / `scrollAreaStyle` to `TabPanel`. This lets app wrappers keep tab layout and focus-ring-safe scroll behavior prop-driven instead of relying on utility-class overrides.
- Added a `brand` variant to `BasicTag`, plus explicit `testId` / `testIdKey` support to `BasicTag`, `Link`, and `ExternalLink`, so app code can route widget-specific selectors through the design-system component roots instead of wrapper elements.
- Added `autoFocusButton` to `AlertDialog` and `ConfirmDialog` so dialog consumers can keep the default OK/Confirm autofocus behavior, explicitly move focus to cancel in confirms, or defer to the underlying React Aria dialog focus behavior with `auto`. Added Storybook controls for the new dialog focus options.
- Improved `BasicPicker` selection-state ownership and filter UX: added configurable `onChangeBehavior` with debounced immediate updates or deferred on-close emission, kept in-progress selections authoritative while the popover is open so stale controlled updates do not overwrite them, defaulted picker popovers to `bottom start`, and added `getTagVariant` for per-item selected-tag styling. Expanded unit coverage for the new selection timing behavior.
- Added shared month/year dropdown navigation to the calendar header used by the design-system date pickers, including constrained month/year options and range-picker fixes so opening or selecting from those dropdowns does not prematurely close the picker or commit an in-progress range.
- Improved `BasicDateRangePicker` custom-range behavior and composite control polish: switching to `Custom Range` no longer emits an immediate change that can interfere with calendar selection, label clicks move focus to the correct underlying control, and accessory buttons now own the visible focus ring instead of the parent wrapper.
- Refined popover-trigger control states across selectors and date controls so open popovers show a consistent border treatment, placeholders use coordinated token colors, and `FilterPopover` gets a default `35rem` width with better top-aligned label/control rows.
- Improved `BasicPicker` tags-mode and dynamic-option UX with a capped, scrollable selected-tags region, more stable height/scrollbar behavior, better dark-mode popover shadowing, and built-in infinite scroll support for paginated async option sources.
- Added a new `Surface` layout primitive for semantic page/card backgrounds, updated `Skeleton` to support surface-aware `default` / `contrast` variants plus React 19 `ref` passthrough, and moved neutral card surfaces onto semantic surface tokens so loading states remain visible without app-level color overrides.
- Breaking change: `--skeleton` and `--skeleton-contrast` now expect complete CSS color values (for example `hsl(...)`, `hsla(...)`, hex values, or token vars that resolve to colors) instead of raw HSL channel tuples.
- Fixed `BasicPicker` custom plain-text trigger labels so they keep the same truncation and inner-spacing behavior as the built-in trigger label in constrained-width triggers, while preserving richer custom JSX trigger layouts.
- Added ref forwarding to `Card` so app layouts can measure or focus the card root without dropping down to raw DOM wrappers. This supports runtime height synchronization patterns such as matching a scrollable sibling card to a natural-height companion card.
- Simplified scrollable `CardContent` composition so scroll behavior continues to use the inner overflow body while padding remains owned by the outer card shell. Removed the unreleased `bottomPadding` prop to avoid route-level padding overrides as a supported pattern.
- Added `triggerTextMode` to `BasicPicker` so text-mode triggers can use either the existing summary format (`first label, +N more`) or a built-in comma-delimited list. Improved text-mode trigger truncation to use the control's available width by default, and fixed selected-label fallback so unresolved dynamic selections can still show a count while removed static options fall back to the placeholder instead of a stale count. Added Storybook coverage for the new list mode and the removed-option trigger behavior.
- Improved `BasicPicker` tags-mode trigger layout so selected tags reserve space for the global clear button, empty tags mode keeps standard placeholder alignment, and option labels can use `stringLabel` text for filtering and selected tag text. Added Storybook coverage for tag variants and clear-button alignment.
- Breaking change: removed `autoFocus` support from `BasicMenu`. `BasicMenu` now always uses the underlying React Aria default focus behavior for menu triggers. Use `Menu` directly if you need to customize menu focus strategy.
- Added `isDisabled` support to `Link` and `ExternalLink`, so they can ignore `href` and render as disabled buttons while keeping their other props and styling. Disabled `ExternalLink` instances now also suppress the default trailing external-link icon unless `iconAfter` is explicitly overridden.
- Updated horizontal `DescriptionList` layouts to size to content instead of forcing a fixed height, so consumers no longer need style overrides to remove the built-in `7.5625rem` height. Updated overflow stories and added focused unit coverage for the auto-height behavior.
- Expanded the semantic `Table` primitive for comparison-style layouts: added responsive stacked rendering, fixed/auto layout control, typed overflow behavior, responsive spacing and column widths, semantic cell tones, comparison-specific padding/alignment helpers, and row-divider controls. Added Storybook and unit coverage for the new table behaviors.
- Improved card and semantic surface composition: `Card` now defaults built-in headings to `cardTitle` and supports configurable header bottom spacing, `DefinitionItem` / `DefinitionDetails` now support semantic surface tones, and shared responsive/background helpers were extracted to support `Stack`, `Table`, and other primitives consistently. Added focused Card, ActionCard, DescriptionList, and Table unit coverage.
- Updated `FeedbackMechanism` result alerts to auto-dismiss by default after 5 seconds for success and 10 seconds for error, with a simple `resultAutoDismiss={false}` opt-out and per-result timeout overrides. Switched the feedback result alert to explicit `Alert` composition and fixed the dismiss icon so it inherits the Alert/Button light-scheme colors in dark mode instead of forcing white.
- Improved composed card layouts: `CardContent` now restores top padding automatically when a card omits a direct `CardHeader`, and `Stack` now defaults to flex-gap so nested stacks preserve spacing on the correct axis without introducing horizontal drift. Added Storybook coverage for composed card titles and nested stack spacing.
- Added configurable feedback comment validation via `commentRequirement` on `FeedbackPrompt` and `FeedbackMechanism`. The default now requires a comment only for negative feedback while still supporting `always` and `never` validation modes, with updated Storybook and unit coverage.
- Added visual variants to `Card` (`neutral`, `success`, `error`) and shared those surface tokens with `ActionCard`, so success states can use the semantic filled surface while error states now rest on the neutral surface by default. Updated `ActionCard` hover behavior to use border-only emphasis, including a red hover border for negative tone, improved dark-mode neutral hover contrast, and a subtle animated chevron affordance on hover. Expanded Card/ActionCard Storybook coverage for the new variant and hover-state behavior.
- Temporarily changed `--font-family-display` to use the Inter system stack (`"Inter", "Segoe UI", "Helvetica Neue", Arial, sans-serif`) while keeping the bundled `Questrial` font assets in the package for future reuse.
- Added a new `Divider` layout primitive with `horizontal` / `vertical` orientation and a `muted` variant, updated Stack story coverage to use the shared Divider instead of ad hoc demo separators, and added dedicated Divider Storybook coverage.
- Added a `cardTitle` `Headline` variant for consistent card headings, expanded Headline coverage in Storybook, and removed redundant Headline/Divider unit tests in favor of storybook play coverage.
- Improved `FeedbackPrompt` accessibility by deriving the feedback text field `aria-label` from the resolved question or placeholder when no explicit label is present.
- Restored `ActionMenu` selector propagation for row-action menus by preserving default `menu--item` test IDs unless explicit overrides are provided, and by routing `ActionMenuCellRenderer` container selectors through Grid's `testId` props. This fixes automation selectors for migrated action menus such as the EHR Connection kebab menu.
- Added first-class alignment control to `DefinitionItem` via `detailsAlign` (`start` | `center` | `end`) so consumers can right-align description-list values without utility-class overrides in app code.
- Expanded layout primitives for DS-driven page composition: `Grid` now supports `fullWidth`, `Card` supports `fullWidth` / `fullHeight`, `DescriptionList` horizontal mode supports `horizontalLayout="space-between"`, and `Stack` now defaults spacing to `2` to align with Grid defaults.
- Added built-in heading support to `Card` via `heading`, `headingLevel`, and `headingVariant`, so simple card headers can be declared without manually composing `CardHeader` + `Headline`. Added Storybook/MDX coverage for built-in heading and override scenarios.
- Updated `Headline` typography variants to use token-only CSS variable references (removed fallback literal defaults), and aligned all variants to explicitly set text color from `--tokens-base-text` (including `subheading`). Updated related Headline stories/tests to assert the new class outputs.
- Enhanced `BasicTag` with semantic `success`/`error` variants (while preserving `green`/`red` aliases for backward compatibility), added `isOutlined`, and added `leading`/`trailing` slots with new selectors (`tag--leading`, `tag--trailing`). Updated `BasicTagWithGroup` icon story to use the new `leading` slot.
- Added `truncate` support to `Display` for one-line text truncation and expanded `Display` unit tests to cover the new behavior.
- Added new `ActionCard` component with configurable slot composition (`title`, `leading`, `beforeTrailing`, `trailing`), polymorphic render support (`button`, `a`, etc.), semantic tones (`neutral`, `positive`, `negative`), and a configurable plain-text body style via `bodyVariant` (defaults to `sub-text`). Expanded Storybook coverage with default, compact, tone, composed-title, and anchor/disabled-anchor scenarios.
- Added shared semantic tone helpers in `themeVariants` (`getSemanticToneSurfaceClasses`, `getSemanticToneHoverClasses`) and updated tone tokens/hover behavior for better dark-mode contrast: positive/negative ActionCard surfaces now use extra-light semantic backgrounds with dark-mode-appropriate hover transitions instead of light-theme-style hover flashes.
- Updated `StyledIcon` so `filled` + `mono` renders with panel background fill (instead of transparent) and aligned ActionCard tone stories to use filled icon treatment. Added polymorphic `component` support to `Paragraph` with corresponding story and unit-test coverage.
- Added new layout primitives and docs updates across `service-design-system`: introduced an unstyled polymorphic `Box` component (`component` prop + `className` styling), shipped MUI-style `Grid` and `Stack` implementations with selectors/exports, added `spacing()` helper export, expanded Storybook coverage (including interactive and nested grid scenarios), aligned Grid docs descriptions with inline code formatting, and updated Grid/Stack story demo wrappers to use `Box`.
- Added new `FilterPopover` selector component (with selector exports, translations, and Storybook coverage) for standardized filter dialogs with active-count badge, clear-all action, and two-column label/control rows. Added `triggerButtonProps` for trigger customization (defaults to `size="md"`), and updated row spacing to `1rem` (`gap-y-4`) to match Figma layouts.
- Added portal-capable label rendering via `labelPortalTarget` in `PositionableLabel` and wired support across `BasicSelect`, `NumericFilter`, `BasicPicker`, `TextField`, `BasicDatePicker`, `BasicDateRangePicker`, `Switch`, and `BasicCheckboxGroup`. Expanded `LabelPositions` stories with portal examples and interaction tests, plus new `PositionableLabel` unit tests for focus/open and accessible-name behavior in inline and portal modes.
- Added `Tabs` `tools` support so consumers can render right-aligned actions in the tab header row (for example export buttons), with Storybook coverage for `content-toggle` usage.
- Improved accessibility and label interactions in selectors/forms by preventing duplicate label-trigger activation, ensuring `BasicPicker` popover search uses an explicit `aria-label`, and adding a `GridList` accessible-name fallback to reduce react-aria warning noise.
- Fixed Storybook/Vitest regressions introduced by recent dependency updates: disabled implicit autofocus in `BasicDateRangePicker` custom-range calendar rendering to prevent detached-node focus crashes (`Could not determine window of node`), and hardened `BasicSelect` story description assertions to support both single and duplicate description render nodes.
- Deprecated `Heading` in favor of `Headline` for all new typography heading usage.
- Added new typography components: `Display`, `Eyebrow`, and `Headline` with Storybook/test coverage and selector instrumentation.
- Paragraph now supports first-class styling props for common text behavior: `tone`, `weight`, `emphasis`, `align`, `lineHeight`, `grow`, `truncate`, and `noWrap`.
- Paragraph defaults are now explicitly centralized and applied via variant defaults. Added/expanded Paragraph stories and tests to cover default styling expectations and new first-class styling props.
- Breaking change: removed the legacy `b3` `Paragraph` variant alias. Use `caption` instead.
- Replaced remote Google Fonts import with local bundled `Inter`, `Poppins`, and `Questrial` font assets, and introduced root typography font/size/line-height tokens in `tailwind.css`.
- Tightened feedback translation typing so `feedbackPlaceholder` and `feedbackRequiredMessage` are string-based across prompt/mechanism/context contracts, matching `TextField` APIs and preventing invalid placeholder values.
- Updated `FeedbackPrompt` send-button behavior to remain disabled when no `onSubmit` handler is provided, avoiding non-functional submit actions.
- Updated unit test configuration to include `src/**/*.test.tsx` files so TSX component tests run in the unit Vitest project.
- Updated default feedback submitting button copy from `Sending...` to `Sending`, and moved the loading dots indicator to the send button trailing icon slot so progress appears on the right.
- Refactored `FeedbackMechanism` to a controlled submission-state model (`idle` | `submitting` | `success` | `error`) so async submission is handled by parent consumers. Added submitting UX (disabled controls, send loading indicator, `sendingLabel` translation support) and error-result support with alert variant/message overrides (`errorMessage`).
- Added explicit `FeedbackMechanism` Storybook coverage for the non-default `inline` layout to document and validate inline sizing/wrapping behavior.
- Updated stacked feedback layout sizing so `FeedbackMechanism` and `FeedbackPrompt` constrain to parent width instead of arbitrary min-width sizing, keeping prompt and success alert widths consistent.
- Fixed `FeedbackMechanism` stacked layout so the success alert now renders on a separate full-width row below the prompt instead of side-by-side.
- Updated `FeedbackPrompt` and `FeedbackMechanism` to default `layout` to `stacked`, and aligned stacked `FeedbackPrompt` actions (Send/Cancel) to the right.
- Added alert translation context support for dismiss button aria-label (`alert.dismissAriaLabel`) with prop override precedence, plus dedicated Storybook coverage for dismissable and translation-label behaviors.
- Added `layout` (`inline` | `stacked`) and `multilineRows` options to `FeedbackPrompt` and `FeedbackMechanism`. Inline mode now vertically centers only when `multiline=false` and top-aligns when `multiline=true`.
- Added reusable dismiss behavior to `Alert` (`isDismissable`, `onDismiss`, `dismissAriaLabel`, and dismiss button test-id props) with standardized icon styling, and migrated `FeedbackMechanism` success alerts to use the new Alert-level dismiss API while preserving existing dismiss selector coverage.
- Updated `FeedbackPrompt` and `FeedbackMechanism` feedback UX: fixed dismiss X visibility for the icon-size dismiss button, made the success alert fill remaining row space with centered prompt/success alignment, and added `multiline` (default `true`) plus `maxLength` (default `500`) options for feedback text.
- Updated `FeedbackPrompt` and `FeedbackMechanism`: feedback text is now required before submit (with translated validation message support, invalid+focus behavior, and clear-on-type), feedback prompt/success layouts now share a wrap-capable single row when space allows, and success alerts now persist until explicitly dismissed with the X button.
- Updated `FeedbackButton` state styling so `active=true` uses the `default` button variant and `active=false` uses `outline`. Removed custom ghost-specific active styling in favor of variant-driven visuals while preserving selectors and accessibility labels.
- Added `FeedbackButton`, `FeedbackPrompt`, and `FeedbackMechanism` components in `service-design-system`, including Storybook stories/tests and selector exports for each component. Added `feedbackPrompt` and `feedbackMechanism` translation support. Aligned `FeedbackButton` icon behavior with the icon-size `Button` contract so the thumbs icon renders correctly while preserving accessible labeling.
- Enhanced `DescriptionList` with `variant` support (`default`, `vertical`, `horizontal`), configurable horizontal overflow behavior (`scroll`, `wrap`, `stack`), and container-space-driven responsive switching via `horizontalResponsiveMode` (`viewport` or `on-overflow`). Added configurable labels (`showLabels`, `termLabel`, `detailsLabel`) with translation support and kept legacy default layout behavior backwards compatible. Updated semantics so visual labels are presentation-only while preserving `dl`/`dt`/`dd` meaning for content. Added comprehensive Storybook coverage (including interactive resizable-container overflow demo) and unit/story tests for new behaviors.
- Added clickable `AgentTile` component with icon slot, chevron affordance, title, and two-line-clamped description. Added `clinical`, `policy`, and `contract` variants plus prebuilt wrappers: `ClinicalAgentTile`, `PolicyAgentTile`, and `ContractAgentTile`.
- Added `MetricTile` component with variants (`default`, `error`, `success`) for displaying term/value metrics. Supports both concise parent props (`term`, `value`) and composable slots (`MetricTileTerm`, `MetricTileValue`) with parent-driven variant styling.
- Added `multiple` prop to `BasicPicker` (defaults to `true`). When set to `false`, the picker switches to single-selection mode: the list renders radio-button affordances, multi-select-only controls (Select all, Clear all, Show all) are hidden, and the popover closes automatically after the user picks an item.
- Added `seedOptions` prop to `BasicPicker` to pre-populate the internal options list before any async fetch completes. Useful in edit-mode forms where a controlled `value`/`selectedIds` is set on initial render but the dynamic `options` function hasn't been called yet — the trigger label can resolve and display option names immediately without waiting for a fetch.
- Improved `BasicPicker` cold-open UX for dynamic options: when `options` is an async function and no cached results exist, the component now performs the initial fetch in the background before opening the popover. A `LoadingAnimation` is shown inside the trigger button during this prefetch. The popover only appears once data is ready, eliminating the empty-popover-with-spinner flash.
- Fixed `BasicPicker` popover stability during search: stale results now remain visible while a new fetch is in-flight, with a translucent overlay and spinner covering them instead of collapsing the list to a spinner. Popover height and width are tracked via `ResizeObserver` and held at their high-water-mark so the panel never shrinks between result sets.
- Fixed `BasicPicker` popover layout: changed `overflow-auto` to `overflow-hidden` with `min-h-0` on the popover and dialog elements for correct flex-based height constraint. Min-height and min-width are reset to zero on close so each new open starts from a clean baseline.
- Fixed `BasicPicker` popover right-padding: changed `PopoverDialog` from a fixed `width` equal to the trigger to a `min-width`, allowing the popover to expand beyond the trigger width to accommodate option text and padding without showing a horizontal scrollbar.
- Updated Storybook and related dev dependencies from `10.2.0` to `10.2.13`; added `baseline-browser-mapping` dev dependency.
- Added `ScrollablePopover` component that correctly constrains its height to available viewport space and makes its content independently scrollable with consistent padding. Fixes overflow issues caused by React Aria setting `max-height` inline on the popover element that flex children would not respect without the `min-h-0` / `overflow-hidden` chain.
- Added `FilterToggleCheckbox` component: a labelled checkbox for toggling filter visibility, with `testId`, `testIdKey`, and `className` props. Exported as `FilterToggleCheckboxSelectors` (`checkbox` / `list` keys).
- Added `FilterToggleCheckboxList` component: a `flex-col gap-2` wrapper for a group of `FilterToggleCheckbox` items, with `testId`, `testIdKey`, and `className` props.
- Added `testId` prop to `BasicCheckbox` to allow overriding the default `data-testid` on the container element.
- Prevented duplicate selected keys when searching with pre-existing selections fpr `BasicPicker` component
- Added read-only form display components: `DisplayFormField`, `FormRow`, `FormContainer`, `FormCell`, and `FormButtonRow` for rendering data in a consistent read-only format with proper loading states and layout control. These components enable seamless switching between edit and read-only modes in forms
- Migrated `DisplayValue` component and `EMPTY_VALUE_DISPLAY` constant from webapp to design system for broader reusability across the platform
- Added `itemsEnd` prop to `TextField` component for rendering end-aligned content (e.g., buttons, icons) that remains vertically centered with the input field even when error messages or descriptions are present
- Fixed `BasicSelect` width override via `className` prop by removing unnecessary wrapper div and applying `relative` positioning directly to the Select component. Width constraints (e.g., `w-[200px]`, `max-w-sm`, `w-1/2`) now work correctly. Added comprehensive width control test story to Forms.stories.tsx (AI-11531)
- Added `popoverWidth` prop to `BasicPicker` to allow overriding the default behavior of matching the trigger button width. When provided, the popover content will use the specified CSS width value (e.g., '400px', '20rem', 'fit-content') instead of dynamically matching the trigger width
- Enhanced `BasicPicker` cache management with two new props: `cacheKey` for declarative cache invalidation (change the key to clear cache) and `cacheDuration` for automatic cache expiration (defaults to 5 minutes). Cache entries now include timestamps to determine staleness, ensuring fresh data is fetched when cache expires. Added comprehensive Storybook stories to demonstrate all cache control mechanisms (`WithCacheKey`, `WithCacheDuration`, `WithSuppressCache`, and `CacheControlComparison`)
- Fixed icon alignment in `BasicSelect` and `NumericFilter` components by adding consistent icon positioning based on component size, resolving the chevron-down icon misalignment issue
- Updated Storybook and related dependencies from v10.1.x to v10.2.0, including chromatic-com/storybook from v4.1.3 to v5.0.0
- `BasicSelect`: added support for `onChange` / `value` / `defaultValue` as replacements for Adobe-deprecated props `selectedKey` / `onSelectionChange` / `defaultSelectedKey` - added stories to test for support of deprecated props while reworking existing stories to use the new ones.
- Fixed `Dialog` component to allow interactions with toast notifications (and other overlay elements) without closing the dialog. Added `shouldKeepOpenElementIds` prop (defaults to `['toast-container']`) that accepts an array of element IDs - clicks within these elements will not trigger dialog closure, and the `inert` attribute will be automatically removed from these elements when the dialog is open to ensure they remain fully interactive (including keyboard navigation). Pass an empty array to disable this behavior, or provide custom element IDs for other use cases like popovers or tooltips. This works by providing a default `shouldCloseOnInteractOutside` callback to `DialogOverlay` that can still be overridden if needed
- Added infinite scroll support to `BasicPicker` for dynamic options. When the `options` callback returns a `PaginatedOptionsResponse` object (with `items` and `hasMore` properties), the picker will automatically load more items as the user scrolls to the bottom. Added `loadingMore` selector for testing the loading state. Example story included demonstrating pagination with a simulated 1000-item dataset loaded in batches of 20
- Modified `useDialogContext` to return `null` instead of throwing an error when DialogContext is unavailable, improving resilience during Hot Module Replacement (HMR) and preventing crashes during development
- Added caching mechanism to `BasicPicker` for dynamic options to prevent unnecessary refetching when returning to a previously searched term. Results are stored by search term and automatically restored. Added `suppressCache` prop to disable this behavior when fresh data is needed on every search (defaults to false for caching enabled)
- Added `IconaScrollCheck` icon for True Pay navigation
- Added `NumericFilter` component
- Added `autoFocus` prop to `Menu` to control menu focus behavior when it opens.
- Fixed `BasicPicker` selection logic to properly handle deselecting items when all items are selected (Show All mode) and searching; added border radius to checkbox backgrounds for improved visual polish; added delayed search term clearing on popover close to prevent flicker; now hiding "Show all" checkbox when there is a search term present
- Added separate `page` selector (`breadcrumbs--page`) to distinguish current page breadcrumbs from clickable links (`breadcrumbs--link`), preventing duplicate test locators
- Added `data-testid-key` prop support to `BreadcrumbLink` and `BreadcrumbPage` components for improved test selector coverage
- Added `showAllLabel` optional property to `BasicPicker` (used primarily for the Org Picker)
- Added selectors for all components.
- Added `DescriptionList`, `DefinitionItem`, `DescriptionTerm`, and `DescriptionDetails` components
- `Card` component: added variant props to control `maxHeight`, `minHeight`, `alignContent`, and `justifyContent`
- For `BasicPicker` and `BasicSelect`, added class `pr-4` if the clear button was showing to prevent overlap with the label text.
- Adjusted `Tabs` variant `underline` so there is an underline that stretches underneath all the tabs, not just the selected tab. Removed box-shadow for the selected tab for this as well, and adjusted other styles to match design as well.
- Enhanced `getTestIdKey` helper with explicit testIdKey override support via function overloading
- Added `testId` and `testIdKey` props to BasicPicker, Button, Menu, TextField, LoadingAnimation, Link, ExternalLink, Dialog, and BasicMenu components
- Removed `[x: string]: any` catch-all from Dialog component props for stricter type checking
- Updated React and related dependencies to newer versions
- Added `contentClassName` to `Dialog` to allow customization of the content div.
- For `BasicPicker`, render the option labels as ReactNode so they can display JSX
- Fix `useDarkMode` so it detects the initial state immediately so it does not cause flickers in dark mode
- Fix `useDarkMode` so it only has one mutation and media query observer so that components that use it will see updates to the mode properly
- Move `CodeBlock` and `Accordion` components into the design system
- Ensure `inline-link` variant for buttons will always have no height set

## v0.17.0 (2025-11-12)

- Update all imports to allow the DS to be used as a Git submodule.

## v0.16.1 (2025-11-13)

- Fixed bug with `BasicPicker`: it wasn't showing the chevron icon in tags mode

## v0.16.0 (2025-11-11)

- Updated PlatformLogo to be Ailevate
- Aligned `BasicDatePicker` design with Figma and the other standard controls
- Added `tagSize`, `tagShape`, and `tagMaxWidth` props to `BasicPicker` so that these tags can be customized when in tags mode

## v0.15.6 (2025-10-27)

- Updated LoadingAnimation so it would have rounded corners if blocking parent and that parent has rounded corners, and reduced the z-index so it should not break out of the parent.
- Added className prop to LoadingAnimation so that tailwind (or other) overrides can be merged in, as is the standard pattern
- Changed color of background for LoadingAnimation to a white instead of black if in light mode

## v0.15.5 (2025-10-16)

- Remove the `active` state for user controls per new guidance from design
- Standardized the offset, thickness, and color for the focus state for all user controls

## v0.15.4 (2025-10-14)

- Added `showRangeSelectListOnClear` prop to `BasicDateRangePicker` component to optionally open the range selector dropdown when the clear button is clicked and ranges are available. This opt-in behavior will work even when `onClear` callback returns `false`, ensuring the range selector always opens when explicitly enabled.

## v0.15.3 (2025-10-13)

- Prevented `BasicPicker` from inadvertently clearing the selected items state whenever a change is detected.

## v0.15.2 (2025-10-13)

- Ensured that the `BasicPicker` component updates its selected items to reflect the correct count when a selected item is removed.

## v0.15.1 (2025-10-08)

- Padding values from Figma for `BasicTag` were y values instead of x values as they should have been. Corrected (this will increase padding from 2px to 8px for the default size micro, for example, making it a lot less tight)
- Added `labelLayout` prop to the `BasicTagGroup`, and no longer rendering a label node if `label` is not provided.
- Added `Paragraph` component, with a single variant `b3` for now (to match body/b3 styles from Figma).
- Changed `Label` text color to `--tokens-form-text-label` to match figma
- Fix text color for `default Alert` so it works in dark mode

## v0.15.0 (2025-10-07)

- Changed the `PositionableLabel` to use a `span` instead of a `button` node (if `htmlFor` is not provided), so that the label itself can contain interactive elements. This should fix bugs where the label contains a little info button for example.

### BasicTag

- Updated the list of possible sizes to match Figma and created tailwind classes for all the heights so they match up with the design. Actual CSS variables can be added later since it uses a default value if the css variable doesn't exist
- Added a `shape` property that can be used to change the tag into a pill-shaped tag. Defaults to `tag` for backwards-compatibility
- Changed the colors of the tags to match latest Figma using color tokens
- Breaking change: Added `maxWidth` prop to allow setting a maximum width for the tag - the tag itself is optional, but the the default of `20em` will take effect unless you specifically override it with `null`, `none` or `undefined`
- Breaking change: The default `size` for BasicTag is now `'micro'` (was previously undefined). This may affect layouts and appearance for consumers relying on the previous default.

## v0.14.0 (2025-10-02)

### Breaking Changes for `Table`

`Table` no longer uses Adobe, so focus management is up to the parent component. Removed a few stylistic wrapper components and replaced them with props: For the `Striped*` components (`StripedCell`, `StripedColumn`) you can now supply boolean `isStriped` (either on the `Cell` / `Column` component or on the `Table` component). `EmphasizedTableHeader` is also removed in favor of `isEmphasized` prop on the `TableHeader` component (or via `isHeaderEmphasized`)

### All `Basic*` form control components and the `Switch` now support `isDisabled, isInvalid, errorMessage, isHighlighted, description, label, labelPosition`, and a common `size` property

### New Component: `ErrorMessage`

A very basic component to display a form validation error message. This is now used for example in the `BasicPicker`. Shows text using a standard red color with standard font etc.

### TextField

- Bug fix: `defaultValue` wasn't doing anything. Now it sets the initial value for uncontrolled usage
- Aligned style of various states (disabled, readonly, active, and the placeholder) with design, using the new Figma-generated CSS token variables. This included removing the 50% opacity change when disabled. Includes red border when `isInvalid` is true
- Text Area resizing: text areas are no longer resizable by default. Instead, you can pass new `resize` enum to override this and allow resizing in either `x`, `y`, or `both` directions
- Added `labelPosition` using the same enum values as `BasicPicker` / `BasicDatePicker`

### BasicSelect

- Aligned the styles with design using same token classes now used by `TextField`, for a consistent color pallette. Includes red border when `isInvalid` is true
- Added `labelPositioning` using the same enum values as `BasicPicker` / `BasicDatePicker`

### BasicPicker

- Added `errorMessage`, `isInvalid`, and `description` props so it works similar to other controls
- Aligned the styles with design using same token classes now used by `TextField`, for a consistent color pallette (if variant is undefined or 'outline'). Includes red border when `isInvalid` is true
- Breaking changes: removed support for `variant` and `subVariant` since we are now using the `SelectTrigger` component to try to ensure a consistent look for all controls

### Switch

- Breaking change: removed `leftLabel` and `rightLabel`, instead now you can set the label via `label` and the position via `labelPosition`

### New components: `BasicCheckbox` and `BasicCheckboxGroup`

- Added these so as to support the range of features all our components should support (see above)

## v0.13.0 (2025-09-25)

### Improvements

- Added css variables (tokens) by generating them in Figma. To avoid duplicating css variables again when using tailwind, you can now import `tailwind.css` in your React app that uses the design system but has some tailwind classes of its own that rely on these tokens

### Breaking changes

- Added `Alert` component after renaming the existing `Alert` component to `AlertDialog`.  The props for the currently-named `AlertDialog` are also renamed from `AlertProps` to `AlertDialogProps`
- Renamed `Confirm` component to `ConfirmDialog`, and its props are renamed from `ConfirmProps` to `ConfirmDialogProps`

## v0.12.0 (2025-09-23)

Updates to the `BasicDateRangePicker`:

- Breaking change: Removed support for any random strings in the input props
- Breaking change: `rangesDefaultId` has been renamed `defaultRangeId`, and now is used to control only the initial value
- Breaking change: `isClearable` has been renamed `showClearButton` and is no longer doing any internal logic regarding its visibility
- Added `rangeId` which allows you to explicitly control the value of the range
- Fixed issues related to controlled state vs uncontrolled state

Minor changes to `BasicMenu`

- added `menuTriggerProps` to allow changing those properties
- added `buttonTestId` to make it easy to add a testId to the button.

## v0.11.0 (2025-09-22)

- Breaking change: `last-30-days` was removed as a standard range from the platform, and now it's removed from the standard list of ranges as well. Now available in new type `StandardRangeId`
- Breaking change: The `BasicDateRangePicker` should now be used with generic range id type. For standard ranges, you can use the new `StandardRangeId` type
- Updated react-aria-components to `1.12.2`
- For `BasicPicker`:
-- Some adjustments to the `size` property so it affects the label as well as the button
-- Ensured the `icon` size would work as you might expect by default, with an icon instead of text as the label (both with and without a value)
-- Centered the chevron/close icons in the non-tag-mode
- For `BasicDateRangePicker`:
-- Updated to match new designs, with a more obvious clear button on the right side. This also increases the hit area for both the clear button and the calendar trigger button.
-- Corrected functionality on click for the label so it focuses on either the calendar or the select trigger as originally designed
-- Fixed some issues with different values for the `size` property not setting the size of the text in some cases, and the large size had some display bugs with teh buttons if not using the `ranges` property
-- Added the ability to position the label similar to the `BasicPicker`
-- Added `showCalendarOnClear` and defaulted this to false to make this opt-in
-- Added `showCalendarOnCustomRangeSelect` and defaulted this to true

## v0.10.0 (2025-09-12)

- Add support for autocomplete via network requests (or otherwise) by having options come from a function instead of an array

## v0.9.2 (2025-09-10)

- Updated the `outline` button hover state to match figma design (bg=#F5F5F5 for light mode, bg=#2e2e2e for dark mode, same color text as not hovered)

## v0.9.1 (2025-09-10)

- Updated the following packages: `lucide-react`, `@storybook/*`, `vite`, `zod`, `vite-plugin-svgr`
- Fixed bug for `Sidebar` where scrollbar would appear while animating
- Added `screens` extension to the theme in `tailwind.config.mts` so that `print:` and `screen:` prefixes can be used
- Added `animationDuration` prop to `Sidebar` component and prevented the animation if user prefers reduced motion
- Fixed bug with `PlatformLogo` react property names using hyphens instead of camel case
- Added `ListBox` component based on JollyUI, modifying it to default to a background-color based selection state instead of a checkmark icon. This change means that all components using `Select` or `ListBox` should now be using our redefined `ListBoxItem` which does not show a checkmark icon, but rather a different background color for the selected item(s)
- For the `Button` control (and related `Link` and `ExternalLink` components), added more control over colors for buttons when hovered or disabled, adding specific color variables for these states. Updated these colors to the current values in Figma.
- Recreated the `Skeleton` component using a new specific `skeleton` color so we can control that separately from the rest of the UI. Updated it to the light grey from the current Figma designs for light mode - for dark mode used something darker since Figma did not include a design for this.
- Recreated the `Breadcrumbs` component by copying everything from the JollyUI component. Increased the default font size to 1rem, then bolded the last breadcrumb item (all to match latest Figma, as always)

## v0.9.0 (2025-09-05)

- Updated the following packages: `lucide-react`, `zod`, `@chromatic-com/storybook`, `@storybook/*`, `@types/react`, `@types/react-dom` `playwright`, `@internationalized/date`, `@internationalized/number`, `react-aria-components`, `vite`
- Added interactive positioning stories to the `Popover` component to ease testing of edge detection logic
- Corrected the default horizontal alignment of the label for the `BasicPicker` to be aligned to the `start` (left in `ltr`)
- Added `labelPosition` option for `BasicPicker`
- For `BasicPicker`, centered the chevron icon vertically (to the first line if multi-line) to match positioning of X icon.

## v0.8.2 (2025-08-07)

- Fixed major bug that caused the LoadingAnimation no longer to show

## v0.8.1 (2025-08-06)

- Refactored `Dialog` component to remove the following warnings:
- `This modal is already wrapped in a ModalOverlay, props [isOpen, isDismissable] should be placed on the ModalOverlay instead.`
- `A PressResponder was rendered without a pressable child. Either call the usePress hook, or wrap your DOM node with <Pressable> component.`
- Also added support for setting the `aria-label` on the `Dialog` in order to support removing the following warning for dialogs that do not provide a visible title:
- `If a Dialog does not contain a <Heading slot="title">, it must have an aria-label or aria-labelledby attribute for accessibility.`

## v0.8.0 (2025-08-04)

- Updated `AnimatedMorphingGradients` with new `isPaused` prop, as well as to have it pause the animations automatically if the window is not focused or if the user prefers reduced motion.
- Added `usePrefersReducedMotion` hook
- Added `useWindowIsFocused` hook

## v0.7.6 (2025-08-01)

- Added `GridList` and `GridListItem` components

## v0.7.5 (2025-07-30)

- biome 1.8.0 => 2.1.3
- zod 3.x => 4.0.14
- Minor updates for: lucide-react, react-aria-components, recharts, tailwind-merge, @storybook/, @vitejs/, @vitest/, postcss, storybook, vite, vitest

## v0.7.4 (2025-07-17)

- Update `BasicTag` component to match latest Figma variants/colors
- Added `isDisabled` to `BasicTagGroup` to allow easily setting the property for all tags
- Updated `BasicPicker` to use the `disabled` tag variant when `isDisabled` is true. Also added `tagVariant` prop to explicitly override the tag variant.

## v0.7.3 (2025-07-10)

- Removed yesterday and today from the `BasicDateRangePicker` standard range list

## v0.7.2 (2025-07-09)

- Added `triggerLabelMode` option to `BasicPicker`, with enum values `text` and `tags`. Also added `areTagsRemovable` to allow override of default (by default they are removable unless the picker is disabled).
- Fixed alignment of `BasicPicker` selected count text so it is left-aligned with no leading whitespace.
- Added `isClearButtonFocusable` option to allow keyboard users to tab onto the main clear button. Also fixed hit area issues with this, ensuring that where you see the button will be the hit area for that button
- For `Button` component, truncating label if it would overflow with an ellipses
- Adjusted `BasicTag` component so that the visible focus state will appear either on the tag or on the remove icon (before, there was no visual focus indicator for the remove button even though it was focusable)

## v0.7.1 (2025-07-08)

- Add `isAnimationActive` property to `AreaChart` component to allow disabling of animations

## v0.7.0 (2025-07-02)

- Added current quarter to standard date range list for `BasicDateRangePicker`

## v0.6.9 (2025-07-02)

- For the `Link` and `ExternalLink` components, added the `subVariant` property to match the one in the `Button` component. Also, for `Link` and `ExternalLink`, fixed styles for variants so they should match the ones in the `Button` component (outline styles for example weren't correct).

## v0.6.8 (2025-07-02)

- For the `BasicPicker` component, changed the behavior of the `Clear all` and `Select all` buttons so they only operate on the filtered selection. Also included is a style change to remove the class that was causing there to be no whitespace above the filter textfield.

## v0.6.7 (2025-06-24)

- Added `createNewUserLabel` prop to the `BasicPicker` to allow searching for valid emails, and if not found to create a new user via the `onCreateNewUser` event.

## v0.6.6 (2025-06-18)

- Added `PlatformLogo` with support for iconOnly, ariaLabel, width, height, className, and override for dark/light mode.

## v0.6.5 (2025-06-18)

- Added `PoweredByLogo` with support for ariaLabel, width, height, className, and override for dark/light mode.

## v0.6.4 (2025-06-12)

- Added the following props to the `AreaChart` component: `legendAlign`, `legendVerticalAlign`, `legendClassName`, `legendSwatchClassName`, & `isLegendReversed`
- Breaking change: before, the legend was getting reversed by default. Now you will need to set `isLegendReversed` to true for this same behavior

## v0.6.3 (2025-06-10)

- Updated `BasicDateRangePicker` labels for "Last Month", "This Month", and "Last Quarter" to display month or quarter names with the year. Examples: "May 2025", "June 2025", and "Q1 2025"

## v0.6.2 (2025-06-06)

- Add `yAxis`, `showYAxis`, and `showYAxis` props to the `AreaChart` component

## v0.6.1 (2025-06-02)

- Add `inline-link` variant to `Link`, `ExternalLink`, and `Button` components
- Added a few wrapper components for tables, `StripedCell`, `StripedColumn`, and `EmphasizedTableHeader`
- For `TextField`, do not print a Label node if the label property is not supplied

## v0.6.0 (2025-05-30)

- Added `triggerTextClassName` and `textVariant` props to `BasicDateRangePicker` and `BasicPicker` to allow passing classes to style the trigger button label and all icons in the trigger button, overriding the subVariant
- For `BasicDateRangePicker`, changed the default chevron icon to the same size and opacity as the `BasicPicker` component for consistency, then hid this icon if the clear button is currently visible.
- Added `size` prop to `BasicDateRangePicker`
- For `BasicPicker`, changed the default for `triggerMinWidthMenuOpen` to undefined, making it an opt-in setting so that the default will not modify the width.
- For `BasicPicker`, added `labelMaxWidth` to force ellipses if the max width is exceeded.
- Bug fix for `Button` component to allow overriding the font-weight via tailwind classes
- Small layout adjustments for the `Sidebar` component (and subcomponents)
- Standardized some icon sizes (chevron down, x icon, etc)
- Added a `label` prop to the `BasicPicker`, which when clicked will open the dropdown.
- Renamed `renderLabel` => `renderTriggerLabel` for both `BasicSelect` and `BasicPicker` so that it's clear which label it is referring to.
- Ensured the `className` prop on `Status` component actually added the class to the wrapper element

## v0.5.9 (2025-05-30)

- Updated `BasicSelect` to support the ability to override the selection display once a user clicks on an item.

## v0.5.8 (2025-05-28)

- Updated `BasicDateRangePicker` to show clear button if the user has currently selected a predetermined range.  Clicking the clear button will remove the value and select the first item in the dropdown that doesn't have a range set (which should be the one that's called Custom Range).

## v0.5.7 (2025-05-27)

- Updated `BasicPicker` styles to match design more closely, most noticeable is the orange selected color and the space between each item.

## v0.5.6 (2025-05-23)

- Updated `BasicPicker` to add a clear button that shows if there's a selection (purposefully not tab accessible), fix issues with positioning and jumpiness, and allow for robust styling and override of the label via a function. Using default styling instead of getting too opinionated yet.
- Updated `TextField` to add a clear button by default if there's a value, only shown on hover and is purposefully not tab-accessible.
- Updated `BasicDateRangePicker` to add a `subVariant` property

## v0.5.5 (2025-05-23)

- Add `Confirm` and `Alert` components
- Add `useDialog` and `useDialogContext` hooks, each with methods `showConfirm`, `showAlert`, and `showDialog`
- Add support for providing translations via `DesignSystemTranslationsProvider` and related hooks `useDesignSystemTranslations`, `useComponentTranslations`, `useDialogTranslations`. Also available are global methods `setDesignSystemTranslations`, `setComponentTranslations`, `getDesignSystemTranslations`, and `getComponentTranslations`


## v0.5.4 (2025-05-22)

- Add `BasicTag` component
- Add `BasicTagGroup` component

## v0.5.3 (2025-05-21)

- Add `Heading` component
- Add `PageTitle` component

## v0.5.2 (2025-05-19)

- Fixed disappearing "collapse" button at the bottom of the sidebar when shrinking browser width
- Fixed `BasicButton`'s `outline` variant to show bright text in dark mode instead of appearing disabled

## v0.5.1 (2025-05-19)

- Added `BasicPicker` component for multiselect and search capability when choosing options

## v0.5.0 (2025-05-16)

- For `BasicMenu` component, added `iconAfter` and `subVariant` props

## v0.4.9 (2025-05-13)

- Hide the legend by default for area charts that only have an upper series

## v0.4.8 (2025-05-13)

- Updated primary color to orange per new design guidance
- Added new `subvariant` property to `Button` component, which can be used to change the color for certain variants (like outline, link, ghost)
- Updated focus ring style in light mode to a dark grey (neutrals-100) based on design guidance
- Updated dark mode background color to the dark grey color used by our cards so that the dark mode preview will be closer to how things will look in the real system
- Updated card border color so it can be seen against the standard dark mode background color

## v0.4.7 (2025-05-09)

- Added `Last Quarter` as a predefined date range for the `BasicDateRangePicker` component.
- Added helper method exports `getQuarter` and `getLastQuarter`

## v0.4.5 (2025-05-06)

- Added `AreaChart` for displaying data in two dimensions
- Added `BasicSelect` which replaced `JollySelect`
- Made `BasicSelect` show an outline over the trigger element whenever the popup is opened

## v0.4.4 (2025-05-02)

- made `ExternalLink` `useHrefAsLabelIfNotSupplied` prop optional (as it was supposed to be)

## v0.4.3 (2025-05-02)

- Change focus ring in dark mode to an easier to see color (orange)
- Added `Link` component
- Adjusted `BasicDateRangePicker` focus state when `ranges` option is supplied so that the focus ring is on the field group rather than the dropdown trigger
- Added `useHrefAsLabelIfNotSupplied` prop to `ExternalLink` to mirror the same in the new `Link` component. For external links, this is enabled by default (as it's fairly common), while for the `Link` component it's not enabled.


## v0.4.2 (2025-05-01)

`BasicDateRangePicker`:

- When using ranges option, separate the select button label from the dropdown option label, so that the date range doesn't have to be in the dropdown. This is done via new `triggerLabel` override in `CustomDatePickerRange`

## v0.4.1 (2025-05-01)

`BasicDateRangePicker`:

- fix issue where custom range will default the calendar to open. This is related to bug #AI-3313 `Date Chooser opens back up after it is set and you navigate back to the dashboard` in the platform.
- ensure locale for date formats comes from adobe's locale (currently only used for date formatting)
- allow for grouping by year
- ensure the date formatter function can be used to format the dates
- add option to override the date range format (applied only if not grouping by year)
- add customRangeLabel to allow for changing the "Custom range" text without supplying a completely new label function

## v0.4.0 (2025-04-29)

- Updated `BasicDateRangePicker` component to better match Figma (outline for the dropdown trigger, just like for the regular date range picker).
- Fixed bug where re-selecting the custom date range was triggering a change event that led to the range getting cleared out

## v0.3.9 (2025-04-28)

- Added `BasicDateRangePicker` component, with `ranges` option.

## v0.3.8 (2025-04-23)

Bug fixes:

- `Tabs`: Fixes style bug for `underlined` variant - background color for selected tab is now (correctly) transparent
- `CollapsibleBreadcrumbs`: Fixed a bug where a keyboard user had to tab twice to focus onto the menu trigger button

## v0.3.7 (2025-04-23)

- Modify variants in `Tabs` subcomponents to use enum strings and corrected the underlined style to match Figma more closely. Eliminated the jump due to underline appearing/hiding by having a transparent border for unselected tabs.

## v0.3.6 (2025-04-23)

- Add variant to `TabList` and `Tab` components to support underlined style

## v0.3.5 (2025-04-23)

- Add `Tabs` component

## v0.3.4 (2025-04-21)

- Add `CollapsibleBreadcrumbs` component

## v0.3.3 (2025-04-17)

- Add `Tooltip` component

## v0.3.2 (2025-04-17)

- Export `tailwindConfig` so that anyone using the design system can be in-sync with the tailwind setup and use all the same tailwind classes

## v0.3.1 (2025-04-15)

- Fix default color for Avatar fallback and add ability to override this.

## v0.3.0 (2025-04-15)

- Export everything from `Field` component, as needed for some sub-components (like Label)

## v0.2.9 (2025-04-15)

- Export everything from `Menu` component (including `MenuItem` required by `BasicMenu`)

## v0.2.8 (2025-04-15)

- Added `BasicMenu` component

## v0.2.7 (2025-04-14)

- Added `JollySelect` component

## v0.2.6 (2025-04-10)

- Added `Sidebar` component
- Added `Breadcrumbs` component
- Added `Status` component
- Added `BasicDatePicker` component
- Exported ALL the JollyUI DatePicker / Calendar / DateField components
- Externalized the `react-aria-components` to make it possible for users of the system to integrate with their routers (for example with Tanstack router)

## v0.2.5 (2025-04-10)

- New icons
- Added `Avatar` component
- Updated `Slider` component to take in a className prop for styling
- Added `Checkbox` component
- Added `Table` component
- Added `Switch` component
- Added `Popover` component
- Added `BasicHeader` component

## v0.2.4 (2025-04-07)

- Added `BoxLabel` component

## v0.2.3 (2025-04-04)

- Added `Slider` component

## v0.2.2 (2025-04-03)

- Added `Skeleton` component

## v0.2.1 (2025-03-26)

- Added `ExternalLink` component
- Basic Footer: Vertically align content to the center
- Button: corrected color of icons so it matches the text for `link` variant and added tests for this using lucide icons

## v0.2.0 (2025-03-26)

- Updated `BasicFooter` to adjust dark/light mode styles to match design and added a `isBackgroundTransparent` boolean to remove the background that would otherwise appear
- In `BasicFooter`, added styling for font weight and spacing for links

## v0.1.9 (2025-03-26)

- Added BasicFooter component.

## v0.1.8 (2025-03-26)

- Added LoadingAnimation component.

## v0.1.7 (2025-03-25)

- Added `AnimatedMorphingGradients` component.
- At some point `Dialog` accepted extra unknown properties, which included things like style/className. This restores that ability so that the max width can be set via the style attribute and className can be set to add styles to the content.

## v0.1.6 (2025-03-21)

- Added export for custom react icons.

## v0.1.5 (2025-03-21)

- Added new icons
- Removed unused, non lucide-react icons

## v0.1.4 (2025-03-19)

- Updated dark mode dialog background color to #3A3A3A per new guidance

## v0.1.3 (2025-03-19)

- Actually publish before creating new version (see changes from 0.1.2)

## v0.1.2 (2025-03-19)

- Added 'h3' style to support login page
- Changed the default stroke-width for lucide icons to 1.5
- Changed dialog background to a new tailwind color variable (bg-dialog-background) that matches the Figma (dark mode bg should be #252525)

## v0.1.1 (2025-03-19)

Changes to Dialog component:

- Fixed: non-modal dialog was incorrectly trapping keyboard input
- To support translations, added ability to set the aria-label for the top right close button (the "X"), as well as change the contents (so you can use another icon for example).
- Added support for children to set the dialog's contents ("content" is still supported)

## v0.1.0 (2025-03-18)

- Added BrandLogo component
- Added useDarkMode hook

## v0.0.9 (2025-03-14)

- Added @icona/generate to auto-generate react icons from figma file. /src/icons/react/ include custom icons that just temporary until actual designs come in.
- Published to figma

## v0.0.8 (2025-03-13)

- Added Dialog component and stories.
- Updated react-aria-components to 1.7.1 due to npm audit fix

## v0.0.7 (2025-03-11)

- Added placeholder support to TextField component.

## v0.0.6 (2025-03-11)

- Breaking change: Downgraded back to Tailwind V3 because JollyUI was not ready yet for Tailwind V4 (even though ShadCN is). You will need to downgrade tailwind in your code as well in order to use this version
- Created TextField component, directly using JollyTextField, and exported it at the root.

## v0.0.5 (2025-03-06)

Aligned Button component styles with Figma, including Figma Code Connect.

## v0.0.4 (2025-03-06)

Exported the CSS for the components since tailwind generates only the CSS that's needed by the React components. To use the design system you will need to import @ailevate/design-system/index.css into your project's main css file (for example, index.css). Updated to Tailwind v04.0.11

## v0.0.3 (2025-03-05)

Changed the name of the project to @ailevate/design-system to align with org name in npm and updated figma connect to match this.

## v0.0.2 (2025-03-04)

Changed the name of the project to @ailevate-llc/design-system and set the publishConfig access to protected so that this package can be published within the scope of the organization.

## v0.0.1 (2025-02-27)

- Initial release.
