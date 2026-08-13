# Token diff: code (`src/tailwind.css`) vs Figma

- Figma source: `tokens/figma/tokens.json`
- Code tokens compared: 166 semantic, 199 primitive (AILDS internal layer excluded)
- Figma tokens: 248 semantic, 123 primitive

Values shown as `light / dark` (single value = same in both modes).

## 1. Value drift — same token, different value (48)

Code and Figma both define these, with different resolved values. Each one is either a Storybook-side adjustment Figma should adopt, or a Figma update the code missed. **Review with design.**

| Code variable | Figma variable | code → figma |
|---|---|---|
| `--tokens-base-text` | `--base-text` | `#262626 / #f5f5f5 → #18191b / #ffffff` |
| `--tokens-base-text-invert` | `--base-text-invert` | `#f5f5f5 / #262626 → #fafafa / #18191b` |
| `--tokens-base-border` | `--base-border` | `#c9c9c9 / #757575 → #cdcbcc / #28272a` |
| `--tokens-base-bg` | `--base-bg` | `#ffffff / #1f2023 → #ffffff / #18191b` |
| `--tokens-nav-active-bg` | `--nav-active-bg` | `#fde7d3 / #614b33 → #fbeeea / #1f437a` |
| `--tokens-logo-text` | `--logo-text` | `#262626 / #ffffff → #142d52 / #ffffff` |
| `--tokens-button-text-base` | `--button-text-base` | `#ffffff → #fafafa` |
| `--tokens-button-primary-primary-base` | `--button-primary-primary-base` | `#eb5c28 → #d95326` |
| `--tokens-button-primary-primary-bg` | `--button-primary-primary-bg` | `#eb5c28 → #d95326` |
| `--tokens-button-primary-primary-active-bg` | `--button-primary-primary-active-bg` | `#ef7c52 → #e07552` |
| `--tokens-button-primary-primary-disabled-bg` | `--button-primary-primary-disabled-bg` | `#b0b0b0 / #ffffff → #cdcbcc / #4c4a4f` |
| `--tokens-nav-text` | `--nav-text` | `#262626 / #f5f5f5 → #18191b / #f3f2f2` |
| `--tokens-nav-bg` | `--nav-bg` | `#ffffff / #1f2023 → #fafafa / #0c0d0d` |
| `--tokens-nav-hover-bg` | `--nav-hover-bg` | `#f5f5f5 / #2e2e2e → #f3f2f2 / #4c4a4f` |
| `--tokens-button-mono-mono-border` | `--button-mono-mono-border` | `#c9c9c9 → #cdcbcc / #4c4a4f` |
| `--tokens-form-text-label` | `--form-text-label` | `#4f4f4f / #c9c9c9 → #4c4a4f / #cdcbcc` |
| `--tokens-button-mono-mono-text` | `--button-mono-mono-text` | `#262626 / #f5f5f5 → #142d52 / #fafafa` |
| `--tokens-button-destruct-destruct-base` | `--button-destruct-destruct-base` | `#dc2828 → #c73123` |
| `--tokens-button-mono-mono-icon` | `--button-mono-mono-icon` | `#262626 → #142d52 / #fafafa` |
| `--tokens-button-destruct-destruct-bg` | `--button-destruct-destruct-bg` | `#dc2828 → #c73123` |
| `--tokens-button-destruct-destruct-hover-bg` | `--button-destruct-destruct-hover-bg` | `#e25050 → #dd4d40` |
| `--tokens-button-destruct-destruct-disabled-bg` | `--button-destruct-destruct-disabled-bg` | `#b0b0b0 / #ffffff → #cdcbcc / #4c4a4f` |
| `--tokens-button-destruct-destruct-text` | `--button-destruct-destruct-text` | `#ffffff → #9b979a / #827d82` |
| `--tokens-form-field-bg` | `--form-field-bg` | `#f5f5f5 / #3b3b3b → #f3f2f2 / #28272a` |
| `--tokens-form-text-placeholder` | `--form-text-placeholder` | `#b0b0b0 → #9b979a / #827d82` |
| `--tokens-base-icons` | `--base-icons` | `#262626 / #f5f5f5 → #4c4a4f / #cdcbcc` |
| `--tokens-panel-bg` | `--panel-bg` | `#f5f5f5 / #3b3b3b → #e6e5e5 / #18191b` |
| `--design-system-internals-usage-section-bg` | `--design-system-internals-usage-section-bg` | `#a4a2a2 / #404040 → #b4b1b3 / #4c4a4f` |
| `--design-system-internals-usage-screen-border` | `--design-system-internals-usage-screen-border` | `#4f4f4f / #8a8a8a → #28272a / #827d82` |
| `--design-system-internals-usage-screen-bg` | `--design-system-internals-usage-screen-bg` | `#f5f5f5 / #2e2e2e → #f3f2f2 / #18191b` |
| `--tokens-nav-head` | `--nav-head` | `#4f4f4f / #f5f5f5 → #28272a / #fafafa` |
| `--design-system-internals-component-section-bg` | `--design-system-internals-component-section-bg` | `#404040 / #dedede → #4c4a4f / #cdcbcc` |
| `--design-system-internals-component-comp-set-bg` | `--design-system-internals-component-comp-set-bg` | `#f5f5f5 / #2e2e2e → #f3f2f2 / #18191b` |
| `--tokens-nav-text-sub` | `--nav-text-sub` | `#4f4f4f / #f5f5f5 → #4c4a4f / #cdcbcc` |
| `--tokens-panel-head` | `--panel-head` | `#c9c9c9 / #757575 → #cdcbcc / #827d82` |
| `--text-headings` | `--text-headings` | `#262626 / #f5f5f5 → #18191b / #f3f2f2` |
| `--text-body` | `--text-body` | `#262626 / #f5f5f5 → #18191b / #f3f2f2` |
| `--text-action` | `--text-action` | `#8367ad → #295aa3 / #668fcc` |
| `--text-action-hover` | `--text-action-hover` | `#9b84bd → #4073bf / #8cabd9` |
| `--text-muted` | `--text-muted` | `#666666 / #c9c9c9 → #676369 / #b4b1b3` |
| `--text-placeholder` | `--text-placeholder` | `#757575 / #c9c9c9 → #827d82` |
| `--text-disabled` | `--text-disabled` | `#969696 → #9b979a / #676369` |
| `--text-error` | `--text-error` | `#dc2828 → #c73123 / #dd4d40` |
| `--text-success` | `--text-success` | `#077d56 → #376737 / #89bf89` |
| `--surface-page` | `--surface-page` | `#f5f5f5 / #262626 → #f3f2f2 / #0c0d0d` |
| `--surface-card` | `--surface-card` | `#ffffff / #3b3b3b → #fafafa / #18191b` |
| `--surface-action` | `--surface-action` | `#8367ad → #295aa3 / #4073bf` |
| `--surface-action-hover` | `--surface-action-hover` | `#9b84bd → #4073bf / #668fcc` |

## 2. Code-only color tokens (91)

Defined in code with no name match in the Figma export. Where a Figma token has the identical light+dark values, it is listed as a probable rename.

