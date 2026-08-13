import { useMatches } from '@tanstack/react-router'
import { ChevronDown, ChevronUp } from 'lucide-react'
import { observer } from 'mobx-react-lite'
import { useId, useState } from 'react'
import { TestSelectors } from '@/library-common-resources/testing'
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
      testIdKey={item.testidKey}
      variant="ghost"
      className={cn(
        'w-full justify-start py-2 pl-6 pr-2 leading-[150%] font-medium',
        {
          ' bg-token-nav-active-bg text-token-nav-text data-[hovered]:bg-token-nav-active-bg data-[hovered]:text-token-nav-text ':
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
  testIdKey?: string
}
export const SubMenu = observer(
  ({
    title,
    items,
    defaultOpen,
    isOpen,
    onItemClick,
    testIdKey
  }: SubMenuProps) => {
    const { t } = useTypedI18n()
    const [isAccordionOpen, setIsAccordionOpen] = useState(defaultOpen || false)
    const reallyIsOpen = isOpen === true || isAccordionOpen
    const id = useId()
    const iconSize = 20

    return (
      <div
        className="flex flex-col p-1"
        data-testid={TestSelectors.webapp.SubMenuSelectors.container}
        data-testid-key={testIdKey}
      >
        {items.length > 0 && (
          // gap-1 gives focus rings (ring 2 + offset 2 = 4px) room between
          // the header and the items so they render instead of being
          // overlapped by the adjacent row's background
          <div className="flex flex-col gap-1">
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
              // data-[focus-visible]:relative — this button is a static
              // block child, where z-index alone is ignored; without it
              // the focus ring paints under the adjacent selected item.
              className="w-full p-2 justify-between font-medium data-[focus-visible]:relative"
              aria-expanded={reallyIsOpen}
              aria-controls={id}
              testIdKey={TestSelectors.webapp.SubMenuSelectors.toggleButton}
            >
              {t(title)}
            </Button>

            {/* Slide open/closed: the grid-rows 0fr→1fr transition animates
                to the content's natural height without measuring it. The
                items stay mounted; `inert` keeps them out of the tab order
                and accessibility tree while collapsed. */}
            <div
              id={id}
              inert={!reallyIsOpen}
              aria-hidden={!reallyIsOpen}
              className={cn(
                'grid transition-[grid-template-rows] duration-200 motion-reduce:transition-none',
                reallyIsOpen ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'
              )}
              data-testid={TestSelectors.webapp.SubMenuSelectors.itemsContainer}
              data-testid-key={testIdKey}
            >
              <div
                // The p-1/-m-1 focus-ring room applies only while open —
                // when collapsed it would let the first 4px of content
                // (e.g. a selected item's background) peek past the
                // zero-height row.
                className={cn('overflow-hidden', reallyIsOpen && 'p-1 -m-1')}
              >
                <ul
                  className="flex flex-col gap-1"
                  data-testid={TestSelectors.webapp.SubMenuSelectors.itemsList}
                  data-testid-key={testIdKey}
                >
                  {items.map(item => {
                    return (
                      <li key={item.id}>
                        <SubMenuButton item={item} onItemClick={onItemClick} />
                      </li>
                    )
                  })}
                </ul>
              </div>
            </div>
          </div>
        )}
      </div>
    )
  }
)
