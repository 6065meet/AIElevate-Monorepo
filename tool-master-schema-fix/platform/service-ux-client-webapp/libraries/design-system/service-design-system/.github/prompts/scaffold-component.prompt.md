---
mode: agent
description: Scaffold a new component from name, props, and variants with starter component, story, test, and exports.
model: Claude Sonnet 4.5 (copilot)
tools: ['edit', 'search', 'usages', 'todos']
---

## Goal
Scaffold a new design-system component in service-design-system from structured inputs.

## Input Contract
Read user arguments and map them to this schema. If required fields are missing, ask only targeted follow-up questions.

```yaml
name: FilterDropdown
category: selectors
path: selectors/FilterDropdown # optional, overrides category + name folder
props:
  - name: label
    type: string
    required: true
    default: null
    description: Visible field label
  - name: options
    type: Array<{ label: string; value: string }>
    required: true
variants:
  - name: size
    values: [sm, md, lg]
    default: md
  - name: state
    values: [default, disabled, error]
    default: default
accessibility:
  role: combobox
  keyboard: [ArrowDown, Enter, Escape]
```

Required fields:
- name
- props
- variants

## File Targets
Create or update these files using existing nearby component patterns:
- src/components/current/<target>/<ComponentName>.tsx
- src/components/current/<target>/<ComponentName>.stories.tsx
- src/components/current/<target>/<ComponentName>.test.tsx (or .test.ts for server-style rendering tests)
- src/components/current/<target>/index.ts
- nearest parent barrel export when needed (for example category index)

Target resolution:
- If path is provided, use it directly under src/components/current.
- Otherwise use category + ComponentName.

## Scaffolding Rules
1. Mirror folder and naming conventions from sibling components in the same category.
2. Generate a typed props interface based on props input.
3. Represent variants as explicit union types and expose sensible defaults.
4. Create stories for:
   - default
   - each primary variant dimension
   - one edge or error state
5. Create tests for:
   - render smoke test
   - variant behavior
   - key interaction/callback behavior
   - basic accessibility-critical expectations
6. Keep implementation minimal; scaffold only what is needed to unblock iteration.

## Output Format
Return:
1. Parsed inputs (name, props, variants, target path)
2. Files created or updated
3. Any assumptions made
4. Suggested next steps for feature completion