| Code variable | Value | Probable Figma rename |
|---|---|---|
| `--tokens-control-read-only-bg` | `#c9c9c9 / #666666` |  |
| `--tokens-base-bg-2` | `#f5f5f5 / #2e2e2e` |  |
| `--tokens-base-bg-sub` | `#f5f5f5 / #3b3b3b` |  |
| `--tokens-button-primary-light-primary-text` | `#eb5c28` |  |
| `--tokens-button-primary-light-primary-icon` | `#eb5c28` |  |
| `--tokens-button-primary-light-primary-active-bg` | `#fde7d3 / #614b33` |  |
| `--tokens-button-primary-light-primary-border` | `#eb5c28` |  |
| `--tokens-button-primary-light-primary-disabled-text` | `#b0b0b0 / #ffffff` |  |
| `--tokens-button-primary-light-primary-disabled-icon` | `#b0b0b0 / #ffffff` |  |
| `--tokens-button-primary-light-primary-disabled-border` | `#b0b0b0 / #ffffff` |  |
| `--tokens-button-mono-mono-bg` | `#ffffff` | `--design-system-internals-component-color, text-on-action` |
| `--tokens-claim-stage-1-base` | `#bc4e9c` |  |
| `--tokens-chart-green-line` | `#2a9d90` |  |
| `--tokens-claim-stage-1-medium` | `#c86faf` |  |
| `--tokens-claim-stage-1-light` | `#e4b9d9` |  |
| `--tokens-claim-stage-2-base` | `#8367ad` |  |
| `--tokens-claim-stage-3-base` | `#00b0e6` |  |
| `--tokens-claim-stage-3-medium` | `#34c2ea` |  |
| `--tokens-claim-stage-3-light` | `#99dff5` |  |
| `--tokens-claim-stage-2-medium` | `#9b84bd` |  |
| `--tokens-claim-stage-2-light` | `#cec3df` |  |
| `--tokens-chart-green-fill-top` | `#2a9d90@0.8` |  |
| `--tokens-chart-green-fill-middle` | `#2a9d90@0.4` |  |
| `--tokens-chart-green-fill-bottom` | `#2a9d90@0.1` |  |
| `--tokens-button-destruct-light-destruct-text` | `#dc2828` |  |
| `--tokens-button-destruct-light-destruct-icon` | `#dc2828` |  |
| `--tokens-button-destruct-light-destruct-border` | `#dc2828` |  |
| `--tokens-button-destruct-light-destruct-hover-bg` | `#f8d3d3` |  |
| `--tokens-button-destruct-light-destruct-disabled-text` | `#b0b0b0 / #ffffff` |  |
| `--tokens-button-destruct-light-destruct-disabled-icon` | `#b0b0b0 / #ffffff` |  |
| `--tokens-button-destruct-light-destruct-disabled-border` | `#b0b0b0 / #ffffff` |  |
| `--tokens-chart-purple-line` | `#8367ad` |  |
| `--tokens-chart-red-line` | `#dc2828` |  |
| `--tokens-chart-orange-line` | `#e76e50` |  |
| `--tokens-chart-violet-line` | `#bc4e9c` |  |
| `--tokens-chart-blue-line` | `#00b0e6` |  |
| `--tokens-chart-blue-fill-top` | `#00b0e6@0.8` |  |
| `--tokens-chart-blue-fill-bottom` | `#00b0e6@0.1` |  |
| `--tokens-chart-orange-fill-top` | `#e76e50@0.8` |  |
| `--tokens-chart-orange-fill-bottom` | `#e76e50@0.1` |  |
| `--tokens-chart-violet-fill-top` | `#bc4e9c@0.8` |  |
| `--tokens-chart-violet-fill-bottom` | `#bc4e9c@0.1` |  |
| `--tokens-chart-purple-fill-top` | `#8367ad@0.8` |  |
| `--tokens-chart-purple-fill-bottom` | `#8367ad@0.1` |  |
| `--tokens-chart-red-fill-top` | `#dc2828@0.8` |  |
| `--tokens-chart-red-fill-middle` | `#dc2828@0.4` |  |
| `--tokens-chart-red-fill-bottom` | `#dc2828@0.1` |  |
| `--tokens-chart-violet-fill-light` | `#f7eaf3` |  |
| `--tokens-chart-orange-fill-light` | `#fceeea` |  |
| `--tokens-chart-blue-fill-light` | `#e5f7fc` |  |
| `--tokens-chart-purple-fill-light` | `#f2f0f7` |  |
| `--tokens-chart-green-fill-light` | `#eaf5f4` |  |
| `--tokens-chart-yellow-fill-light` | `#fff6cc` |  |
| `--tokens-agent-tile-clinical-bg` | `#bc4e9c@0.1` |  |
| `--tokens-agent-tile-clinical-outline` | `#bc4e9c` |  |
| `--tokens-agent-tile-clinical-icon-bg` | `#bc4e9c@0.1` |  |
| `--tokens-agent-tile-policy-bg` | `#2a9d90@0.1` |  |
| `--tokens-agent-tile-policy-outline` | `#2a9d90` |  |
| `--tokens-agent-tile-policy-icon-bg` | `#2a9d90@0.1` |  |
| `--tokens-agent-tile-contract-bg` | `#00b0e6@0.1` |  |
| `--tokens-agent-tile-contract-outline` | `#00b0e6` |  |
| `--tokens-agent-tile-contract-icon-bg` | `#00b0e6@0.1` |  |
| `--tokens-agent-tile-denial-bg` | `#e76e50@0.1` |  |
| `--tokens-agent-tile-denial-outline` | `#e76e50` |  |
| `--tokens-agent-tile-denial-icon-bg` | `#e76e50@0.1` |  |
| `--tokens-claim-text` | `#4b4db4 / #ffffff` |  |
| `--tokens-error-base` | `#dc2828` |  |
| `--tokens-error-medium` | `#e25050` |  |
| `--tokens-error-light` | `#f8d3d3` |  |
| `--tokens-error-extra-light` | `#fdf7f7 / #dc2828@0.1` |  |
| `--tokens-warn-base` | `#fed83e` |  |
| `--tokens-warn-medium` | `#feed9f` |  |
| `--tokens-warn-light` | `#fff6cc` |  |
| `--tokens-success-base` | `#077d56` |  |
| `--tokens-success-medium` | `#4a966f` |  |
| `--tokens-success-light` | `#ddf8de` |  |
| `--tokens-success-extra-light` | `#f7fdf7 / #2a9d90@0.1` |  |
| `--tokens-cta-disabled` | `#b0b0b0 / #ffffff` |  |
| `--tokens-cta-primary-base` | `#eb5c28` |  |
| `--tokens-cta-secondary-base` | `#8367ad` |  |
| `--tokens-cta-secondary-medium` | `#9b84bd` |  |
| `--tokens-cta-secondary-light` | `#e7e2ee` |  |
| `--tokens-cta-primary-medium` | `#ef7c52` |  |
| `--tokens-cta-primary-light` | `#fbe0d5` |  |
| `--design-system-internals-component-Color` | `#ffffff` | `--design-system-internals-component-color, text-on-action` |
| `--surface-page-skeleton` | `#ffffff / #3b3b3b` |  |
| `--surface-page-skeleton-contrast` | `#e3e3e3 / #4f4f4f` |  |
| `--surface-card-skeleton` | `#f5f5f5 / #262626` |  |
| `--surface-card-skeleton-contrast` | `#e3e3e3 / #4f4f4f` |  |
| `--surface-success-skeleton` | `#ddf8de` |  |
| `--surface-success-skeleton-contrast` | `#077d56` |  |

## 3. Figma-only tokens — new, not yet in code (173)

