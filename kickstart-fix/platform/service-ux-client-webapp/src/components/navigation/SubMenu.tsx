import { useMatches } from '@tanstack/react-router'
import { ChevronDown, ChevronUp } from 'lucide-react'
import { observer } from 'mobx-react-lite'
import { useId, useState } from 'react'
import { Button, Link } from '@/service-design-system'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import type { TranslationKeysWithoutInterpolations } from '@/src/libs/i18n/types'
import { cn } from '@/src/libs/utils'
import type { ValidRoutePath } from '@/src/types/router'

export interface SubMenuItem {
  id: string
  path: ValidRoutePath
  nameKey: TranslationKeysWithoutInterpolations
  testidKey: string
}

interface SubMenuButtonProps {
  item: SubMenuItem
  onItemClick?: () => void
}

const SubMenuButton = observer(({ item, onItemClick }: SubMenuButtonProps) => {
  const { t } = useTypedI18n()
  const routeMatches = useMatches()
  const linkTo = item.path
  if (!linkTo) return null
  const lastMatch = routeMatches[routeMatches.length - 1]
  const isSelected = lastMatch.pathname === linkTo

  const handleClick = () => onItemClick?.()

  return (
    <Link
      testidKey={item.testidKey}
      variant="ghost"
      className={cn(
        'w-full justify-start py-2 pl-6 pr-2 leading-[150%] font-medium',
        {
          ' bg-[#FDE7D3] text-[#252525] dark:bg-[#FDE7D3] dark:text-[#252525] data-[hovered]:bg-[#FDE7D3] data-[hovered]:text-[#252525] ':
            isSelected
        }
      )}
      href={linkTo}
      onClick={handleClick}
    >
      {t(`${item.nameKey}`)}
    </Link>
  )
})
export interface SubMenuProps {
  items: SubMenuItem[]
  defaultOpen?: boolean
  isOpen?: boolean
  title: TranslationKeysWithoutInterpolations
  onItemClick?: () => void
}
export const SubMenu = observer(
  ({ title, items, defaultOpen, isOpen, onItemClick }: SubMenuProps) => {
    const { t } = useTypedI18n()
    const [isAccordionOpen, setIsAccordionOpen] = useState(defaultOpen || false)
    const reallyIsOpen = isOpen === true || isAccordionOpen
    const id = useId()
    const iconSize = 20

    return (
      <div className="flex flex-col p-1">
        {items.length > 0 && (
          <div>
            <Button
              variant="ghost"
              iconAfter={
                reallyIsOpen ? (
                  <ChevronUp size={iconSize} />
                ) : (
                  <ChevronDown size={iconSize} />
                )
              }
              onClick={() => setIsAccordionOpen(!isAccordionOpen)}
              isDisabled={isOpen === true}
              className="w-full p-2 justify-between font-medium"
              aria-expanded={reallyIsOpen}
              aria-controls={id}
            >
              {t(title)}
            </Button>

            {reallyIsOpen && (
              <div id={id}>
                <ul className="flex flex-col">
                  {items.map(item => {
                    return (
                      <li key={item.id}>
                        <SubMenuButton item={item} onItemClick={onItemClick} />
                      </li>
                    )
                  })}
                </ul>
              </div>
            )}
          </div>
        )}
      </div>
    )
  }
)
