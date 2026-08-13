import { BasicTag, BasicTagGroup } from '@ailevate/design-system'

export interface DenialCodeProps {
  icon?: React.ReactNode
  value: string
  size?: 'sm' | 'lg'
  className?: string
}

export default function DenialCode({
  icon,
  value,
  size,
  className
}: DenialCodeProps) {
  return (
    <BasicTagGroup items={[{ id: value }]} className="inline-block">
      {item => (
        <BasicTag
          key={item.id}
          textValue={value}
          className={`text-[${size === 'sm' ? 18 : 24}px] font-semibold rounded-[2px] mr-1 ${size === 'sm' ? 'p-1' : 'p-2'} ${className || 'text-[#DC2626] bg-[#FDF6F6] dark:text-[#FDE6E6] dark:bg-[#5F0D0D]'}`}
        >
          <div className="flex gap-1">
            {icon && <div className="pt-[1px] pr-[1px]">{icon}</div>}
            {value}
          </div>
        </BasicTag>
      )}
    </BasicTagGroup>
  )
}
