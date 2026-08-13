import type { UseNavigateResult } from '@tanstack/react-router'
import { action } from 'mobx'
import { EMPTY_VALUE_DISPLAY } from '@/service-design-system'
import { FormValidationError } from '@/src/errors/FormValidationError'
import type { EditOrganizationStore } from '@/src/stores/EhrConnectionStore/EditOrganizationStore'
import type { UpsertOrganizationDetailsFormStore } from '@/src/stores/EhrConnectionStore/UpsertOrganizationDetailsFormStore'
import type { EditableSection } from './OrganizationSummary.types'

type EditRouteNavigate =
  UseNavigateResult<'/ehr-connection/2/organization/$organizationId/edit'>

const TRANS_BASE = 'routes.ehrConnection.2.editOrganization' as const

export const CONNECTION_SECTIONS = [
  'database',
  'apiConnection',
  'fileShare'
] as const

type ConnectionSection = (typeof CONNECTION_SECTIONS)[number]

type ConnectionSectionFormStore = {
  hasChanges: boolean
  hasSessionTestResult: boolean
  testConnection(): Promise<boolean>
  save(): Promise<unknown>
  setSessionConnectionAlertState(
    success: boolean,
    error: boolean,
    errorMessage?: string
  ): void
}

/**
 * How a section's save attempt ended. `surfaced` means the section already
 * shows the user what went wrong - a field-level validation error or its own
 * inline connection alert - so the footer must not add a toast on top of it.
 */
type SectionSaveOutcome = 'saved' | 'surfaced' | 'failed'

/**
 * Resolves the connection form store backing a section.
 */
function getConnectionFormStore(
  editStore: EditOrganizationStore,
  section: ConnectionSection
): ConnectionSectionFormStore {
  if (section === 'database') {
    return editStore.databaseFormStore
  }

  if (section === 'apiConnection') {
    return editStore.apiFormStore
  }

  return editStore.fileShareFormStore
}

/**
 * Narrows the open sections down to the ones the save action should act on.
 *
 * A section with a persisted error is auto-expanded and latched into the URL by
 * EditOrganizationRoute, so "open" does not mean "the user is working on it".
 * Testing and saving an untouched auto-expanded connection would fail on
 * credentials the user never entered, and would report that failure over an
 * edit that actually succeeded. Only sections the user has engaged with are
 * submitted; organization details carry no connection test, so they are always
 * safe to include.
 *
 * When nothing has been touched yet, every open section is returned so the
 * button still does what its label promises.
 */
export function getSectionsToSave(
  editStore: EditOrganizationStore | undefined,
  openSections: readonly EditableSection[]
): EditableSection[] {
  if (!editStore) {
    return []
  }

  const engagedSections = openSections.filter(section => {
    if (section === 'details') {
      return true
    }

    const formStore = getConnectionFormStore(editStore, section)

    return formStore.hasChanges || formStore.hasSessionTestResult
  })

  return engagedSections.length > 0 ? engagedSections : [...openSections]
}

/**
 * Tests then saves a single connection section (database, API, or file
 * share). Mirrors each form's own handleTestAndSave, but leaves navigation
 * and toasting to the caller so multiple sections can be combined into one
 * save action with a single result toast.
 *
 * Every failure path here leaves an inline alert or field errors on the
 * section, so none of them are reported as `failed`.
 */
async function attemptConnectionSectionSave(
  formStore: ConnectionSectionFormStore
): Promise<SectionSaveOutcome> {
  const testSuccess = await formStore.testConnection()

  if (!testSuccess) {
    return 'surfaced'
  }

  try {
    await formStore.save()
    formStore.setSessionConnectionAlertState(true, false)
    return 'saved'
  } catch (error) {
    if (error instanceof FormValidationError) {
      return 'surfaced'
    }

    formStore.setSessionConnectionAlertState(false, true)
    return 'surfaced'
  }
}

/**
 * Saves the organization details section. Unlike the connection sections,
 * there is no connection test step and no inline alert, so a server error has
 * to be reported by the caller's toast.
 */
async function attemptDetailsSectionSave(
  formStore: UpsertOrganizationDetailsFormStore
): Promise<SectionSaveOutcome> {
  try {
    await formStore.save()
    return 'saved'
  } catch (error) {
    if (error instanceof FormValidationError) {
      return 'surfaced'
    }

    return 'failed'
  }
}

/**
 * Reads the organization name to put in the success toast.
 *
 * Taken from the details form rather than the loaded entity so a rename reads
 * back correctly, and so the no-change save path still has a name. Values are
 * already trimmed by the form's transforms.
 */
function getSavedOrganizationName(
  editStore: EditOrganizationStore,
  savedSections: readonly EditableSection[]
): string {
  if (savedSections.includes('details')) {
    const parsedName = editStore.detailsFormStore.form.getParsedValues().name

    if (parsedName) {
      return parsedName
    }
  }

  return editStore.organizationEntity?.name ?? EMPTY_VALUE_DISPLAY
}

/**
 * Handler for the single consolidated Save/Test & Save action in the edit
 * drawer footer. NextGen orgs can have both their database and file share
 * connections errored at once, so every section the user is working on is
 * tested and saved together here rather than requiring one button press per
 * section. Sections that succeed are collapsed back to read-only; sections
 * that fail stay open with their own inline error state so the user can retry.
 *
 * A single result toast is shown once every section has been attempted, and
 * only when it adds something: failures a section already renders inline are
 * not repeated as a toast.
 */
export const handleSaveOpenSections = (
  editStore: EditOrganizationStore | undefined,
  sectionsToSave: readonly EditableSection[],
  navigateInEditRoute: EditRouteNavigate
) =>
  action(async () => {
    if (!editStore || sectionsToSave.length === 0) {
      return
    }

    const savedSections: EditableSection[] = []
    const outcomes: SectionSaveOutcome[] = []

    for (const section of sectionsToSave) {
      const outcome =
        section === 'details'
          ? await attemptDetailsSectionSave(editStore.detailsFormStore)
          : await attemptConnectionSectionSave(
              getConnectionFormStore(editStore, section)
            )

      outcomes.push(outcome)

      if (outcome === 'saved') {
        savedSections.push(section)
      }
    }

    const allSaved = savedSections.length === sectionsToSave.length

    if (allSaved) {
      editStore.ui.toast({
        title: editStore.t(`${TRANS_BASE}.success.title`),
        description: editStore.ui.tReact(`${TRANS_BASE}.success.description`, {
          name: getSavedOrganizationName(editStore, savedSections)
        }),
        variant: 'success'
      })
    } else if (outcomes.includes('failed')) {
      editStore.ui.toast({
        title: editStore.t(`${TRANS_BASE}.failure.title`),
        description: editStore.t(`${TRANS_BASE}.failure.description`),
        variant: 'destructive'
      })
    }

    if (savedSections.length > 0) {
      void navigateInEditRoute({
        search: prev => ({
          ...prev,
          ...Object.fromEntries(
            savedSections.map(section => [section, undefined])
          )
        })
      })
    }
  })
