import {
  ClipboardListIcon,
  DnaIcon,
  FileBarChartIcon,
  HospitalIcon,
  LayersIcon,
  type LucideIcon,
  PillIcon,
  StethoscopeIcon,
  SyringeIcon,
  UsersIcon
} from 'lucide-react'
import type { ContractDomain } from '@/library-common-resources/validators/domains/Contract'
import {
  IconaDentistry,
  IconaMedicalServices,
  IconaPayments
} from '@/service-design-system'

/**
 * Mapping of code types to their corresponding Lucide icons
 * These icons are placeholders and will be updated based on design requirements
 */
const CODE_TYPE_ICON_MAP: Record<
  ContractDomain.ContractCodeTypeEnum,
  | LucideIcon
  | typeof IconaDentistry
  | typeof IconaMedicalServices
  | typeof IconaPayments
> = {
  CPT: StethoscopeIcon, // Current Procedural Terminology - medical procedures
  'CPT-4': StethoscopeIcon, // Current Procedural Terminology - medical procedures
  HCPCS: SyringeIcon, // Healthcare Common Procedure Coding System
  CDT: IconaDentistry, // Current Dental Terminology
  APC: ClipboardListIcon, // Ambulatory Payment Classification
  HIPPS: IconaMedicalServices, // Health Insurance Prospective Payment System
  RC: IconaPayments, // Revenue Code
  CDM: FileBarChartIcon, // Charge Description Master
  ICD: DnaIcon, // International Classification of Diseases
  EAPG: UsersIcon, // Enhanced Ambulatory Patient Group
  NDC: PillIcon, // National Drug Code
  LOCAL: HospitalIcon, // Local codes
  // the rest all to the LayersIcon as a generic icon
  DRG: LayersIcon, // Diagnosis Related Group
  'MS-DRG': LayersIcon, // Medicare Severity Diagnosis Related Group
  'R-DRG': LayersIcon, // Refined Diagnosis Related Group
  'S-DRG': LayersIcon, // Severity Diagnosis Related Group
  'APS-DRG': LayersIcon, // All Patient Severity Diagnosis Related Group
  'AP-DRG': LayersIcon, // All Patient Diagnosis Related Group
  'APR-DRG': LayersIcon, // All Patient Refined Diagnosis Related Group
  'TRIS-DRG': LayersIcon // TRICARE Diagnosis Related Group
}

interface StandardChargeCodeTypeIconProps {
  codeType: ContractDomain.ContractCodeTypeEnum | undefined | null
  size?: number
  className?: string
}

/**
 * Renders an icon for a given charge code type
 * Can be used standalone or within other components
 */
export const StandardChargeCodeTypeIcon = ({
  codeType,
  size = 16,
  className
}: StandardChargeCodeTypeIconProps) => {
  if (!codeType) return null

  const IconComponent = CODE_TYPE_ICON_MAP[codeType]
  if (!IconComponent) return null

  return <IconComponent size={size} className={className} />
}