| Figma variable | Value |
|---|---|
| `--base-bg-page` | `#f3f2f2 / #18191b` |
| `--base-border-sub` | `#e6e5e5 / #676369` |
| `--base-footer` | `#142d52 / #050b14` |
| `--base-icons-sub` | `#676369 / #f3f2f2` |
| `--base-tooltip-bg` | `#fafafa / #28272a` |
| `--base-tooltip-border` | `#cdcbcc / #28272a` |
| `--base-card` | `#ffffff / #0c0d0d` |
| `--base-text-50` | `#4c4a4f / #cdcbcc` |
| `--base-column-header` | `#f3f2f2 / #18191b` |
| `--base-column-button` | `#f3f2f2 / #28272a` |
| `--base-bg-drawer` | `#fafafa / #28272a` |
| `--base-check` | `#e07552 / #4073bf` |
| `--button-light-primary-light-primary-border` | `#d95326 / #e07552` |
| `--button-light-primary-light-primary-text` | `#d95326 / #e07552` |
| `--button-light-primary-light-primary-active-bg` | `#fbeeea / #18191b` |
| `--button-light-primary-light-primary-disabled-text` | `#cdcbcc / #4c4a4f` |
| `--button-light-primary-light-primary-disabled-border` | `#cdcbcc / #4c4a4f` |
| `--button-light-primary-light-primary-disabled-icon` | `#9b979a / #676369` |
| `--button-light-primary-light-primary-icon` | `#d95326 / #e07552` |
| `--button-light-destruct-light-destruct-text` | `#c73123 / #e5766c` |
| `--button-light-destruct-light-destruct-border` | `#c73123 / #dd4d40` |
| `--button-light-destruct-light-destruct-hover-bg` | `#fcefee / #1c0503` |
| `--button-light-destruct-light-destruct-disabled-text` | `#9b979a / #676369` |
| `--button-light-destruct-light-destruct-disabled-border` | `#cdcbcc / #4c4a4f` |
| `--button-light-destruct-light-destruct-disabled-icon` | `#9b979a / #676369` |
| `--button-light-destruct-light-destruct-icon` | `#c73123 / #e5766c` |
| `--button-secondary-primary-base` | `#142d52 / #295aa3` |
| `--button-secondary-primary-bg` | `#142d52 / #295aa3` |
| `--button-secondary-primary-active-bg` | `#1f437a / #4073bf` |
| `--button-secondary-primary-disabled-bg` | `#cdcbcc / #4c4a4f` |
| `--button-light-secondary-light-primary-text` | `#142d52 / #b3c7e5` |
| `--button-light-secondary-light-primary-icon` | `#142d52 / #b3c7e5` |
| `--button-light-secondary-light-primary-active-bg` | `#ebf1fa / #0a1629` |
| `--button-light-secondary-light-primary-border` | `#142d52 / #668fcc` |
| `--button-light-secondary-light-primary-disabled-text` | `#9b979a / #676369` |
| `--button-light-secondary-light-primary-disabled-icon` | `#9b979a / #676369` |
| `--button-light-secondary-light-primary-disabled-border` | `#cdcbcc / #4c4a4f` |
| `--button-mono-mono-hover-bg` | `#f3f2f2 / #28272a` |
| `--button-mono-mono-disabled-text` | `#9b979a / #676369` |
| `--button-mono-mono--disabled-icon` | `#9b979a / #676369` |
| `--button-link-mono-text` | `#295aa3 / #668fcc` |
| `--button-link-mono-icon` | `#295aa3 / #668fcc` |
| `--button-link-mono-hover` | `#1f437a / #8cabd9` |
| `--button-link-mono-disabled-text` | `#9b979a / #676369` |
| `--button-link-mono--disabled-icon` | `#9b979a / #676369` |
| `--form-tag-bg` | `#e6e5e5` |
| `--disabled-disabled-bg` | `#cdcbcc / #4c4a4f` |
| `--disabled-disabled-text-icon` | `#9b979a / #827d82` |
| `--disabled-disabled-border` | `#cdcbcc / #4c4a4f` |
| `--disabled-disabled-light-text-icon` | `#9b979a / #676369` |
| `--success-bg` | `#eef6ee / #376737` |
| `--success-bg-50` | `#f7fbf7 / #152615` |
| `--success-border` | `#bedcbe / #234023` |
| `--success-icon` | `#519751 / #89bf89` |
| `--success-text` | `#376737 / #bedcbe` |
| `--success-hover` | `#ddecdd / #152615` |
| `--success-text-strong` | `#152615 / #ddecdd` |
| `--success-border-50` | `#eef6ee / #152615` |
| `--warn-bg` | `#fcf3cf / #917108` |
| `--warn-bg-50` | `#fef9e7 / #614a05` |
| `--warn-border` | `#f7dc6e / #614a05` |
| `--warn-icon` | `#c49b08 / #f5d03d` |
| `--warn-text` | `#917108 / #fae89e` |
| `--warn-hover` | `#fae89e / #614a05` |
| `--warn-text-strong` | `#614a05 / #fcf3cf` |
| `--warn-border-50` | `#fcf3cf / #302403` |
| `--error-bg` | `#f4c6c2 / #77160d` |
| `--error-bg-50` | `#fcefee / #491308` |
| `--error-border` | `#e5766c / #77160d` |
| `--error-hover` | `#ed9e97 / #491308` |
| `--error-text` | `#c73123 / #ed9e97` |
| `--error-icon` | `#c73123 / #dd4d40` |
| `--error-text-strong` | `#491308 / #f4c6c2` |
| `--error-border-50` | `#f4c6c2 / #491308` |
| `--info-bg` | `#d9e4f1 / #1f437a` |
| `--info-bg-50` | `#ebf1fa / #142d52` |
| `--info-border` | `#8cabd9 / #1f437a` |
| `--info-icon` | `#295aa3 / #668fcc` |
| `--info-text` | `#295aa3 / #b3c7e5` |
| `--info-hover` | `#b3c7e5 / #142d52` |
| `--info-text-strong` | `#142d52 / #d9e4f1` |
| `--info-border-50` | `#d9e4f1 / #0a1629` |
| `--neutral-bg` | `#fafafa / #4c4a4f` |
| `--neutral-bg-50` | `#f3f2f2 / #28272a` |
| `--neutral-border` | `#cdcbcc / #4c4a4f` |
| `--neutral-icon` | `#676369 / #9b979a` |
| `--neutral-text` | `#676369 / #cdcbcc` |
| `--neutral-hover` | `#e6e5e5 / #4c4a4f` |
| `--neutral-text-strong` | `#28272a / #e6e5e5` |
| `--neutral-border-50` | `#e6e5e5 / #18191b` |
| `--brand-bg-50` | `#fbeeea / #57210f` |
| `--brand-border` | `#f0baa8 / #823217` |
| `--brand-icon` | `#ad421f / #e07552` |
| `--brand-text` | `#ad421f / #f0baa8` |
| `--brand-text-strong` | `#57210f / #f7ddd4` |
| `--brand-hover` | `#f7ddd4 / #823217` |
| `--brand-border-50` | `#f7ddd4 / #2b1108` |
| `--brand-bg` | `#f7ddd4 / #823217` |
| `--accents-purple-bg-50` | `#f5eff6 / #3d2442` |
| `--accents-purple-border` | `#d6bddb / #5c3663` |
| `--accents-purple-icon` | `#7a4785 / #ad7ab8` |
| `--accents-purple-text` | `#7a4785 / #d6bddb` |
| `--accents-purple-text-strong` | `#3d2442 / #ecdcef` |
| `--accents-purple-hover` | `#ecdcef / #5c3663` |
| `--accents-purple-bg` | `#ecdcef / #5c3663` |
| `--accents-teal-hover` | `#c9e8e3 / #206055` |
| `--accents-teal-border` | `#a6d9d0 / #206055` |
| `--accents-teal-text-strong` | `#1a4d44 / #c9e8e3` |
| `--accents-teal-text` | `#206055 / #a6d9d0` |
| `--accents-teal-icon` | `#318174 / #5ebaab` |
| `--accents-teal-bg-50` | `#edf7f5 / #1a4d44` |
| `--accents-teal-bg` | `#c9e8e3 / #206055` |
| `--accents-violet-bg-50` | `#f7eef5 / #56294f` |
| `--accents-violet-border` | `#debad8 / #67325e` |
| `--accents-violet-icon` | `#8a427e / #bd75b1` |
| `--accents-violet-text` | `#8a427e / #debad8` |
| `--accents-violet-text-strong` | `#56294f / #debad8` |
| `--accents-violet-hover` | `#eeddeb / #67325e` |
| `--accents-violet-bg` | `#eeddeb / #67325e` |
| `--accents-lagoon-bg-50` | `#ebf6fa / #144252` |
| `--accents-lagoon-border` | `#addbeb / #1f637a` |
| `--accents-lagoon-icon` | `#2985a3 / #5cb8d6` |
| `--accents-lagoon-text` | `#2985a3 / #addbeb` |
| `--accents-lagoon-text-strong` | `#144252 / #d6edf5` |
| `--accents-lagoon-hover` | `#d6edf5 / #1f637a` |
| `--accents-lagoon-bg` | `#d6edf5 / #1f637a` |
| `--accents-brown-bg-50` | `#f6f3ef / #423324` |
| `--accents-brown-border` | `#dbccbd / #634936` |
| `--accents-brown-icon` | `#856647 / #b8997a` |
| `--accents-brown-text` | `#856647 / #dbccbd` |
| `--accents-brown-text-strong` | `#423324 / #efe5dc` |
| `--accents-brown-hover` | `#efe5dc / #634936` |
| `--accents-brown-bg` | `#efe5dc / #634936` |
| `--chart-surface-gridline` | `#e6e5e5 / #4c4a4f` |
| `--chart-surface-baseline` | `#b4b1b3 / #4c4a4f` |
| `--chart-surface-axis-text` | `#676369 / #9b979a` |
| `--chart-surface-axis-text-strong` | `#28272a / #cdcbcc` |
| `--chart-quantitative-positive` | `#376737 / #89bf89` |
| `--chart-quantitative-warning` | `#f2c40d / #f5d03d` |
| `--chart-quantitative-neutral` | `#827d82 / #9b979a` |
| `--chart-quantitative-negative` | `#9c261c / #dd4d40` |
| `--chart-line-chart-sparkline` | `#519751 / #89bf89` |
| `--chart-line-chart-area-fill-top` | `0.2` |
| `--chart-line-chart-area-fill-bottom` | `0` |
| `--chart-line-chart-area-fill-angle` | `180` |
| `--chart-line-chart-area-stroke-width` | `2.5` |
| `--design-system-internals-component-color` | `#ffffff` |
| `--surface-transparent` | `#ffffff40` |
| `--font-family-display` | `satoshi` |
| `--font-family-header` | `inter` |
| `--font-family-body` | `inter` |
| `--font-family-code` | `menlo` |
| `--font-family-blockquote` | `poppins` |
| `--font-weight-reg-400` | `regular` |
| `--font-weight-med-500` | `medium` |
| `--font-weight-bold-700` | `bold` |
| `--font-size-xxs` | `12` |
| `--font-size-xs` | `14` |
| `--font-size-sm` | `16` |
| `--font-size-md` | `18` |
| `--font-size-lg` | `24` |
| `--font-size-xl` | `36` |
| `--font-size-2xl` | `48` |
| `--font-size-3xl` | `64` |
| `--font-size-3xs` | `10` |
| `--font-line-height-xxs` | `16` |
| `--font-line-height-xs` | `20` |
| `--font-line-height-sm` | `24` |
| `--font-line-height-md` | `32` |
| `--font-line-height-lg` | `40` |
| `--spacing-quad-32` | `32` |
| `--spacing-quintuple-40` | `40` |
| `--line-weight-icon` | `1.5` |

