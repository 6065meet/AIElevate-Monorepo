# [ai] Design System

**Maintainer:** Ailevate Product Design  
**Status:** Active  
**Last updated:** April 2026  
**Figma:** [Design System File](https://www.figma.com/design/E2TL5j1lq6zNiNTPJzkPyH/-ai-levate-%7C-Design-System)

---

## Overview

The `[ai]` component library is the active design system for Ailevate products. It provides a shared visual and functional foundation for building consistent, scalable interfaces across the platform, primarily serving workflows in healthcare revenue cycle management (RCM), including denial correction, claim appeals, and prior authorization.

All new product work should use `[ai]` components exclusively. Legacy components are deprecated and no longer maintained.

---

## Background

Ailevate's product serves clinical and administrative users who need to move through complex, high-volume data workflows quickly and accurately. Small inconsistencies in UI (mismatched form states, unclear status indicators, inconsistent data tables) create friction that compounds at scale. The `[ai]` system exists to eliminate that friction by giving designers and developers a single, well-defined component vocabulary.

---

## Goals

- Provide a complete component library that covers every recurring UI pattern in the product
- Enable designers to compose new screens without inventing new patterns
- Give developers a reliable reference that maps directly to implementation
- Make visual consistency the default, not the exception

## Non-goals

- This is not a general-purpose design system for external or white-label products
- Legacy components are not being maintained or extended; do not reference them for new work
- This system does not prescribe page-level layouts, only the components that populate them

---

## Design Principles

**Clarity over cleverness.** Our users are processing denial queues and correcting claims under time pressure. Every component should make the right action obvious.

**Data-first.** Most views are dense with structured information. Components are designed to hold real data gracefully, not just look good in demos.

**Consistency compounds.** The value of a design system is that each correct decision removes a future decision. Use the component as designed before proposing variants.

**States are not optional.** Every interactive component must account for default, hover, active, disabled, loading, and error states. Incomplete states ship as debt.

---

## Visual Language

### Color

The `[ai]` system uses a restrained palette centered on functional roles:

| Role | Hex | Usage |
|---|---|---|
| **Primary orange** | `#EB5D29` | CTAs, primary actions, key highlights (e.g., "Add User", primary Button) |
| **Secondary purple** | `#8266AC` | Confirmatory actions in multi-step flows (e.g., onboarding DialogueBox confirm) |
| **Pastel chart palette** | Data visualization: soft pink, lavender, blue, teal gradients for area/line charts |
| **Neutral grays**  | Backgrounds, disabled states, dividers, secondary text |
| **White** | `#FFFFFF` | Card backgrounds, input fields, overlays |
| **Dark charcoal** | `#202124` | Design system canvas, dark-mode reference backgrounds |

The orange primary is the most visible brand signal in the product and should be reserved for the single most important action on any given screen.

### Typography

Text components follow a clear hierarchy enforced through the `Text` component. Do not use raw type styles outside of the design system; always compose through `Text` or the component's built-in label system.

### Iconography

Icons are sourced from [Lucide](https://lucide.dev) and managed through the `Icons` component set. Default icon size is 20×20. The library covers standard actions (search, delete, navigation, disclosure) and is extended as needed within the system. Do not introduce icons from other libraries without adding them to the `Icons` component set first.

---

## Component Library

Components are organized by function. All components below are part of the active `[ai]` library.

### Atoms

Atoms are the most basic, indivisible UI elements in the system. They are the building blocks that compose more complex components.

| Component | Purpose |
|---|---|
| `Buttons` | Primary, secondary, and mono variants; sizes: micro, tiny, small, medium, large |
| `Checkbox` | Single and group selection; supports checked, unchecked, indeterminate |
| `DatePicker` | Calendar-based date selection input |
| `Dropdown` | Single-select dropdown; includes a filter-style variant for use inside the Filter panel |
| `File Upload` | Drag-and-drop and click-to-upload file input |
| `Icons` | Lucide icon library (20×20 default)
| `InputField` | Base text input field; the atomic building block used inside Form and other composed layouts. Includes states: default, typing, select, selected, disabled, view only, error, active, and a calendar variant. |
| `Loading Spinner` | Indeterminate loading state indicator |
| `Logo` | Ailevate brand mark |
| `Scrollbar` | Custom scrollbar styling for overflow containers |
| `Skeleton` | Loading placeholder that mirrors the shape of expected content |
| `Tag / Pill` | Compact labels for categories, filters, or metadata |
| `Text` | Typography system; enforces hierarchy across all text in the product |
| `Toggle` | Binary on/off control |
| `Tooltip` | Contextual label that appears on hover |

### Layout & Structure

| Component | Purpose |
|---|---|
| `Accordion` | Collapsible sections for progressive disclosure of content |
| `Blockquote` | Styled callout for quoted or highlighted text |
| `Card` | Contained content surface, used for grouping related info. Often used in grids or dashboards |
| `Container` | Base layout wrapper for content areas |
| `Header` | Page-level header with title and contextual actions |
| `ListGroup` | Grouped collection of List Items with optional headers and dividers |
| `Tile` | Compact card variant, often used inside cards |
| `Utility Bar` | Secondary toolbar for page-scoped controls |

### Navigation

| Component | Purpose |
|---|---|
| `Breadcrumb` | Hierarchical location indicator |
| `Main Navigation` | Primary app navigation (sidebar or top-level) |
| `Pagination` | Controls for moving through paginated DataGrid (data table) |
| `Tab` | In-page tab switching between views or sections |
| `Table of Contents` | Jump navigation for long-form content. Used for PDF Export |

### Data Display

| Component | Purpose |
|---|---|
| `Charts` | Data visualization suite: area, line, and other chart types using a soft pastel palette |
| `DataGrid` | Full-featured data table with sorting, filtering, and row actions. Primary component for claim and denial list views. |
| `DescriptionList` | Label/value pair lists for structured record detail views |
| `List Item` | Individual row in a list; used as a building block for ListGroup and other list patterns |
| `Progress Bar` | Linear progress indicator for completion states |
| `Timeline` | Chronological event display for audit trails and activity history |

### Forms & Inputs

| Component | Purpose |
|---|---|
| `Filter` | Multi-category filter panel composed of Dropdown atoms; includes a clear-all action |
| `Form` | Composed input layout for multiple field types with states (default, active, disabled, error) and validation. Form templates are used inside Drawers and Modals — the form content lives here, not on those component pages. |
| `Search bar` | Inline search input |

### Overlays & Feedback

| Component | Purpose |
|---|---|
| `Alert` | Persistent inline notification for warnings, errors, or info |
| `DialogueBox` | Onboarding-only overlay; a mini modal anchored to the bottom right with a stepper, header, and action buttons. Not for general task flows. |
| `Drawer` | Primary pattern for forms, detail views, and task-based side panels. Default choice for any new overlay work. |
| `Feedback Mechanism` | Structured feedback prompt (thumbs up/down + comment) for AI-assisted features |
| `Banner` | Full-width status message supporting multiple severity levels (error, warning, success, info) |
| `Modal` | Legacy overlay for confirmations and focused tasks. Prefer Drawer for new designs. |
| `Popup` | Lightweight contextual overlay (non-modal) |
| `Progress Stepper` | Step-by-step flow indicator used inside Drawer and onboarding DialogueBox flows |
| `Toast` | Ephemeral notification for action confirmation or errors |

### Specialty

| Component | Purpose |
|---|---|
| `Code Block` | Syntax-highlighted code display, expanded and collapsed states |
| `Email Digest` | Formatted email digest layout component (Revenue Digest) |
| `PDF Export` | Export trigger and layout component for generating PDFs from views |
| `Welcome Card` | Onboarding surface shown on dashboard page |

---

## Key Interaction Patterns

**Filtering + DataGrid:** The `Filter` panel works alongside `DataGrid` as the primary workflow for narrowing claim queues. Filter state should persist within a session and be clearable via "Clear All Filters."

**Overlay hierarchy:** Default to `Drawer` for any new task flow, form, or detail view. Use `Modal` only when maintaining existing legacy patterns. `DialogueBox` is reserved strictly for onboarding; it sits fixed to the bottom right and uses `Progress Stepper` internally. Do not stack overlays.

**AI reasoning surfaces:** Several `Card`-type components are purpose-built for surfacing AI-generated content. Use these instead of generic cards or text when displaying model outputs, so users can clearly distinguish AI-generated information from user-entered data.

**Loading states:** Every data-fetching view must implement `Skeleton` during load and `Loading Spinner` for in-progress actions. Never leave a blank or partially-loaded screen without a loading indicator.

---

## What's Not Here Yet

The following are known gaps as of April 2026:

- Dedicated bulk action pattern: multi-select is handled today via the `Checkbox` atom composed into various components, but there is no formalized `BulkActionBar` or bulk-operation pattern across the system

If you're designing a flow that needs something not covered by existing components, raise it in the design system channel before inventing a new pattern.

---

## Using This System

**In Figma:** All `[ai]` components are in the `[ai] COMPONENTS` section of the design system file. Use component instances; do not detach and modify unless you are proposing a system update.

**Proposing changes:** New components or variants should go through **[Design System Lead]** for review before being added to the library. Bring a usage example from a real product surface, not just an abstract spec.

**Deprecated components:** Any component not prefixed with `[ai]` is legacy and should not be used in new work. If you're inheriting a legacy screen, migrate components in the same sprint when feasible.

---

## Open Questions

- Do we need a `Notification` / `Inbox` component given the Email Digest pattern?
- What is the canonical pattern for bulk actions in `DataGrid`? Is a toolbar sufficient or do we need a dedicated `BulkActionBar` component?
