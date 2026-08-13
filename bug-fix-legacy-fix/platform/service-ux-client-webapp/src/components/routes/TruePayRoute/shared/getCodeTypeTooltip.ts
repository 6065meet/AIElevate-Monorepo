import type { ITooltipParams } from 'ag-grid-community'
import type { ContractDomain } from '@/library-common-resources/validators/domains/Contract'
import type { ContractChargeEntity } from '@/src/entities/ContractChargeEntity'

type CodeType = ContractDomain.ContractCodeTypeEnum

const codeTypeDescriptions = {
  CPT: 'Current Procedural Terminology',
  'CPT-4': 'Current Procedural Terminology',
  HCPCS: 'Healthcare Common Procedure Coding System',
  CDT: 'Current Dental Terminology',
  APC: 'Ambulatory Payment Classification',
  HIPPS: 'Health Insurance Prospective Payment System',
  RC: 'Revenue Code',
  CDM: 'Charge Description Master',
  ICD: 'International Classification of Diseases',
  EAPG: 'Enhanced Ambulatory Patient Groups',
  NDC: 'National Drug Code',
  LOCAL: 'Facility-specific or local codes',
  DRG: 'Diagnosis Related Group',
  'MS-DRG': 'Medicare Severity DRG',
  'R-DRG': 'Refined DRG',
  'S-DRG': 'Severity DRG',
  'APS-DRG': 'All Patient Severity DRG',
  'AP-DRG': 'All Patient DRG',
  'APR-DRG': 'All Patient Refined DRG',
  'TRIS-DRG': 'TRICARE DRG'
} as const satisfies Record<CodeType, string>

/**
 * Gets the full description for a code type
 */
export const getCodeTypeDescription = (codeType: CodeType): string => {
  return codeTypeDescriptions[codeType] ?? 'Unknown Code Type'
}

/**
 * Tooltip value getter for code type column.
 * Returns the full description of the code type abbreviation.
 */
export function getCodeTypeTooltip(
  params: ITooltipParams<ContractChargeEntity>
): string {
  if (!params.data?.codeType) return ''
  return getCodeTypeDescription(params.data.codeType)
}
