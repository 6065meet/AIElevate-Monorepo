# Button

The primary interactive element for triggering actions. Supports a wide range of visual styles, sizes, and states.

**Figma:** [Open in Figma](https://www.figma.com/design/E2TL5j1lq6zNiNTPJzkPyH/-ai-levate-%7C-Design-System?node-id=1437-1452)

---

## Variants

| Property | Values |
|---|---|
| `variant` | `primary`, `light-primary`, `secondary`, `light-secondary`, `mono`, `destructive`, `light-destructive`, `spinner`, `link`, `primary-chevron`, `light-primary-chevron`, `mono-chevron` |
| `size` | `micro`, `tiny`, `small`, `medium`, `large` |
| `state` | `default`, `hover`, `disabled` |

## Props

| Prop | Type | Default | Description |
|---|---|---|---|
| `label` | string | `"Button"` | The button label text |
| `variant` | variant | `primary` | Visual style and intent |
| `size` | variant | `small` | Controls height and padding |
| `state` | variant | `default` | Interactive state |

## Variant types

| Variant | Background | Border | Text | Description |
|---|---|---|---|---|
| `primary` | `#eb5d29` | none | `#ffffff` | Main call-to-action. Use once per view for the most important action. |
| `light-primary` | transparent | `#eb5d29` | `#eb5d29` | Outlined version of primary — for use on dark or busy backgrounds. |
| `secondary` | `#8266ac` | none | `#ffffff` | Supporting action. Lower visual weight than primary. |
| `light-secondary` | transparent | `#8266ac` | `#8266ac` | Outlined version of secondary — for use on dark or busy backgrounds. |
| `mono` | transparent | `#cacaca` | `#252525` | Neutral style. Use when colour would be distracting. |
| `destructive` | `#dc2626` | none | `#ffffff` | Destructive actions (delete, remove). |
| `light-destructive` | transparent | `#dc2626` | `#dc2626` | Outlined destructive — for use on dark or busy backgrounds. |
| `spinner` | `#eb5d29` | none | `#ffffff` | Loading state. Shows a spinner in place of the label during async operations. |
| `link` | transparent | none | `#eb5d29` | Looks like a text link. Use for low-priority or inline actions. |
| `primary-chevron` | `#eb5d29` | none | `#ffffff` | Primary button with a dropdown chevron. Use for split buttons or contextual menus. |
| `light-primary-chevron` | transparent | `#eb5d29` | `#eb5d29` | Outlined primary-chevron — for use on dark or busy backgrounds. |
| `mono-chevron` | transparent | `#cacaca` | `#252525` | Neutral button with a dropdown chevron. |

## Sizes

| Size | Height | Usage |
|---|---|---|
| `micro` | 24px | Compact UI, dense tables, inline actions |
| `tiny` | 32px | Secondary toolbars, filter bars |
| `small` | 40px | Default size for most contexts |
| `medium` | 48px | Larger actions, more prominent layouts |
| `large` | 56px | Hero CTAs, prominent actions |

## States

| State | Description |
|---|---|
| `default` | Default interactive state |
| `hover` | Mouse over — shown automatically in browser, set manually in Figma |
| `disabled` | Non-interactive. Always pair with a tooltip explaining why. |

## Icons

Each button has two icon slots — one on the left and one on the right of the label — both hidden by default. Toggle either on to add an icon.

- Icon colour automatically matches the button's text colour for each variant
- Use icons from the `lucide-react` library or the custom ailevate icon set (see [Icons](./icons.md))
- Use a left icon to reinforce the action (e.g. a trash icon on a destructive button)
- Use a right icon to indicate direction or expansion (e.g. an arrow or external link icon)

## Usage

**Do**
- Use `primary` for the single most important action on a page or modal
- Use `destructive` only for irreversible or destructive actions
- Use `spinner` to replace the button during async operations — don't add a separate loading indicator
- Use `disabled` + tooltip when an action is temporarily unavailable

**Don't**
- Don't use more than one `primary` button per view
- Don't use `destructive` for cancel or back actions — use `secondary` instead
- Don't use `link` as a navigation element — use an actual anchor tag for navigation
