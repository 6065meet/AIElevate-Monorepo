import type { DesignSystemTranslations } from '@/service-design-system'
import type { UseTypedI18n } from '@/src/hooks/useTypedI18n'
import type { TranslationKeysWithoutInterpolations } from '@/src/libs/i18n/types'

// `denialCodes` is provided separately: its overflow label is a count-aware
// function (interpolated/pluralised), which the flat string-key map below can't
// express. See `createDesignSystemTranslations`.
type StringKeyedTranslationComponent = keyof Omit<
  DesignSystemTranslations,
  'denialCodes'
>

// Keys of a translation group whose value is a plain string, i.e. a static
// translation key can be provided for them via the flat map below. Keys whose
// value is a callback (e.g. count/threshold-aware labels like
// `basicPicker.selectAllDisabledLabel`) are supplied manually in
// `createDesignSystemTranslations` and excluded here.
type StaticTranslationKeys<TGroup> = {
  [Key in keyof TGroup]-?: string extends NonNullable<TGroup[Key]> ? Key : never
}[keyof TGroup]

type DesignSystemTranslationKeyMap = {
  [Component in StringKeyedTranslationComponent]-?: {
    [Key in StaticTranslationKeys<
      NonNullable<DesignSystemTranslations[Component]>
    >]-?: TranslationKeysWithoutInterpolations
  }
}

type Translate = UseTypedI18n['t']
type TranslatePlural = UseTypedI18n['tPlural']
type TranslationGroupKeyMap = Record<
  string,
  TranslationKeysWithoutInterpolations
>
type DesignSystemTranslationGroup =
  DesignSystemTranslationKeyMap[keyof DesignSystemTranslationKeyMap]

export const designSystemTranslationKeyMap: DesignSystemTranslationKeyMap = {
  skipNavLink: {
    label: 'common.skipToContent'
  },
  dialog: {
    confirmLabel: 'components.dialog.confirmLabel',
    cancelLabel: 'components.dialog.cancelLabel',
    alertOkLabel: 'components.dialog.alertOkLabel',
    closeButtonAriaLabel: 'components.dialog.closeButtonAriaLabel'
  },
  basicPicker: {
    selectAllLabel: 'components.basicPicker.selectAllLabel',
    clearAllLabel: 'components.basicPicker.clearAllLabel',
    searchPlaceholder: 'components.basicPicker.searchPlaceholder',
    noResultsLabel: 'components.basicPicker.noResultsLabel',
    selectedCountLabel: 'components.basicPicker.selectedCountLabel',
    totalCountLabel: 'components.basicPicker.totalCountLabel',
    clearButtonAriaLabel: 'components.basicPicker.clearButtonAriaLabel'
  },
  filterPopover: {
    title: 'components.filterPopover.title',
    filterLabel: 'components.filterPopover.filterLabel',
    clearAllFiltersLabel: 'components.filterPopover.clearAllFiltersLabel'
  },
  actionMenu: {
    ariaLabel: 'common.labels.actions'
  },
  textField: {
    clearButtonAriaLabel: 'components.textField.clearButtonAriaLabel',
    searchPlaceholder: 'components.textField.searchPlaceholder',
    emailPlaceholder: 'components.textField.emailPlaceholder',
    telPlaceholder: 'components.textField.telPlaceholder',
    urlPlaceholder: 'components.textField.urlPlaceholder',
    passwordPlaceholder: 'components.textField.passwordPlaceholder'
  },
  agentTile: {
    clinicalTitle: 'components.agentTile.clinicalTitle',
    policyTitle: 'components.agentTile.policyTitle',
    contractTitle: 'components.agentTile.contractTitle'
  },
  agentOutput: {
    summaryTitle:
      'routes.claimFlow.2.serviceAgentDrawer.agentOutput.sections.summary.title',
    summaryEmpty:
      'routes.claimFlow.2.serviceAgentDrawer.agentOutput.sections.summary.empty',
    detailsTitle:
      'routes.claimFlow.2.serviceAgentDrawer.agentOutput.sections.details.title',
    detailsEmpty:
      'routes.claimFlow.2.serviceAgentDrawer.agentOutput.sections.details.empty',
    recommendationArgumentsTitle:
      'routes.claimFlow.2.serviceAgentDrawer.agentOutput.sections.recommendationArguments.title',
    forLabel:
      'routes.claimFlow.2.serviceAgentDrawer.agentOutput.sections.recommendationArguments.for',
    againstLabel:
      'routes.claimFlow.2.serviceAgentDrawer.agentOutput.sections.recommendationArguments.against',
    forEmpty:
      'routes.claimFlow.2.serviceAgentDrawer.agentOutput.sections.recommendationArguments.forEmpty',
    againstEmpty:
      'routes.claimFlow.2.serviceAgentDrawer.agentOutput.sections.recommendationArguments.againstEmpty',
    recommendationArgumentsEmpty:
      'routes.claimFlow.2.serviceAgentDrawer.agentOutput.sections.recommendationArguments.empty',
    evidenceTitle:
      'routes.claimFlow.2.serviceAgentDrawer.agentOutput.sections.evidence.title',
    evidenceEmpty:
      'routes.claimFlow.2.serviceAgentDrawer.agentOutput.sections.evidence.empty'
  },
  descriptionList: {
    termLabel: 'components.descriptionList.termLabel',
    detailsLabel: 'components.descriptionList.detailsLabel'
  },
  alert: {
    dismissAriaLabel: 'components.alert.dismissAriaLabel'
  },
  feedbackPrompt: {
    question: 'components.feedbackPrompt.question',
    feedbackPlaceholder: 'components.feedbackPrompt.feedbackPlaceholder',
    feedbackRequiredMessage:
      'components.feedbackPrompt.feedbackRequiredMessage',
    sendLabel: 'components.feedbackPrompt.sendLabel',
    sendingLabel: 'components.feedbackPrompt.sendingLabel',
    cancelLabel: 'components.feedbackPrompt.cancelLabel'
  },
  feedbackMechanism: {
    question: 'components.feedbackMechanism.question',
    feedbackPlaceholder: 'components.feedbackMechanism.feedbackPlaceholder',
    feedbackRequiredMessage:
      'components.feedbackMechanism.feedbackRequiredMessage',
    sendLabel: 'components.feedbackMechanism.sendLabel',
    sendingLabel: 'components.feedbackMechanism.sendingLabel',
    cancelLabel: 'components.feedbackMechanism.cancelLabel',
    successMessage: 'components.feedbackMechanism.successMessage',
    errorMessage: 'components.feedbackMechanism.errorMessage',
    dismissAriaLabel: 'components.feedbackMechanism.dismissAriaLabel'
  },
  errorCard: {
    title: 'common.cardError.title',
    message: 'common.cardError.message'
  },
  noDataCard: {
    title: 'common.noDataCard.title',
    message: 'common.noDataCard.message'
  },
  gridEmptyState: {
    noDataLabel: 'common.noData',
    adjustFiltersHint: 'components.dataGrid.noResults.tryRemovingFilters'
  },
  defaultLoading: {
    loadingLabel: 'common.loading'
  },
  defaultError: {
    title: 'common.error',
    dataValidationFailedMessage: 'common.errors.dataValidationFailed',
    viewDetailsLabel: 'common.viewErrorDetails'
  }
}

