---
description: Plan reusable components from screenshots/mockups and produce a phased implementation handoff.
mode: agent
agent: Design System Component Planner
model: Claude Sonnet 4.5 (copilot)
tools: ['search', 'todos', 'agent']
argument-hint: Attach screenshots and provide feature goals, constraints, and preferred first slice.
---

## Purpose
Use this prompt when you have screenshots or mockups and want a clear component decomposition plan before coding.

## Intake Template
Provide as much of this as possible with your screenshots:

```yaml
featureName: Filter dropdown experience
userGoal: Let users quickly filter claims by category and status
targetArea: src/components/current/selectors
mustReuse:
  - BasicPicker
  - FilterToggleCheckbox
newComponentsAllowed: true
responsiveRequirements:
  - desktop
  - tablet
  - mobile
interactionRequirements:
  - keyboard navigation
  - clear-all behavior
  - async loading states
accessibilityRequirements:
  - combobox semantics
  - focus visibility
  - screen reader labels
statesAndVariants:
  - default
  - disabled
  - loading
  - error
constraints:
  - no breaking API changes to existing components
outOfScope:
  - backend API wiring
preferredFirstSlice: base shell + single-select flow
```

## Instructions
1. Analyze screenshots and identify UI regions, repeated patterns, and interactive states.
2. Map to existing components first; propose net-new components only for true gaps.
3. Produce a component tree with composition boundaries (container vs leaf components).
4. Define per-component API outline (props, variants, events, controlled/uncontrolled behavior).
5. Define selector strategy for each new component:
   - selector constants in src/selectors/components
   - default data-testid from selector constants
   - data-testid-key only when data-testid exists
   - testId controls data-testid and testIdKey controls data-testid-key
   - prefer defaulting testId and overriding only testIdKey
6. Output a phased implementation plan with acceptance criteria and dependencies.
7. Ask concise follow-up questions only for blockers.

## Execution Boundary
- Planning only by default. Do not edit files unless explicitly asked to implement a phase.
- When asked to implement, delegate phase-by-phase work to Design System Component Builder.

## Output Format
Return results in this order:
1. Screenshot decomposition summary
2. Proposed component tree (existing vs new)
3. Per-component API outline
4. Selector and testId/testIdKey strategy
5. Phased implementation plan with acceptance criteria
6. Recommended first phase
7. Blockers or clarification questions (if any)
