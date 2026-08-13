# Alert

A banner component used to communicate status messages, feedback, or contextual information to the user.

**Figma:** [Open in Figma](https://www.figma.com/design/E2TL5j1lq6zNiNTPJzkPyH/-ai-levate-%7C-Design-System?node-id=1426-3162)

---

## Variants

| Property | Values |
|---|---|
| `intent` | `warning`, `error`, `success`, `neutral`, `primary` |

## Props

| Prop | Type | Default | Description |
|---|---|---|---|
| `Header` | string | `"Header"` | Bold title text at the top of the alert |
| `Body Text` | string | `"Body text goes here"` | Supporting description below the header |
| `intent` | variant | `warning` | Controls colour and semantic meaning of the alert |

## Intent types

| Intent | Background | Border | Text | Usage |
|---|---|---|---|---|
| `warning` | `#fff6ce` | `#fed93d` | `#252525` | Non-critical warnings — something needs attention but isn't broken |
| `error` | `#f8d4d4` | `#dc2626` | `#252525` | Errors, failures, or destructive outcomes the user must address |
| `success` | `#ddf8de` | `#077d56` | `#252525` | Confirmation that an action completed successfully |
| `neutral` | `#f5f5f5` | `#cacaca` | `#252525` | Informational messages with no specific sentiment |
| `primary` | `#fbdfd4` | `#eb5d29` | `#252525` | Brand-coloured callouts for key information or primary actions |

## Anatomy

- **Icon** — Envelope icon on the left. Consistent across all intents.
- **Header** — Bold label summarising the message.
- **Body Text** — Supporting detail below the header.

## Usage

Use an Alert to surface system-level feedback or contextual information relevant to the current view.

**Do**
- Match `intent` to the message — use `error` for failures, `success` for confirmations, `warning` for caution
- Keep header text short and scannable

**Don't**
- Don't use `warning` or `error` for neutral informational messages
- Don't stack multiple alerts of the same type — consolidate into one
- Don't use as a modal replacement for critical blocking errors