## 4. Matched and equal (27)

<details><summary>Expand</summary>

| Code variable | Figma variable | Value |
|---|---|---|
| `--text-on-action` | `--text-on-action` | `#ffffff → #ffffff` |
| `--spacing-quarter-standard-2` | `--spacing-quarter-standard-2` | `0.125rem → 2` |
| `--border-base-1` | `--border-base-1` | `1px → 1` |
| `--spacing-half-standard-4` | `--spacing-half-standard-4` | `0.25rem → 4` |
| `--height-pico-12` | `--height-pico-12` | `0.75rem → 12` |
| `--height-nano-16` | `--height-nano-16` | `1rem → 16` |
| `--height-micro-24` | `--height-micro-24` | `1.5rem → 24` |
| `--height-tiny-32` | `--height-tiny-32` | `2rem → 32` |
| `--height-small-40` | `--height-small-40` | `2.5rem → 40` |
| `--height-medium-48` | `--height-medium-48` | `3rem → 48` |
| `--height-large-56` | `--height-large-56` | `3.5rem → 56` |
| `--border-radius-base-6` | `--border-radius-base-6` | `0.375rem → 6` |
| `--border-radius-tiny-2` | `--border-radius-tiny-2` | `0.125rem → 2` |
| `--border-radius-round` | `--border-radius-round` | `1000px → 1000` |
| `--height-x-large-64` | `--height-x-large-64` | `4rem → 64` |
| `--height-xx-large-72` | `--height-xx-large-72` | `4.5rem → 72` |
| `--height-3x-large-80` | `--height-3x-large-80` | `5rem → 80` |
| `--height-4x-large-88` | `--height-4x-large-88` | `5.5rem → 88` |
| `--height-5x-large-96` | `--height-5x-large-96` | `6rem → 96` |
| `--height-icon-base-20` | `--height-icon-base-20` | `1.25rem → 20` |
| `--spacing-standard-8` | `--spacing-standard-8` | `0.5rem → 8` |
| `--spacing-double-16` | `--spacing-double-16` | `1rem → 16` |
| `--spacing-triple-24` | `--spacing-triple-24` | `1.5rem → 24` |
| `--design-system-internals-screen-border-width` | `--design-system-internals-screen-border-width` | `0.25rem → 4` |
| `--border-thick-4` | `--border-thick-4` | `0.25rem → 4` |
| `--rounded-md` | `--rounded-md` | `unresolved → unresolved` |
| `--rounded-lg` | `--rounded-lg` | `unresolved → unresolved` |

</details>

## 5. Primitive palette migration

Old primitives whose exact value exists in the new palette (2):

<details><summary>Expand</summary>

| Old primitive | New primitive(s) | Value |
|---|---|---|
| `--primitives-neutrals-00` | `--color-white` | `#ffffff` |
| `--_archive-v1-primitives-neutrals-00` | `--color-white` | `#ffffff` |

</details>

Old primitives with no value match in the new palette — retired colors still referenced by code (197):