function createDesignSystemTranslationKeys(
  keyMap: DesignSystemTranslationKeyMap
): TranslationKeysWithoutInterpolations[] {
  const translationKeys: TranslationKeysWithoutInterpolations[] = []

  for (const groupKey in keyMap) {
    if (!hasOwnKey(keyMap, groupKey)) {
      continue
    }

    appendGroupKeys(translationKeys, keyMap[groupKey])
  }

  return translationKeys
}

function hasOwnKey<TObject extends object>(
  object: TObject,
  key: PropertyKey
): key is keyof TObject {
  return Object.hasOwn(object, key)
}

function appendGroupKeys(
  translationKeys: TranslationKeysWithoutInterpolations[],
  group: DesignSystemTranslationGroup
): void {
  for (const key in group) {
    if (!hasOwnKey(group, key)) {
      continue
    }

    translationKeys.push(group[key])
  }
}

export const designSystemTranslationKeys: ReadonlyArray<TranslationKeysWithoutInterpolations> =
  createDesignSystemTranslationKeys(designSystemTranslationKeyMap)

function mapGroupTranslations<TGroup extends TranslationGroupKeyMap>(
  t: Translate,
  keyMap: TGroup
): Record<string, string> {
  const translations: Record<string, string> = {}

  for (const key in keyMap) {
    if (!Object.hasOwn(keyMap, key)) {
      continue
    }

    translations[key] = t(keyMap[key])
  }

  return translations
}

export function createDesignSystemTranslations(
  t: Translate,
  tPlural: TranslatePlural
): DesignSystemTranslations {
  return {
    dialog: mapGroupTranslations(t, designSystemTranslationKeyMap.dialog),
    basicPicker: {
      ...mapGroupTranslations(t, designSystemTranslationKeyMap.basicPicker),
      // Threshold-aware callback (interpolates {{threshold}}); provided here
      // rather than via the flat string map so every BasicPicker gets the
      // filled-in copy with no per-call-site wiring.
      selectAllDisabledLabel: (threshold: number) =>
        t('components.basicPicker.selectAllDisabledLabel', { threshold })
    },
    filterPopover: mapGroupTranslations(
      t,
      designSystemTranslationKeyMap.filterPopover
    ),
    actionMenu: mapGroupTranslations(
      t,
      designSystemTranslationKeyMap.actionMenu
    ),
    textField: mapGroupTranslations(t, designSystemTranslationKeyMap.textField),
    agentTile: mapGroupTranslations(t, designSystemTranslationKeyMap.agentTile),
    agentOutput: mapGroupTranslations(
      t,
      designSystemTranslationKeyMap.agentOutput
    ),
    descriptionList: mapGroupTranslations(
      t,
      designSystemTranslationKeyMap.descriptionList
    ),
    alert: mapGroupTranslations(t, designSystemTranslationKeyMap.alert),
    feedbackPrompt: mapGroupTranslations(
      t,
      designSystemTranslationKeyMap.feedbackPrompt
    ),
    feedbackMechanism: mapGroupTranslations(
      t,
      designSystemTranslationKeyMap.feedbackMechanism
    ),
    errorCard: mapGroupTranslations(t, designSystemTranslationKeyMap.errorCard),
    noDataCard: mapGroupTranslations(
      t,
      designSystemTranslationKeyMap.noDataCard
    ),
    gridEmptyState: mapGroupTranslations(
      t,
      designSystemTranslationKeyMap.gridEmptyState
    ),
    defaultLoading: mapGroupTranslations(
      t,
      designSystemTranslationKeyMap.defaultLoading
    ),
    defaultError: mapGroupTranslations(
      t,
      designSystemTranslationKeyMap.defaultError
    ),
    denialCodes: {
      // Count-aware overflow label, shared by every DenialCodes instance (the
      // visible "+N" pill uses the design-system default).
      overflowAriaLabel: (count: number) =>
        tPlural('components.denialCodes.overflowAriaLabel', { count })
    }
  }
}
