# Breadcrumb

A navigation aid that shows the user's current location within a hierarchy of pages.

**Figma:** [Open in Figma](https://www.figma.com/design/E2TL5j1lq6zNiNTPJzkPyH/-ai-levate-%7C-Design-System?node-id=1340-1607)

---

## Variants

| Property | Values |
|---|---|
| `variant` | `default` |

## Props

Each crumb slot accepts a text label. In code, pass an ordered list of labels — the last item is treated as the current page and rendered in bold.

## Anatomy

- **Root crumb** — The first item in the trail. Rendered in Inter Regular 14px `#505050`, no chevron preceding it.
- **Crumb Link** — Each subsequent step. Prefixed with a `chevron-right` icon separator. Rendered in Inter Regular 14px `#505050`.
- **Current crumb** — Always the last item. Rendered in Inter Bold 14px `#505050` to indicate the user's current location.

## Depth

The component supports up to 7 crumbs. By default only 3 are visible — the remaining 4 Crumb Link slots are hidden layers in Figma that can be toggled on when a deeper hierarchy is needed.

## Usage

Use Breadcrumb to help users understand where they are and navigate back up the hierarchy.

**Do**
- Always render the current page as the last crumb in bold
- Keep crumb labels short — use the page or section name only
- Make all crumbs except the current page clickable links

**Don't**
- Don't use for flat navigation structures with no hierarchy
- Don't truncate crumb labels with ellipsis — shorten the label itself instead