| Old primitive | Value |
|---|---|
| `--_archive-v1-tokens-error-100` | `#dc2828` |
| `--_archive-v1-tokens-error-80` | `#e25050` |
| `--_archive-v1-tokens-error-60` | `#ea7b7b` |
| `--_archive-v1-tokens-error-40` | `#f1a7a7` |
| `--_archive-v1-tokens-error-20` | `#f8d3d3` |
| `--_archive-v1-tokens-success-100` | `#077d56` |
| `--_archive-v1-tokens-success-80` | `#4a966f` |
| `--_archive-v1-tokens-success-60` | `#76b28b` |
| `--_archive-v1-tokens-success-40` | `#b6ddbd` |
| `--_archive-v1-tokens-success-20` | `#ddf8de` |
| `--_archive-v1-tokens-cta-2-100` | `#eb5c28` |
| `--_archive-v1-tokens-cta-2-80` | `#ef7c52` |
| `--_archive-v1-tokens-cta-2-60` | `#f39c7c` |
| `--_archive-v1-tokens-cta-2-40` | `#f7bfab` |
| `--_archive-v1-tokens-cta-2-20` | `#fbe0d5` |
| `--_archive-v1-tokens-cta-secondary-100` | `#8367ad` |
| `--_archive-v1-tokens-cta-secondary-80` | `#9b84bd` |
| `--_archive-v1-tokens-cta-secondary-60` | `#b3a2cd` |
| `--_archive-v1-tokens-cta-secondary-40` | `#cec3df` |
| `--_archive-v1-tokens-cta-secondary-20` | `#e7e2ee` |
| `--primitives-primary-p-1-100` | `#1f21a3` |
| `--primitives-secondary-s-1-100` | `#233167` |
| `--primitives-neutrals-105` | `#1f2023` |
| `--primitives-neutrals-100` | `#262626` |
| `--primitives-neutrals-95` | `#2e2e2e` |
| `--primitives-neutrals-90` | `#3b3b3b` |
| `--primitives-neutrals-80` | `#4f4f4f` |
| `--primitives-neutrals-70` | `#666666` |
| `--primitives-neutrals-60` | `#757575` |
| `--primitives-neutrals-50` | `#969696` |
| `--primitives-neutrals-40` | `#b0b0b0` |
| `--primitives-neutrals-30` | `#c9c9c9` |
| `--primitives-neutrals-20` | `#e3e3e3` |
| `--primitives-neutrals-10` | `#f5f5f5` |
| `--primitives-neutrals-black` | `#000000` |
| `--primitives-system-sy-1-100` | `#dc2828` |
| `--primitives-system-sy-2-100` | `#077d56` |
| `--primitives-system-sy-3-100` | `#12ba82` |
| `--primitives-system-sy-3-80` | `#43c79b` |
| `--primitives-system-sy-3-60` | `#72d5b4` |
| `--primitives-system-sy-3-40` | `#a1e3cd` |
| `--primitives-system-sy-3-20` | `#d0f1e6` |
| `--primitives-system-sy-2-80` | `#4a966f` |
| `--primitives-system-sy-2-60` | `#76b28b` |
| `--primitives-system-sy-2-40` | `#b6ddbd` |
| `--primitives-system-sy-2-20` | `#ddf8de` |
| `--primitives-system-sy-1-80` | `#e25050` |
| `--primitives-system-sy-1-60` | `#ea7b7b` |
| `--primitives-system-sy-1-40` | `#f1a7a7` |
| `--primitives-system-sy-1-20` | `#f8d3d3` |
| `--primitives-system-sy-1-10` | `#fdf7f7` |
| `--primitives-dark-mode-dark-p-1` | `#353550` |
| `--primitives-dark-mode-dark-p-2` | `#5d4137` |
| `--primitives-dark-mode-dark-p-3` | `#614b33` |
| `--primitives-secondary-s-1-80` | `#505b86` |
| `--primitives-secondary-s-1-60` | `#7b82a3` |
| `--primitives-secondary-s-1-40` | `#a8adc2` |
| `--primitives-secondary-s-1-20` | `#d5d7e2` |
| `--primitives-secondary-s-2-100` | `#1e568a` |
| `--primitives-secondary-s-2-80` | `#4b77a0` |
| `--primitives-secondary-s-2-60` | `#799bb9` |
| `--primitives-secondary-s-2-40` | `#a5bccf` |
| `--primitives-secondary-s-2-20` | `#d1dce6` |
| `--primitives-secondary-s-2-100-2` | `#1e568a` |
| `--primitives-secondary-s-9-100` | `#8367ad` |
| `--primitives-secondary-s-9-80` | `#9b84bd` |
| `--primitives-secondary-s-9-60` | `#b3a2cd` |
| `--primitives-secondary-s-9-40` | `#cec3df` |
| `--primitives-secondary-s-9-20` | `#e7e2ee` |
| `--primitives-primary-p-1-80` | `#4b4db4` |
| `--primitives-primary-p-1-60` | `#7a7bc7` |
| `--primitives-primary-p-1-40` | `#a5a6d9` |
| `--primitives-primary-p-1-20` | `#d0d1eb` |
| `--primitives-primary-p-2-100` | `#eb5c28` |
| `--primitives-primary-p-2-80` | `#ef7c52` |
| `--primitives-primary-p-2-60` | `#f39c7c` |
| `--primitives-primary-p-2-40` | `#f7bfab` |
| `--primitives-primary-p-2-20` | `#fbe0d5` |
| `--primitives-primary-p-3-100` | `#ff8e14` |
| `--primitives-primary-p-3-80` | `#f8a04f` |
| `--primitives-primary-p-3-60` | `#fab87a` |
| `--primitives-primary-p-3-40` | `#fbd0a7` |
| `--primitives-primary-p-3-20` | `#fde7d3` |
| `--primitives-primary-p-3-10` | `#fff3e5` |
| `--primitives-primary-p-4-100` | `#e4ded8` |
| `--primitives-primary-p-4-80` | `#eae6e1` |
| `--primitives-primary-p-4-60` | `#f1edea` |
| `--primitives-primary-p-4-40` | `#f4f2f0` |
| `--primitives-primary-p-4-20` | `#fbfaf9` |
| `--_archive-v1-tokens-cta-3-100` | `#ff8e14 / #eb5c28` |
| `--_archive-v1-tokens-cta-3-80` | `#f8a04f / #ef7c52` |
| `--_archive-v1-tokens-cta-3-60` | `#fab87a / #f39c7c` |
| `--_archive-v1-tokens-cta-3-40` | `#fbd0a7 / #f7bfab` |
| `--_archive-v1-tokens-cta-3-20` | `#fde7d3 / #fbe0d5` |
| `--_archive-v1-tokens-cta-3-10` | `#fff3e5 / #fbe0d5` |
| `--_archive-v1-primitives-primary-p-5-100` | `#9eadbd` |
| `--_archive-v1-primitives-primary-p-5-80` | `#b4becb` |
| `--_archive-v1-primitives-primary-p-5-60` | `#c5cfd8` |
| `--_archive-v1-primitives-primary-p-5-40` | `#d7dde4` |
| `--_archive-v1-primitives-primary-p-5-20` | `#eaeef0` |
| `--_archive-v1-primitives-neutrals-105` | `#1f2023` |
| `--_archive-v1-primitives-accents-a-1-100` | `#fecd0b` |
| `--_archive-v1-primitives-neutrals-100` | `#262626` |
| `--_archive-v1-primitives-neutrals-95` | `#2e2e2e` |
| `--_archive-v1-primitives-neutrals-90` | `#3b3b3b` |
| `--_archive-v1-primitives-neutrals-80` | `#4f4f4f` |
| `--_archive-v1-primitives-neutrals-70` | `#666666` |
| `--_archive-v1-primitives-neutrals-60` | `#757575` |
| `--_archive-v1-primitives-neutrals-50` | `#969696` |
| `--_archive-v1-primitives-neutrals-40` | `#b0b0b0` |
| `--_archive-v1-primitives-neutrals-30` | `#c9c9c9` |
| `--_archive-v1-primitives-neutrals-20` | `#e3e3e3` |
| `--_archive-v1-primitives-neutrals-10` | `#f5f5f5` |
| `--_archive-v1-primitives-neutrals-black` | `#000000` |
| `--_archive-v1-primitives-accents-a-1-80` | `#fed83e` |
| `--_archive-v1-primitives-accents-a-1-60` | `#ffe16b` |
| `--_archive-v1-primitives-accents-a-1-40` | `#feed9f` |
| `--_archive-v1-primitives-accents-a-1-20` | `#fff6cc` |
| `--_archive-v1-primitives-accents-a-2-100` | `#f5ed61` |
| `--_archive-v1-primitives-accents-a-2-80` | `#f7f182` |
| `--_archive-v1-primitives-accents-a-2-60` | `#f9f49f` |
| `--_archive-v1-primitives-accents-a-2-40` | `#fcf8c0` |
| `--_archive-v1-primitives-accents-a-2-20` | `#fdfcdd` |
| `--primitives-accents-a-3-100` | `#8ad0c4` |
| `--primitives-accents-a-3-80` | `#a0dace` |
| `--primitives-accents-a-3-60` | `#bae3dc` |
| `--primitives-accents-a-3-40` | `#d0ece7` |
| `--primitives-accents-a-3-20` | `#e6f4f2` |
| `--_archive-v1-primitives-accents-a-4-100` | `#428a78` |
| `--_archive-v1-primitives-accents-a-4-80` | `#68a194` |
| `--_archive-v1-primitives-accents-a-4-60` | `#8eb8ae` |
| `--_archive-v1-primitives-accents-a-4-40` | `#b4d0c9` |
| `--_archive-v1-primitives-accents-a-4-20` | `#d9e7e4` |
| `--_archive-v1-primitives-accents-a-5-100` | `#3b878c` |
| `--_archive-v1-primitives-accents-a-5-80` | `#64a1a6` |
| `--_archive-v1-primitives-accents-a-5-60` | `#89b9bd` |
| `--_archive-v1-primitives-accents-a-5-40` | `#b1d0d2` |
| `--_archive-v1-primitives-accents-a-5-20` | `#d8e7e8` |
| `--_archive-v1-primitives-accents-a-6-100` | `#114b3c` |
| `--_archive-v1-primitives-accents-a-6-80` | `#406d63` |
| `--_archive-v1-primitives-accents-a-6-60` | `#72928b` |
| `--_archive-v1-primitives-accents-a-6-40` | `#9fb7b0` |
| `--_archive-v1-primitives-accents-a-6-20` | `#ced9d7` |
| `--_archive-v1-primitives-system-sy-4-100` | `#c34655` |
| `--_archive-v1-primitives-system-sy-4-80` | `#d06d78` |
| `--_archive-v1-primitives-system-sy-4-60` | `#db8f98` |
| `--_archive-v1-primitives-system-sy-4-40` | `#e7b6bc` |
| `--_archive-v1-primitives-system-sy-4-20` | `#f3d8dc` |
| `--_archive-v1-primitives-dark-mode-dark-p-1` | `#353550` |
| `--_archive-v1-primitives-dark-mode-dark-p-2` | `#5d4137` |
| `--_archive-v1-primitives-dark-mode-dark-p-3` | `#614b33` |
| `--_archive-v1-primitives-secondary-s-3-100` | `#3b8ec9` |
| `--_archive-v1-primitives-secondary-s-3-80` | `#63a7d4` |
| `--_archive-v1-primitives-secondary-s-3-60` | `#88bbdd` |
| `--_archive-v1-primitives-secondary-s-3-40` | `#afd2e9` |
| `--_archive-v1-primitives-secondary-s-3-20` | `#d7e8f4` |
| `--_archive-v1-primitives-secondary-s-4-100` | `#00b0e6` |
| `--_archive-v1-primitives-secondary-s-4-80` | `#34c2ea` |
| `--_archive-v1-primitives-secondary-s-4-60` | `#66d0f0` |
| `--_archive-v1-primitives-secondary-s-4-40` | `#99dff5` |
| `--_archive-v1-primitives-secondary-s-4-20` | `#cdf0f9` |
| `--_archive-v1-primitives-secondary-s-4-10` | `#e4f7fc` |
| `--_archive-v1-primitives-secondary-s-5-100` | `#60c9d7` |
| `--_archive-v1-primitives-secondary-s-5-80` | `#afe0ee` |
| `--_archive-v1-primitives-secondary-s-5-60` | `#c1e7f0` |
| `--_archive-v1-primitives-secondary-s-5-40` | `#d5f0f6` |
| `--_archive-v1-primitives-secondary-s-5-20` | `#ebf7fa` |
| `--_archive-v1-primitives-secondary-s-6-100` | `#d5e2f1` |
| `--_archive-v1-primitives-secondary-s-6-80` | `#dee7f2` |
| `--_archive-v1-primitives-secondary-s-6-60` | `#e9eef7` |
| `--_archive-v1-primitives-secondary-s-6-40` | `#eff3fa` |
| `--_archive-v1-primitives-secondary-s-6-20` | `#f8f9fc` |
| `--_archive-v1-primitives-secondary-s-7-100` | `#4b2b73` |
| `--_archive-v1-primitives-secondary-s-7-80` | `#6f568f` |
| `--_archive-v1-primitives-secondary-s-7-60` | `#927ea9` |
| `--_archive-v1-primitives-secondary-s-7-40` | `#b6a9c6` |
| `--_archive-v1-primitives-secondary-s-7-20` | `#dad4e2` |
| `--_archive-v1-primitives-secondary-s-8-100` | `#772263` |
| `--_archive-v1-primitives-secondary-s-8-80` | `#934d83` |
| `--_archive-v1-primitives-secondary-s-8-60` | `#ae7aa2` |
| `--_archive-v1-primitives-secondary-s-8-40` | `#c9a6c1` |
| `--_archive-v1-primitives-secondary-s-8-20` | `#e4d2e0` |
| `--_archive-v1-primitives-secondary-s-10-100` | `#bc4e9c` |
| `--_archive-v1-primitives-secondary-s-10-80` | `#c86faf` |
| `--_archive-v1-primitives-secondary-s-10-60` | `#d793c4` |
| `--_archive-v1-primitives-secondary-s-10-40` | `#e4b9d9` |
| `--_archive-v1-primitives-secondary-s-10-20` | `#f1daea` |
| `--_archive-v1-primitives-secondary-s-11-100` | `#e60041` |
| `--_archive-v1-primitives-secondary-s-11-80` | `#f0476c` |
| `--_archive-v1-primitives-secondary-s-11-60` | `#f47691` |
| `--_archive-v1-primitives-secondary-s-11-40` | `#f8a0b3` |
| `--_archive-v1-primitives-secondary-s-11-20` | `#fccfda` |
| `--_archive-v1-primitives-secondary-s-12-100` | `#7e1522` |
| `--_archive-v1-primitives-secondary-s-12-80` | `#97444e` |
| `--_archive-v1-primitives-secondary-s-12-60` | `#b1727a` |
| `--_archive-v1-primitives-secondary-s-12-40` | `#caa0a7` |
| `--_archive-v1-primitives-secondary-s-12-20` | `#e3ced2` |

