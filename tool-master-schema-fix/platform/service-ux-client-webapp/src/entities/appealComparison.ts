import type { Schemas } from '@/library-common-resources/schemas'
import type { AppealDataArgument, AppealDataItem } from './types'

interface AppealComparisonDiffItem extends AppealDataItem {
  originalDescription?: string | null
}

export interface ServiceAppealComparisonData {
  procedure: AppealComparisonDiffItem | null
  diagnoses: AppealComparisonDiffItem[]
}

export function buildAppealComparisonItems(
  service: Schemas.Service
): AppealDataItem[] {
  const comparisonData = buildServiceAppealComparisonData(service)
  const items = comparisonData.procedure
    ? [comparisonData.procedure, ...comparisonData.diagnoses]
    : comparisonData.diagnoses

  return items.map(toAppealDataItem)
}

export function buildServiceAppealComparisonData(
  service: Schemas.Service
): ServiceAppealComparisonData {
  if (!service.recommendation) {
    return {
      procedure: null,
      diagnoses: []
    }
  }

  const diagnosisDiffMap = new Map<string, Array<AppealDataArgument>>()
  const recommendedDiagnoses = resolveAppealComparisonDiagnoses(service)
  const recommendedProcedure = resolveAppealComparisonProcedure(service)

  service.diagnosis?.forEach(diagnosis => {
    if (!diagnosis?.value) {
      return
    }

    diagnosisDiffMap.set(diagnosis.value, [diagnosis, undefined])
  })

  recommendedDiagnoses?.forEach(diagnosis => {
    if (!diagnosis?.value || diagnosis.value.toUpperCase() === 'N/A') {
      return
    }

    const existingDiagnosis = diagnosisDiffMap.get(diagnosis.value)

    if (existingDiagnosis) {
      diagnosisDiffMap.set(diagnosis.value, [existingDiagnosis[0], diagnosis])
      return
    }

    diagnosisDiffMap.set(diagnosis.value, [undefined, diagnosis])
  })

  const procedureDiff = getAppealComparisonDiff(
    service.procedure,
    recommendedProcedure
  )
  const diagnosisDiffs = Array.from(diagnosisDiffMap.values()).map(
    ([originalDiagnosis, recommendedDiagnosis]) => {
      return getAppealComparisonDiff(originalDiagnosis, recommendedDiagnosis)
    }
  )

  return {
    procedure: procedureDiff,
    diagnoses: diagnosisDiffs
  }
}

export function getAppealDiff(
  original: AppealDataArgument,
  recommendation: AppealDataArgument
): AppealDataItem {
  return toAppealDataItem(getAppealComparisonDiff(original, recommendation))
}

function getAppealComparisonDiff(
  original: AppealDataArgument,
  recommendation: AppealDataArgument
): AppealComparisonDiffItem {
  const isAdded = !original && !!recommendation
  const isRemoved = !!original && !recommendation
  const isUnchanged =
    !!original && !!recommendation && original.value === recommendation.value

  if (isAdded) {
    return {
      type: recommendation?.type || '',
      value: recommendation?.value,
      originalValue: null,
      description: recommendation?.description,
      originalDescription: null,
      changeType: 'added'
    }
  }

  if (isRemoved) {
    return {
      type: original?.type || '',
      value: null,
      originalValue: original?.value,
      description: original?.description,
      originalDescription: original?.description,
      changeType: 'removed'
    }
  }

  if (isUnchanged) {
    return {
      type: original?.type || recommendation?.type || '',
      value: original.value,
      originalValue: original.value,
      // Use ?? (not ||) so an explicit empty string from the recommendation is not silently
      // replaced by the original claim's description, which would misrepresent the source.
      description: recommendation?.description ?? original?.description,
      originalDescription: original?.description,
      changeType: 'none'
    }
  }

  return {
    type: recommendation?.type || original?.type || '',
    value: recommendation?.value,
    originalValue: original?.value,
    description: recommendation?.description,
    originalDescription: original?.description,
    changeType: 'modified'
  }
}

function toAppealDataItem(item: AppealComparisonDiffItem): AppealDataItem {
  const { originalDescription: _originalDescription, ...appealDataItem } = item

  return appealDataItem
}

function resolveAppealComparisonDiagnoses(
  service: Schemas.Service
): Schemas.Diagnosis[] | undefined {
  if (
    service.recommendation?.diagnosis &&
    service.recommendation.diagnosis.length > 0
  ) {
    return service.recommendation.diagnosis
  }

  const fallbackCodes =
    service.recommendation?.enhanced_recommendation?.recommended_icd10_codes
      ?.map(code => code.trim())
      .filter(code => code.length > 0 && code.toUpperCase() !== 'N/A') ?? []

  if (fallbackCodes.length === 0) {
    return undefined
  }

  const fallbackRationale =
    service.recommendation?.enhanced_recommendation?.icd10_rationale?.trim()

  return fallbackCodes.map(code => {
    const matchingDiagnosis = service.diagnosis?.find(
      diagnosis => diagnosis.value === code
    )

    return {
      value: code,
      type: matchingDiagnosis?.type ?? 'ICD-10-CM',
      description: matchingDiagnosis?.description ?? fallbackRationale
    }
  })
}

function resolveAppealComparisonProcedure(
  service: Schemas.Service
): Schemas.Procedure | undefined {
  if (service.recommendation?.procedure) {
    return service.recommendation.procedure
  }

  const fallbackCode =
    service.recommendation?.enhanced_recommendation?.recommended_procedure_code?.trim()

  if (!fallbackCode) {
    return undefined
  }

  const procedureMatchesOriginal = service.procedure.value === fallbackCode

  return {
    value: fallbackCode,
    type: service.procedure.type,
    description: procedureMatchesOriginal
      ? service.procedure.description
      : undefined
  }
}
