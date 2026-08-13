import { cva, type VariantProps } from 'class-variance-authority'
import {
  ChevronRight,
  FileText,
  Scale as ScaleIcon,
  ScrollText as ScrollIcon,
  Stethoscope
} from 'lucide-react'
import type React from 'react'
import { StyledIcon } from '@/service-design-system/components/current/misc/StyledIcon'
import { useAgentTileTranslations } from '@/service-design-system/lib/translations'
import { cn } from '@/service-design-system/lib/utils'
import { AgentTileSelectors } from '@/service-design-system/selectors/components'

export type AgentTileVariant = 'denial' | 'clinical' | 'policy' | 'contract'

const agentTileVariants = cva(
  'group relative flex w-[12.5rem] flex-col items-start justify-center gap-[var(--spacing-standard-8,0.5rem)] rounded-[var(--rounded-lg,0.5rem)] border border-transparent px-[var(--p-4,var(--spacing-double-16,1rem))] py-[var(--spacing-double-16,1rem)] text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:cursor-not-allowed disabled:opacity-60',
  {
    variants: {
      variant: {
        denial:
          'bg-[var(--tokens-agent-tile-denial-bg)] hover:border-[var(--tokens-agent-tile-denial-outline)] focus-visible:border-[var(--tokens-agent-tile-denial-outline)]',
        clinical:
          'bg-[var(--tokens-agent-tile-clinical-bg)] hover:border-[var(--tokens-agent-tile-clinical-outline)] focus-visible:border-[var(--tokens-agent-tile-clinical-outline)]',
        policy:
          'bg-[var(--tokens-agent-tile-policy-bg)] hover:border-[var(--tokens-agent-tile-policy-outline)] focus-visible:border-[var(--tokens-agent-tile-policy-outline)]',
        contract:
          'bg-[var(--tokens-agent-tile-contract-bg)] hover:border-[var(--tokens-agent-tile-contract-outline)] focus-visible:border-[var(--tokens-agent-tile-contract-outline)]'
      }
    },
    defaultVariants: {
      variant: 'clinical'
    }
  }
)

const iconWrapperClass = 'flex shrink-0 items-center justify-center'

export interface AgentTileProps
  extends Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, 'title'>,
    VariantProps<typeof agentTileVariants> {
  icon?: React.ReactNode
  title: React.ReactNode
  description: React.ReactNode
  fullWidth?: boolean
  fullHeight?: boolean
  testId?: string
  testIdKey?: string
  ref?: React.Ref<HTMLButtonElement>
}

function AgentTile({
  className,
  variant = 'clinical',
  icon,
  title,
  description,
  fullWidth = false,
  fullHeight = false,
  testId,
  testIdKey,
  ref,
  type,
  ...props
}: AgentTileProps) {
  return (
    <button
      ref={ref}
      type={type ?? 'button'}
      data-testid={testId ?? AgentTileSelectors.container}
      data-testid-key={testIdKey}
      data-variant={variant}
      className={cn(
        agentTileVariants({ variant }),
        fullWidth && 'w-full',
        fullHeight && 'h-full',
        className
      )}
      {...props}
    >
      <div className="flex w-full items-center justify-between gap-2">
        <div
          data-testid={AgentTileSelectors.icon}
          data-testid-key={testIdKey}
          className={iconWrapperClass}
          aria-hidden={icon === undefined}
        >
          {icon}
        </div>

        <ChevronRight
          className="h-[1rem] w-[1rem] shrink-0 text-[var(--tokens-base-text)]"
          data-testid={AgentTileSelectors.chevron}
          data-testid-key={testIdKey}
          aria-hidden
        />
      </div>

      <div
        data-testid={AgentTileSelectors.title}
        data-testid-key={testIdKey}
        className="self-stretch text-[0.875rem] font-bold leading-[150%] text-[var(--tokens-base-text)]"
      >
        {title}
      </div>

      <div
        data-testid={AgentTileSelectors.description}
        data-testid-key={testIdKey}
        className="self-stretch overflow-hidden text-ellipsis text-[0.75rem] font-normal leading-[150%] text-[var(--tokens-base-text)] [display:-webkit-box] [-webkit-box-orient:vertical] [-webkit-line-clamp:2]"
      >
        {description}
      </div>
    </button>
  )
}

interface PrebuiltAgentTileProps
  extends Omit<AgentTileProps, 'variant' | 'icon' | 'title'> {}

function DenialAgentTile(props: PrebuiltAgentTileProps) {
  return (
    <AgentTile
      {...props}
      variant="denial"
      title="Denial Agent"
      icon={
        <StyledIcon variant="filled" size="tiny" color="brand">
          <ScaleIcon aria-hidden />
        </StyledIcon>
      }
    />
  )
}

function ClinicalAgentTile(props: PrebuiltAgentTileProps) {
  const { translations } = useAgentTileTranslations()
  const finalTitle = translations.clinicalTitle ?? 'Clinical Agent'

  return (
    <AgentTile
      {...props}
      variant="clinical"
      title={finalTitle}
      icon={
        <StyledIcon variant="filled" size="tiny" color="violet">
          <Stethoscope aria-hidden />
        </StyledIcon>
      }
    />
  )
}

function PolicyAgentTile(props: PrebuiltAgentTileProps) {
  const { translations } = useAgentTileTranslations()
  const finalTitle = translations.policyTitle ?? 'Policy Agent'

  return (
    <AgentTile
      {...props}
      variant="policy"
      title={finalTitle}
      icon={
        <StyledIcon variant="filled" size="tiny" color="teal">
          <ScrollIcon aria-hidden />
        </StyledIcon>
      }
    />
  )
}

function ContractAgentTile(props: PrebuiltAgentTileProps) {
  const { translations } = useAgentTileTranslations()
  const finalTitle = translations.contractTitle ?? 'Contract Agent'

  return (
    <AgentTile
      {...props}
      variant="contract"
      title={finalTitle}
      icon={
        <StyledIcon variant="filled" size="tiny" color="info">
          <FileText aria-hidden />
        </StyledIcon>
      }
    />
  )
}

export {
  AgentTile,
  ClinicalAgentTile,
  ContractAgentTile,
  DenialAgentTile,
  PolicyAgentTile
}
