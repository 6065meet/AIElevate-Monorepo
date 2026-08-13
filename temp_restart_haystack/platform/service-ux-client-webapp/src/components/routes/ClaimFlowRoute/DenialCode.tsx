import { BasicTag, BasicTagGroup } from '@/service-design-system'

export interface DenialCodeProps {
  icon?: React.ReactNode
  value: string
  count?: number
  size?: 'xs' | 'sm' | 'lg'
  className?: string
  ariaLabel?: string
}

export default function DenialCode({
  icon,
  value,
  count,
  size = 'sm',
  className,
  ariaLabel
}: DenialCodeProps) {
  const fontSize = size === 'xs' ? 14 : size === 'sm' ? 18 : 24
  const padding = size === 'xs' ? 'p-0.5' : size === 'sm' ? 'p-1' : 'p-2'

  return (
    <BasicTagGroup
      items={[{ id: value }]}
      className="inline-block"
      aria-label={ariaLabel ?? value}
    >
      {item => (
        <BasicTag
          key={item.id}
          textValue={count && count > 1 ? `${value} (${count})` : value}
          className={`text-[${fontSize}px] font-semibold rounded-[2px] mr-1 ${padding} ${className || 'text-[#DC2626] bg-[#FDF6F6] dark:text-[#FDE6E6] dark:bg-[#5F0D0D]'}`}
        >
          <div className="flex gap-1">
            {icon && <div className="pt-[1px] pr-[1px]">{icon}</div>}
            {value}
            {count && count > 1 && (
              <span className="font-normal"> ({count})</span>
            )}
          </div>
        </BasicTag>
      )}
    </BasicTagGroup>
  )
}
