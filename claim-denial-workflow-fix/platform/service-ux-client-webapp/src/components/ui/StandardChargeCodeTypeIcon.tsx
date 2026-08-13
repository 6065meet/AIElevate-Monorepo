import {
  ActivityIcon,
  Building2Icon,
  FileTextIcon,
  FlaskConicalIcon,
  HeartPulseIcon,
  type LucideIcon,
  PillIcon,
  SmileIcon,
  StethoscopeIcon,
  UserIcon
} from 'lucide-react'
import type { ContractDomain } from '@/library-common-resources/validators/domains/Contract'

/**
 * Mapping of code types to their corresponding Lucide icons
 * These icons are placeholders and will be updated based on design requirements
 */
const CODE_TYPE_ICON_MAP: Record<ContractDomain.CodeTypeEnum, LucideIcon> = {
  CPT: StethoscopeIcon, // Current Procedural Terminology - medical procedures
  HCPCS: FileTextIcon, // Healthcare Common Procedure Coding System
  ICD: HeartPulseIcon, // International Classification of Diseases
  DRG: Building2Icon, // Diagnosis Related Group
  'MS-DRG': Building2Icon, // Medicare Severity Diagnosis Related Group
  'R-DRG': Building2Icon, // Refined Diagnosis Related Group
  'S-DRG': Building2Icon, // Severity Diagnosis Related Group
  'APS-DRG': Building2Icon, // All Patient Severity Diagnosis Related Group
  'AP-DRG': Building2Icon, // All Patient Diagnosis Related Group
  'APR-DRG': Building2Icon, // All Patient Refined Diagnosis Related Group
  'TRIS-DRG': Building2Icon, // TRICARE Diagnosis Related Group
  APC: Building2Icon, // Ambulatory Payment Classification
  NDC: PillIcon, // National Drug Code
  HIPPS: UserIcon, // Health Insurance Prospective Payment System
  LOCAL: FileTextIcon, // Local codes
  EAPG: ActivityIcon, // Enhanced Ambulatory Patient Group
  CDT: SmileIcon, // Current Dental Terminology
  RC: FileTextIcon, // Revenue Code
  CDM: FlaskConicalIcon // Charge Description Master
}

interface StandardChargeCodeTypeIconProps {
  codeType: ContractDomain.CodeTypeEnum | undefined | null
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