New primitives not present anywhere in the old palette (122):

<details><summary>Expand</summary>

| New primitive | Value |
|---|---|
| `--primary-primary-50` | `#fbeeea` |
| `--primary-primary-100` | `#f7ddd4` |
| `--primary-primary-200` | `#f0baa8` |
| `--primary-primary-300` | `#e8987d` |
| `--primary-primary-400` | `#e07552` |
| `--primary-primary-500` | `#d95326` |
| `--primary-primary-600` | `#ad421f` |
| `--primary-primary-700` | `#823217` |
| `--primary-primary-800` | `#57210f` |
| `--primary-primary-900` | `#2b1108` |
| `--primary-primary-950` | `#160804` |
| `--secondary-secondary-50` | `#ebf1fa` |
| `--secondary-secondary-100` | `#d9e4f1` |
| `--secondary-secondary-200` | `#b3c7e5` |
| `--secondary-secondary-300` | `#8cabd9` |
| `--secondary-secondary-400` | `#668fcc` |
| `--secondary-secondary-500` | `#4073bf` |
| `--secondary-secondary-600` | `#295aa3` |
| `--secondary-secondary-700` | `#1f437a` |
| `--secondary-secondary-800` | `#142d52` |
| `--secondary-secondary-900` | `#0a1629` |
| `--secondary-secondary-950` | `#050b14` |
| `--neutral-neutral-00` | `#fafafa` |
| `--neutral-neutral-50` | `#f3f2f2` |
| `--neutral-neutral-100` | `#e6e5e5` |
| `--neutral-neutral-200` | `#cdcbcc` |
| `--neutral-neutral-300` | `#b4b1b3` |
| `--neutral-neutral-400` | `#9b979a` |
| `--neutral-neutral-500` | `#827d82` |
| `--neutral-neutral-600` | `#676369` |
| `--neutral-neutral-700` | `#4c4a4f` |
| `--neutral-neutral-800` | `#28272a` |
| `--neutral-neutral-900` | `#18191b` |
| `--neutral-neutral-950` | `#0c0d0d` |
| `--green-green-50` | `#f7fbf7` |
| `--green-green-100` | `#eef6ee` |
| `--green-green-200` | `#ddecdd` |
| `--green-green-300` | `#bedcbe` |
| `--green-green-400` | `#89bf89` |
| `--green-green-500` | `#519751` |
| `--green-green-600` | `#376737` |
| `--green-green-700` | `#234023` |
| `--green-green-800` | `#152615` |
| `--green-green-900` | `#0c160c` |
| `--green-green-950` | `#060c06` |
| `--yellow-yellow-50` | `#fef9e7` |
| `--yellow-yellow-100` | `#fcf3cf` |
| `--yellow-yellow-200` | `#fae89e` |
| `--yellow-yellow-300` | `#f7dc6e` |
| `--yellow-yellow-400` | `#f5d03d` |
| `--yellow-yellow-500` | `#f2c40d` |
| `--yellow-yellow-600` | `#c49b08` |
| `--yellow-yellow-700` | `#917108` |
| `--yellow-yellow-800` | `#614a05` |
| `--yellow-yellow-900` | `#302403` |
| `--yellow-yellow-950` | `#181201` |
| `--red-950` | `#090201` |
| `--red-red-50` | `#fcefee` |
| `--red-red-100` | `#f4c6c2` |
| `--red-red-200` | `#ed9e97` |
| `--red-red-300` | `#e5766c` |
| `--red-red-400` | `#dd4d40` |
| `--red-red-500` | `#c73123` |
| `--red-red-600` | `#9c261c` |
| `--red-red-700` | `#77160d` |
| `--red-red-800` | `#491308` |
| `--red-red-900` | `#1c0503` |
| `--purple-purple-50` | `#f5eff6` |
| `--purple-purple-100` | `#ecdcef` |
| `--purple-purple-200` | `#d6bddb` |
| `--purple-purple-300` | `#c29cc9` |
| `--purple-purple-400` | `#ad7ab8` |
| `--purple-purple-500` | `#9959a6` |
| `--purple-purple-600` | `#7a4785` |
| `--purple-purple-700` | `#5c3663` |
| `--purple-purple-800` | `#3d2442` |
| `--purple-purple-900` | `#1f1221` |
| `--purple-purple-950` | `#0f0911` |
| `--brown-brown-50` | `#f6f3ef` |
| `--brown-brown-100` | `#efe5dc` |
| `--brown-brown-200` | `#dbccbd` |
| `--brown-brown-300` | `#c9b39c` |
| `--brown-brown-400` | `#b8997a` |
| `--brown-brown-500` | `#a68059` |
| `--brown-brown-600` | `#856647` |
| `--brown-brown-700` | `#634936` |
| `--brown-brown-800` | `#423324` |
| `--brown-brown-900` | `#211912` |
| `--brown-brown-950` | `#110d09` |
| `--violet-violet-50` | `#f7eef5` |
| `--violet-violet-100` | `#eeddeb` |
| `--violet-violet-200` | `#debad8` |
| `--violet-violet-300` | `#ce98c5` |
| `--violet-violet-400` | `#bd75b1` |
| `--violet-violet-500` | `#ac539d` |
| `--violet-violet-600` | `#8a427e` |
| `--violet-violet-700` | `#67325e` |
| `--violet-violet-800` | `#56294f` |
| `--violet-violet-900` | `#34192f` |
| `--violet-violet-950` | `#110810` |
| `--teal-teal-50` | `#edf7f5` |
| `--teal-teal-100` | `#c9e8e3` |
| `--teal-teal-200` | `#a6d9d0` |
| `--teal-teal-300` | `#84cabe` |
| `--teal-teal-400` | `#5ebaab` |
| `--teal-teal-500` | `#3fa695` |
| `--teal-teal-600` | `#318174` |
| `--teal-teal-700` | `#206055` |
| `--teal-teal-800` | `#1a4d44` |
| `--teal-teal-900` | `#133933` |
| `--teal-teal-950` | `#061311` |
| `--lagoon-lagoon-50` | `#ebf6fa` |
| `--lagoon-lagoon-100` | `#d6edf5` |
| `--lagoon-lagoon-200` | `#addbeb` |
| `--lagoon-lagoon-300` | `#85c9e0` |
| `--lagoon-lagoon-400` | `#5cb8d6` |
| `--lagoon-lagoon-500` | `#33a6cc` |
| `--lagoon-lagoon-600` | `#2985a3` |
| `--lagoon-lagoon-700` | `#1f637a` |
| `--lagoon-lagoon-800` | `#144252` |
| `--lagoon-lagoon-900` | `#0a2129` |
| `--lagoon-lagoon-950` | `#051114` |

