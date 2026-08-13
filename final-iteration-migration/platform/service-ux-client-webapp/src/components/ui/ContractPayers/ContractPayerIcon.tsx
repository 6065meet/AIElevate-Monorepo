import { Tooltip, TooltipTrigger } from '@/service-design-system'
import type { PayerImagePath } from '@/src/images'
import type { ParentPayer } from '../../../enums/ParentPayer'
import { PayerInitialAvatar } from './PayerInitialAvatar'

interface ContractPayerIconProps {
  parentPayer?: ParentPayer
  payerName?: string
  className?: string
  width?: number
  height?: number
  tooltip?: string | false
}

/**
 * Maps ParentPayer values to type-safe image paths.
 * Returns undefined if no image exists for the payer.
 */
function getPayerImagePath(
  parentPayer: ParentPayer
): PayerImagePath | undefined {
  const payerImageMap: Partial<Record<ParentPayer, PayerImagePath>> = {
    aetna: '/images/payers/Aetna.png',
    aflac: '/images/payers/Aflac.png',
    'alignment-healthcare': '/images/payers/Alignment_Healthcare.png',
    allstate: '/images/payers/Allstate.png',
    'amerihealth-caritas': '/images/payers/AmeriHealth_Caritas.png',
    ameritas: '/images/payers/Ameritas.png',
    anthem: '/images/payers/Anthem.png',
    'bcbs-illinois': '/images/payers/BCBS_Illinois.png',
    'bcbs-massachusetts': '/images/payers/BCBS_Massachusetts.png',
    'bcbs-michigan': '/images/payers/BCBS_Michigan.png',
    'bcbs-north-carolina': '/images/payers/BCBS_North_Carolina.png',
    'bcbs-tennessee': '/images/payers/BCBS_Tennessee.png',
    'blue-cross-blue-shield': '/images/payers/Blue_Cross_Blue_Shield.png',
    'blue-shield-california': '/images/payers/Blue_Shield_California.png',
    'bright-health': '/images/payers/Bright_Health.png',
    carefirst: '/images/payers/CareFirst.png',
    caresource: '/images/payers/CareSource.png',
    centene: '/images/payers/Centene.png',
    cigna: '/images/payers/Cigna.png',
    'clover-health': '/images/payers/Clover_Health.png',
    'colonial-life': '/images/payers/Colonial_Life.png',
    'community-health-choice': '/images/payers/Community_Health_Choice.png',
    'cvs-health': '/images/payers/CVS_Health.png',
    'delta-dental': '/images/payers/Delta_Dental.png',
    'devoted-health': '/images/payers/Devoted_Health.png',
    'elevance-health': '/images/payers/Elevance_Health.png',
    'empire-bcbs': '/images/payers/Empire_BCBS.png',
    'excellus-bcbs': '/images/payers/Excellus_BCBS.png',
    eyemed: '/images/payers/EyeMed.png',
    'florida-blue': '/images/payers/Florida_Blue.png',
    geico: '/images/payers/Geico.png',
    geisinger: '/images/payers/Geisinger.png',
    guardian: '/images/payers/Guardian.png',
    'health-net': '/images/payers/Health_Net.png',
    highmark: '/images/payers/Highmark.png',
    hmsa: '/images/payers/HMSA.png',
    'horizon-bcbs': '/images/payers/Horizon_BCBS.png',
    humana: '/images/payers/Humana.png',
    'independence-blue-cross': '/images/payers/Independence_Blue_Cross.png',
    intermountain: '/images/payers/Intermountain.png',
    kaiser: '/images/payers/Kaiser_Permanente.png',
    'lincoln-financial': '/images/payers/Lincoln_Financial.png',
    metlife: '/images/payers/MetLife.png',
    'molina-healthcare': '/images/payers/Molina_Healthcare.png',
    'mutual-of-omaha': '/images/payers/Mutual_of_Omaha.png',
    'new-york-life': '/images/payers/New_York_Life.png',
    'oscar-health': '/images/payers/Oscar_Health.png',
    premera: '/images/payers/Premera.png',
    principal: '/images/payers/Principal.png',
    progressive: '/images/payers/Progressive.png',
    prudential: '/images/payers/Prudential.png',
    regence: '/images/payers/Regence.png',
    'state-farm': '/images/payers/State_Farm.png',
    transamerica: '/images/payers/Transamerica.png',
    'united-healthcare': '/images/payers/UnitedHealthcare.png',
    upmc: '/images/payers/UPMC.png',
    'vsp-vision': '/images/payers/VSP_Vision.png',
    wellcare: '/images/payers/Wellcare.png',
    wellmark: '/images/payers/Wellmark.png',
    medicare: '/images/payers/department-of-health-and-human-services.png',
    medicaid: '/images/payers/department-of-health-and-human-services.png',
    tricare: '/images/payers/tricare.png'
  }

  return payerImageMap[parentPayer]
}

export const ContractPayerIcon = ({
  parentPayer,
  payerName,
  className,
  width = 32,
  height = 32,
  tooltip
}: ContractPayerIconProps) => {
  // If we have a parent payer with an image, use the logo
  if (parentPayer) {
    const imagePath = getPayerImagePath(parentPayer)

    if (imagePath) {
      const icon = (
        <img
          src={imagePath}
          alt={`${parentPayer} logo`}
          width={width}
          height={height}
          className={className}
        />
      )

      if (typeof tooltip === 'string') {
        return (
          <TooltipTrigger>
            <div className="cursor-default">{icon}</div>
            <Tooltip>{tooltip}</Tooltip>
          </TooltipTrigger>
        )
      }

      return icon
    }

    // If parent payer has no image, fall through to check for payer name
  }

  // If we have a payer name, show initials avatar
  if (payerName) {
    const avatar = (
      <PayerInitialAvatar payerName={payerName} className={className} />
    )

    if (typeof tooltip === 'string') {
      return (
        <TooltipTrigger>
          <div className="cursor-default">{avatar}</div>
          <Tooltip>{tooltip}</Tooltip>
        </TooltipTrigger>
      )
    }

    return avatar
  }

  // Fallback to avatar with ?? for unknown payers
  const unknownAvatar = (
    <PayerInitialAvatar payerName={undefined} className={className} />
  )

  if (typeof tooltip === 'string') {
    return (
      <TooltipTrigger>
        <div className="cursor-default">{unknownAvatar}</div>
        <Tooltip>{tooltip}</Tooltip>
      </TooltipTrigger>
    )
  }

  return unknownAvatar
}
