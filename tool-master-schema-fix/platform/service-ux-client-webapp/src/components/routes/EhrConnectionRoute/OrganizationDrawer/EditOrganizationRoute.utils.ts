import type { EditableSection } from './OrganizationSummary.types'

export const EDITABLE_SECTIONS = [
  'details',
  'database',
  'apiConnection',
  'fileShare'
] as const satisfies readonly EditableSection[]

export type SectionState = Readonly<Record<EditableSection, boolean>>

type FormStoreWithValidation = {
  form: {
    errors: Readonly<Record<string, string | null | undefined>>
    hasErrors: boolean
    validationScopeId: string
  }
}

export function hasValidationErrors(
  formStore: FormStoreWithValidation | undefined
): boolean {
  if (!formStore) {
    return false
  }

  return formStore.form.hasErrors
}

export function getValidationScopeSelector(
  formStore: FormStoreWithValidation | undefined
): string | undefined {
  if (!formStore) {
    return undefined
  }

  return `#${CSS.escape(formStore.form.validationScopeId)}`
}

export function getEffectiveEditingSections(
  editingSections: readonly EditableSection[],
  sectionErrors: SectionState,
  validationErrors: SectionState,
  organizationId: string | undefined,
  autoLatchedSectionKeys: ReadonlySet<string>
): EditableSection[] {
  const effectiveEditingSections = [...editingSections]

  for (const section of EDITABLE_SECTIONS) {
    if (effectiveEditingSections.includes(section)) continue
    if (!sectionErrors[section]) continue

    if (validationErrors[section]) {
      effectiveEditingSections.push(section)
      continue
    }

    if (!organizationId) continue

    if (!autoLatchedSectionKeys.has(getAutoLatchKey(organizationId, section))) {
      effectiveEditingSections.push(section)
    }
  }

  return effectiveEditingSections
}

export function hasAutoExpandedSection(
  editingSections: readonly EditableSection[],
  section: EditableSection,
  sectionErrors: SectionState
): boolean {
  return sectionErrors[section] && !editingSections.includes(section)
}

export function getAutoLatchKey(
  organizationId: string,
  section: EditableSection
): string {
  return `${organizationId}:${section}`
}

export function getSectionsToAutoLatch(
  organizationId: string,
  explicitlyEditingSections: SectionState,
  sectionErrors: SectionState,
  validationErrors: SectionState,
  autoLatchedSectionKeys: ReadonlySet<string>
): EditableSection[] {
  return EDITABLE_SECTIONS.filter(section => {
    if (explicitlyEditingSections[section]) return false
    if (!sectionErrors[section]) return false
    if (validationErrors[section]) return true

    return !autoLatchedSectionKeys.has(getAutoLatchKey(organizationId, section))
  })
}