</details>

## 6. Non-color code tokens, out of scope for the color export (0)

<details><summary>Expand</summary>


</details>

## 7. Contrast audit — Figma values (18 below AA)

Known foreground/background pairings checked per mode against WCAG. Our smallest type (10–12px) counts as normal text: **AA needs 4.5:1**; 3:1 only covers ≥24px text. Pairs below 4.5:1:

| Pair | Used for | Mode | Colors | Ratio | Verdict |
|---|---|---|---|---|---|
| `--button-destruct-destruct-text on --button-destruct-destruct-hover-bg` | destructive button (hover) | dark | `#827d82` on `#dd4d40` | 1.00:1 | FAIL |
| `--button-destruct-destruct-text on --button-destruct-destruct-bg` | destructive button | dark | `#827d82` on `#c73123` | 1.34:1 | FAIL |
| `--button-destruct-destruct-text on --button-destruct-destruct-hover-bg` | destructive button (hover) | light | `#9b979a` on `#dd4d40` | 1.40:1 | FAIL |
| `--button-destruct-destruct-text on --button-destruct-destruct-bg` | destructive button | light | `#9b979a` on `#c73123` | 1.87:1 | FAIL |
| `--error-text on --error-hover` | error chip (hover) | light | `#c73123` on `#ed9e97` | 2.55:1 | FAIL |
| `--button-text-base on --button-primary-primary-active-bg` | primary button (hover/active) | light | `#fafafa` on `#e07552` | 2.94:1 | FAIL |
| `--button-text-base on --button-primary-primary-active-bg` | primary button (hover/active) | dark | `#fafafa` on `#e07552` | 2.94:1 | FAIL |
| `--accents-lagoon-text on --accents-lagoon-bg` | lagoon accent chip | light | `#2985a3` on `#d6edf5` | 3.47:1 | AA large-text only |
| `--error-text on --error-bg` | error chip | light | `#c73123` on `#f4c6c2` | 3.52:1 | AA large-text only |
| `--button-light-primary-light-primary-text on --button-light-primary-light-primary-active-bg` | light-primary button (active) | light | `#d95326` on `#fbeeea` | 3.55:1 | AA large-text only |
| `--warn-text on --warn-hover` | warn chip (hover) | light | `#917108` on `#fae89e` | 3.74:1 | AA large-text only |
| `--warn-text on --warn-bg` | warn chip | dark | `#fae89e` on `#917108` | 3.74:1 | AA large-text only |
| `--button-text-base on --button-primary-primary-bg` | primary button | light | `#fafafa` on `#d95326` | 3.86:1 | AA large-text only |
| `--button-text-base on --button-primary-primary-bg` | primary button | dark | `#fafafa` on `#d95326` | 3.86:1 | AA large-text only |
| `--info-text on --info-hover` | info chip (hover) | light | `#295aa3` on `#b3c7e5` | 3.96:1 | AA large-text only |
| `--warn-text on --warn-bg` | warn chip | light | `#917108` on `#fcf3cf` | 4.13:1 | AA large-text only |
| `--accents-brown-text on --accents-brown-bg` | brown accent chip | light | `#856647` on `#efe5dc` | 4.24:1 | AA large-text only |
| `--success-text on --success-bg` | success chip | dark | `#bedcbe` on `#376737` | 4.49:1 | AA large-text only |

Passing pairs (64):

<details><summary>Expand</summary>

