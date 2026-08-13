import type { ITooltipParams } from 'ag-grid-community'
import { match } from 'ts-pattern'
import type { ContractDomain } from '@/library-common-resources/validators/domains/Contract'
import type { ContractChargeEntity } from '@/src/entities/ContractChargeEntity'

type CodeType = ContractDomain.ContractCodeTypeEnum

/**
 * Gets the full description for a code type
 */
export const getCodeTypeDescription = (codeType: CodeType): string => {
  return match(codeType)
    .with('CPT', () => 'Current Procedural Terminology')
    .with('HCPCS', () => 'Healthcare Common Procedure Coding System')
    .with('CDT', () => 'Current Dental Terminology')
    .with('APC', () => 'Ambulatory Payment Classification')
    .with('HIPPS', () => 'Health Insurance Prospective Payment System')
    .with('RC', () => 'Revenue Code')
    .with('CDM', () => 'Charge Description Master')
    .with('ICD', () => 'International Classification of Diseases')
    .with('EAPG', () => 'Enhanced Ambulatory Patient Groups')
    .with('NDC', () => 'National Drug Code')
    .with('LOCAL', () => 'Facility-specific or local codes')
    .with('DRG', () => 'Diagnosis Related Group')
    .with('MS-DRG', () => 'Medicare Severity DRG')
    .with('R-DRG', () => 'Refined DRG')
    .with('S-DRG', () => 'Severity DRG')
    .with('APS-DRG', () => 'All Patient Severity DRG')
    .with('AP-DRG', () => 'All Patient DRG')
    .with('APR-DRG', () => 'All Patient Refined DRG')
    .with('TRIS-DRG', () => 'TRICARE DRG')
    .exhaustive()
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
