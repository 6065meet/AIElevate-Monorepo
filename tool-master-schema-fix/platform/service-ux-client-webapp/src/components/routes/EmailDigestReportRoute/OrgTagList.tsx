import {
  BasicTag,
  BasicTagGroup,
  Tooltip,
  TooltipTrigger
} from '@/service-design-system'

interface OrgTagListProps {
  names: readonly string[]
  tagGroupTestIdKey: string
  ariaLabel: string
  tagClassName: string
  tagListClassName?: string
  showTooltip?: boolean
}

/**
 * Renders a list of organization name tags using BasicTagGroup/BasicTag.
 * Shared between the report header (capped) and the organizations section (uncapped).
 */
export function OrgTagList({
  names,
  tagGroupTestIdKey,
  ariaLabel,
  tagClassName,
  tagListClassName = 'flex-wrap gap-2',
  showTooltip = false
}: OrgTagListProps) {
  return (
    <BasicTagGroup
      items={names.map(name => ({ id: name }))}
      testIdKey={tagGroupTestIdKey}
      aria-label={ariaLabel}
      tagListClassName={tagListClassName}
    >
      {item => {
        const tag = (
          <BasicTag
            id={item.id}
            textValue={item.id}
            variant="secondary"
            shape="pill"
            size="micro"
            className={tagClassName}
          >
            {item.id}
          </BasicTag>
        )

        if (!showTooltip) return tag

        return (
          <TooltipTrigger>
            {tag}
            <Tooltip>{item.id}</Tooltip>
          </TooltipTrigger>
        )
      }}
    </BasicTagGroup>
  )
}