| Pair | Used for | Mode | Colors | Ratio | Verdict |
|---|---|---|---|---|---|
| `--base-text on --base-bg` | body text on cards/inputs | light | `#18191b` on `#ffffff` | 17.59:1 | AAA |
| `--base-text on --base-bg` | body text on cards/inputs | dark | `#ffffff` on `#18191b` | 17.59:1 | AAA |
| `--base-text on --base-bg-page` | body text on page background | light | `#18191b` on `#f3f2f2` | 15.74:1 | AAA |
| `--base-text on --base-bg-page` | body text on page background | dark | `#ffffff` on `#18191b` | 17.59:1 | AAA |
| `--base-text on --panel-bg` | Light tag / panel text | light | `#18191b` on `#e6e5e5` | 13.99:1 | AAA |
| `--base-text on --panel-bg` | Light tag / panel text | dark | `#ffffff` on `#18191b` | 17.59:1 | AAA |
| `--text-muted on --base-bg` | muted text | light | `#676369` on `#ffffff` | 5.89:1 | AA |
| `--text-muted on --base-bg` | muted text | dark | `#b4b1b3` on `#18191b` | 8.28:1 | AAA |
| `--text-muted on --panel-bg` | disabled tag text | light | `#676369` on `#e6e5e5` | 4.68:1 | AA |
| `--text-muted on --panel-bg` | disabled tag text | dark | `#b4b1b3` on `#18191b` | 8.28:1 | AAA |
| `--logo-text on --base-bg` | logo | light | `#142d52` on `#ffffff` | 13.75:1 | AAA |
| `--logo-text on --base-bg` | logo | dark | `#ffffff` on `#18191b` | 17.59:1 | AAA |
| `--nav-text on --nav-bg` | nav items | light | `#18191b` on `#fafafa` | 16.85:1 | AAA |
| `--nav-text on --nav-bg` | nav items | dark | `#f3f2f2` on `#0c0d0d` | 17.42:1 | AAA |
| `--nav-text-sub on --nav-bg` | nav sub items | light | `#4c4a4f` on `#fafafa` | 8.38:1 | AAA |
| `--nav-text-sub on --nav-bg` | nav sub items | dark | `#cdcbcc` on `#0c0d0d` | 12.06:1 | AAA |
| `--nav-text on --nav-active-bg` | active nav item | light | `#18191b` on `#fbeeea` | 15.51:1 | AAA |
| `--nav-text on --nav-active-bg` | active nav item | dark | `#f3f2f2` on `#1f437a` | 8.77:1 | AAA |
| `--form-text-label on --base-bg` | form labels | light | `#4c4a4f` on `#ffffff` | 8.75:1 | AAA |
| `--form-text-label on --base-bg` | form labels | dark | `#cdcbcc` on `#18191b` | 10.90:1 | AAA |
| `--button-text-base on --button-secondary-primary-bg` | secondary button | light | `#fafafa` on `#142d52` | 13.18:1 | AAA |
| `--button-text-base on --button-secondary-primary-bg` | secondary button | dark | `#fafafa` on `#295aa3` | 6.52:1 | AA |
| `--button-text-base on --button-secondary-primary-active-bg` | secondary button (hover/active) | light | `#fafafa` on `#1f437a` | 9.39:1 | AAA |
| `--button-text-base on --button-secondary-primary-active-bg` | secondary button (hover/active) | dark | `#fafafa` on `#4073bf` | 4.55:1 | AA |
| `--button-mono-mono-text on --button-mono-mono-hover-bg` | mono button (hover) | light | `#142d52` on `#f3f2f2` | 12.31:1 | AAA |
| `--button-mono-mono-text on --button-mono-mono-hover-bg` | mono button (hover) | dark | `#fafafa` on `#28272a` | 14.23:1 | AAA |
| `--button-light-primary-light-primary-text on --button-light-primary-light-primary-active-bg` | light-primary button (active) | dark | `#e07552` on `#18191b` | 5.73:1 | AA |
| `--button-light-secondary-light-primary-text on --button-light-secondary-light-primary-active-bg` | light-secondary button (active) | light | `#142d52` on `#ebf1fa` | 12.11:1 | AAA |
| `--button-light-secondary-light-primary-text on --button-light-secondary-light-primary-active-bg` | light-secondary button (active) | dark | `#b3c7e5` on `#0a1629` | 10.54:1 | AAA |
| `--button-light-destruct-light-destruct-text on --button-light-destruct-light-destruct-hover-bg` | light-destruct button (hover) | light | `#c73123` on `#fcefee` | 4.81:1 | AA |
| `--button-light-destruct-light-destruct-text on --button-light-destruct-light-destruct-hover-bg` | light-destruct button (hover) | dark | `#e5766c` on `#1c0503` | 6.66:1 | AA |
| `--nav-text on --nav-hover-bg` | nav item (hover) | light | `#18191b` on `#f3f2f2` | 15.74:1 | AAA |
| `--nav-text on --nav-hover-bg` | nav item (hover) | dark | `#f3f2f2` on `#4c4a4f` | 7.83:1 | AAA |
| `--success-text on --success-hover` | success chip (hover) | light | `#376737` on `#ddecdd` | 5.42:1 | AA |
| `--success-text on --success-hover` | success chip (hover) | dark | `#bedcbe` on `#152615` | 10.74:1 | AAA |
| `--warn-text on --warn-hover` | warn chip (hover) | dark | `#fae89e` on `#614a05` | 6.87:1 | AA |
| `--error-text on --error-hover` | error chip (hover) | dark | `#ed9e97` on `#491308` | 7.20:1 | AAA |
| `--info-text on --info-hover` | info chip (hover) | dark | `#b3c7e5` on `#142d52` | 8.00:1 | AAA |
| `--neutral-text on --neutral-hover` | neutral chip (hover) | light | `#676369` on `#e6e5e5` | 4.68:1 | AA |
| `--neutral-text on --neutral-hover` | neutral chip (hover) | dark | `#cdcbcc` on `#4c4a4f` | 5.42:1 | AA |
| `--brand-text on --brand-hover` | brand chip (hover) | light | `#ad421f` on `#f7ddd4` | 4.54:1 | AA |
| `--brand-text on --brand-hover` | brand chip (hover) | dark | `#f0baa8` on `#823217` | 5.08:1 | AA |
| `--success-text on --success-bg` | success chip | light | `#376737` on `#eef6ee` | 6.03:1 | AA |
| `--success-text-strong on --success-bg` | success chip (strong) | light | `#152615` on `#eef6ee` | 14.43:1 | AAA |
| `--success-text-strong on --success-bg` | success chip (strong) | dark | `#ddecdd` on `#376737` | 5.42:1 | AA |
| `--error-text on --error-bg` | error chip | dark | `#ed9e97` on `#77160d` | 5.22:1 | AA |
| `--info-text on --info-bg` | info chip | light | `#295aa3` on `#d9e4f1` | 5.29:1 | AA |
| `--info-text on --info-bg` | info chip | dark | `#b3c7e5` on `#1f437a` | 5.70:1 | AA |
| `--neutral-text on --neutral-bg` | neutral chip | light | `#676369` on `#fafafa` | 5.64:1 | AA |
| `--neutral-text on --neutral-bg` | neutral chip | dark | `#cdcbcc` on `#4c4a4f` | 5.42:1 | AA |
| `--brand-text on --brand-bg` | brand chip | light | `#ad421f` on `#f7ddd4` | 4.54:1 | AA |
| `--brand-text on --brand-bg` | brand chip | dark | `#f0baa8` on `#823217` | 5.08:1 | AA |
| `--accents-purple-text on --accents-purple-bg` | purple accent chip | light | `#7a4785` on `#ecdcef` | 5.23:1 | AA |
| `--accents-purple-text on --accents-purple-bg` | purple accent chip | dark | `#d6bddb` on `#5c3663` | 5.62:1 | AA |
| `--accents-teal-text on --accents-teal-bg` | teal accent chip | light | `#206055` on `#c9e8e3` | 5.63:1 | AA |
| `--accents-teal-text on --accents-teal-bg` | teal accent chip | dark | `#a6d9d0` on `#206055` | 4.70:1 | AA |
| `--accents-violet-text on --accents-violet-bg` | violet accent chip | light | `#8a427e` on `#eeddeb` | 5.12:1 | AA |
| `--accents-violet-text on --accents-violet-bg` | violet accent chip | dark | `#debad8` on `#67325e` | 5.52:1 | AA |
| `--accents-lagoon-text on --accents-lagoon-bg` | lagoon accent chip | dark | `#addbeb` on `#1f637a` | 4.52:1 | AA |
| `--accents-brown-text on --accents-brown-bg` | brown accent chip | dark | `#dbccbd` on `#634936` | 5.28:1 | AA |
| `--text-headings on --surface-page` | headings on page | light | `#18191b` on `#f3f2f2` | 15.74:1 | AAA |
| `--text-headings on --surface-page` | headings on page | dark | `#f3f2f2` on `#0c0d0d` | 17.42:1 | AAA |
| `--text-body on --surface-card` | body on card | light | `#18191b` on `#fafafa` | 16.85:1 | AAA |
| `--text-body on --surface-card` | body on card | dark | `#f3f2f2` on `#18191b` | 15.74:1 | AAA |

</details>

Exempt by team policy — disabled controls and placeholders (WCAG inactive-component exception); measured for reference only (4):

<details><summary>Expand</summary>

| Pair | Used for | Mode | Colors | Ratio | Verdict |
|---|---|---|---|---|---|
| `--form-text-placeholder on --form-field-bg` | placeholders | light | `#9b979a` on `#f3f2f2` | 2.58:1 | FAIL |
| `--form-text-placeholder on --form-field-bg` | placeholders | dark | `#827d82` on `#28272a` | 3.68:1 | AA large-text only |
| `--disabled-disabled-text-icon on --disabled-disabled-bg` | disabled controls | light | `#9b979a` on `#cdcbcc` | 1.79:1 | FAIL |
| `--disabled-disabled-text-icon on --disabled-disabled-bg` | disabled controls | dark | `#827d82` on `#4c4a4f` | 2.17:1 | FAIL |

</details>

## Warnings (4)

- Unresolvable var(--6) in "var(--6)"
- Unresolvable var(--8) in "var(--8)"
- JSON: unresolvable alias "{8}"
- JSON: unresolvable alias "{6}"

