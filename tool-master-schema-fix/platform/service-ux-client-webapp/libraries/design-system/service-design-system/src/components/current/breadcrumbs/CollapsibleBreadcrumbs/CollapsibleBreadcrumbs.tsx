import {
  Children,
  cloneElement,
  isValidElement,
  type ReactNode,
  useEffect,
  useRef,
  useState
} from 'react'
import {
  BasicMenu,
  BreadcrumbItem,
  BreadcrumbSeparator,
  Breadcrumbs,
  type BreadcrumbsProps,
  MenuItem,
  type TooltipProps,
  type TooltipTriggerProps
} from '@/service-design-system/index'
import { renderReactNodeArray } from '@/service-design-system/lib/reactUtils'
import { cn } from '@/service-design-system/lib/utils'
import { BreadcrumbsSelectors } from '@/service-design-system/selectors/components'

export interface CollapsibleBreadcrumbsProps<T>
  extends Omit<BreadcrumbsProps<T>, 'children'> {
  children: ReactNode
  menu?: CollapsedItemsMenuProps
  [x: string]: any
}

const DEFAULT_BUTTON_ICON = <span role="presentation">…</span>
const DEFAULT_BUTTON_ARIA_LABEL_FORMAT = '{count} more…'
const DEFAULT_BUTTON_TOOLTIP_FORMAT = '{count} more…'

export interface CollapsedItemsMenuProps {
  buttonAriaLabel?: string
  buttonIcon?: ReactNode
  tooltip?: {
    trigger?: Omit<TooltipTriggerProps, 'children'>
    settings?: TooltipProps
    content: ReactNode
  }
}

interface CollapsedItemsMenuPropsWithItems extends CollapsedItemsMenuProps {
  items: ReactNode[]
}

const getDisplayName = (node: React.ReactNode) => {
  if (isValidElement(node)) {
    const type = node.type as any
    if (typeof type === 'string') {
      return type
    }
    // Check if the node is a BreadcrumbLink or BreadcrumbPage
    if (type.displayName) {
      return type.displayName
    }
  }
  return null
}

const isLink = (node: React.ReactNode) => {
  return getDisplayName(node) === 'BreadcrumbLink'
}

// const isPage = (node: React.ReactNode) => {
//   return getDisplayName(node) === 'BreadcrumbPage'
// }

const isLinkOrPage = (node: React.ReactNode) => {
  const displayName = getDisplayName(node)
  return displayName === 'BreadcrumbLink' || displayName === 'BreadcrumbPage'
}

const findBreadcrumbLinkOrPageRecursively = (
  node: ReactNode
): React.ReactElement | null => {
  // Check if the node is a BreadcrumbLink or BreadcrumbPage
  if (isLinkOrPage(node)) {
    return node as React.ReactElement
  }

  //otherwise look at displayName
  const children = (node as any)?.props?.children

  if (children) {
    //if it's an array:
    if (Array.isArray(children)) {
      for (const child of children) {
        const found = findBreadcrumbLinkOrPageRecursively(child)
        if (found) {
          return found
        }
      }
    }

    //if it's a single element (for example, a transitional element):
    if (isValidElement(children)) {
      const found = findBreadcrumbLinkOrPageRecursively(children)
      if (found) {
        return found
      }
    }
  }

  return null
}

const CollapsedMenuItem = ({
  isLink,
  children
}: {
  children: ReactNode
  isLink: boolean
} & Omit<CollapsedItemsMenuProps, 'tooltip'>) => {
  const linkRef = useRef<HTMLDivElement>(null)

  return (
    <MenuItem
      data-testid={BreadcrumbsSelectors.collapsible.menuItem}
      isDisabled={!isLink}
      onAction={() => {
        if (isLink && linkRef.current) {
          const anchor = linkRef.current.querySelector('a') as HTMLAnchorElement
          if (anchor) anchor.click()
          else console.error('No anchor found in linkRef')
        }
      }}
    >
      {(children as React.ReactElement<{ children: ReactNode }>).props.children}
      {isLink && (
        <div ref={linkRef} style={{ display: 'none' }}>
          {children}
        </div>
      )}
    </MenuItem>
  )
}

const CollapsedItemsMenu = ({
  items,
  buttonAriaLabel = undefined,
  buttonIcon = DEFAULT_BUTTON_ICON,
  tooltip = {
    content: undefined,
    trigger: {
      isDisabled: false
    }
  }
}: CollapsedItemsMenuPropsWithItems) => {
  const linksAndPages: React.ReactElement[] = []

  items.forEach(item => {
    const linkOrPage = findBreadcrumbLinkOrPageRecursively(item)
    if (linkOrPage) {
      linksAndPages.push(linkOrPage)
    } else console.warn('No link or page found in item', item)
  })

  if (!linksAndPages.length) {
    return null
  }

  const linksOrPagesWithIds = linksAndPages.map((linkOrPage, index) => {
    return {
      id: index,
      node: linkOrPage,
      isLink: isLink(linkOrPage)
    }
  })

  // If tooltip content is not defined, let's auto-generate it based on the number of items
  const modifiedTooltip = { ...tooltip }

  if (modifiedTooltip.content === undefined) {
    modifiedTooltip.content = DEFAULT_BUTTON_TOOLTIP_FORMAT
  }

  // If the content is a string, replace the {count} token with the number of items
  if (typeof modifiedTooltip.content === 'string') {
    modifiedTooltip.content = modifiedTooltip.content.replace(
      '{count}',
      linksOrPagesWithIds.length.toString()
    )
  }

  // If buttonAriaLabel is null or not defined, use the default
  if (!buttonAriaLabel) {
    buttonAriaLabel = DEFAULT_BUTTON_ARIA_LABEL_FORMAT
  }

  // buttonAriaLabel supports a token {count} to be replaced with the number of items
  buttonAriaLabel = buttonAriaLabel.replace(
    '{count}',
    linksOrPagesWithIds.length.toString()
  )

  return (
    <BasicMenu
      data-testid={BreadcrumbsSelectors.collapsible.menu}
      icon={buttonIcon}
      ariaLabel={buttonAriaLabel}
      variant="ghost"
      size="icon"
      buttonClassName="size-5"
      tooltip={modifiedTooltip}
    >
      {linksOrPagesWithIds.map(item => (
        <CollapsedMenuItem key={item.id} {...item}>
          {item.node}
        </CollapsedMenuItem>
      ))}
    </BasicMenu>
  )
}

export const CollapsibleBreadcrumbs = <T extends object>({
  className,
  children,
  'data-testid': dataTestId,
  menu,
  ...props
}: CollapsibleBreadcrumbsProps<T>) => {
  const breadcrumbItems: ReactNode[] = []
  const [visibleItems, setVisibleItems] = useState<ReactNode[]>([])
  const [collapsedItems, setCollapsedItems] = useState<ReactNode[]>([])
  const containerRef = useRef<HTMLDivElement>(null)
  const hiddenRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const updateVisibleItems = () => {
      const MENU_WIDTH = 20

      if (!containerRef.current || !hiddenRef.current) return

      // temporarily show hiddenRef?.current?
      hiddenRef.current.style.display = 'block'
      const listItems = hiddenRef.current.querySelectorAll('li')

      listItems.forEach((item, _index) => {
        //unhide all items
        item.removeAttribute('style')
      })

      const containerWidth = containerRef.current.offsetWidth
      //hide the last element child of the hiddenRef, the hiddenMenuCrumb
      const hiddenMenuCrumb = listItems[listItems.length - 1]

      hiddenMenuCrumb.style.display = 'none'
      let hiddenWidth = hiddenRef.current.scrollWidth

      if (hiddenWidth <= containerWidth) {
        setVisibleItems(breadcrumbItems)
        setCollapsedItems([])
      } else {
        hiddenMenuCrumb.removeAttribute('style')
        const firstItem = breadcrumbItems[0]
        const lastItem =
          breadcrumbItems.length > 1
            ? breadcrumbItems[breadcrumbItems.length - 1]
            : null

        const itemsToShow = breadcrumbItems.slice(1, -1)
        const itemsToCollapse: ReactNode[] = []

        // keep removing items from the end of the array until it fits
        while (
          containerWidth - MENU_WIDTH < hiddenWidth &&
          itemsToShow.length > 0
        ) {
          //return the FIRST item in the array
          // and remove it from the array
          const nextItem = itemsToShow.shift()
          if (nextItem) {
            itemsToCollapse.push(nextItem)

            //actually hide the item by setting display to none
            // look for it in the dom by index
            const index = breadcrumbItems.indexOf(nextItem)
            const itemToHide =
              listItems.length > index ? listItems[index] : null
            if (itemToHide) {
              //hide the item
              itemToHide.style.display = 'none'
              hiddenWidth = hiddenRef.current.scrollWidth
            }
          }
        }

        itemsToShow.unshift(firstItem)
        itemsToShow.push(lastItem)
        setVisibleItems(itemsToShow)
        setCollapsedItems(itemsToCollapse)
      }

      // hide the hiddenRef
      hiddenRef.current.style.display = 'none'
    }

    const resizeObserver = new ResizeObserver(updateVisibleItems)

    if (containerRef.current) {
      resizeObserver.observe(containerRef.current)
    }

    return () => {
      resizeObserver.disconnect()
    }
  }, [children])

  Children.forEach(children, child => {
    if (isValidElement(child)) {
      breadcrumbItems.push(child)
    }
  })

  if (!children) return null

  return (
    <div
      data-testid={BreadcrumbsSelectors.collapsible.container}
      ref={containerRef}
      className={cn('relative', className)}
    >
      <Breadcrumbs {...props} data-testid={dataTestId}>
        {visibleItems[0]}
        {collapsedItems.length > 0 && (
          <BreadcrumbItem>
            <CollapsedItemsMenu items={collapsedItems} {...menu} />
            <BreadcrumbSeparator />
          </BreadcrumbItem>
        )}
        {visibleItems.length > 1
          ? renderReactNodeArray(visibleItems.slice(1))
          : null}
      </Breadcrumbs>

      {/* Hidden Breadcrumbs for measuring overflow */}
      <div
        ref={hiddenRef}
        aria-hidden="true"
        role="presentation"
        style={{
          display: 'none', // for accessibility reasons, actually hidden by default, since this is just a measuring tool
          outline: '2px dashed red',
          transform: 'translateY(100%)',
          position: 'absolute',
          whiteSpace: 'nowrap',
          overflow: 'hidden',
          top: 0,
          left: 0
        }}
      >
        <Breadcrumbs className="flex-nowrap" testId="" testIdKey="" {...props}>
          {breadcrumbItems.map((item, index) =>
            isValidElement(item)
              ? cloneElement(item as React.ReactElement<any>, {
                  ...(item.props || {}),
                  'data-testid': '',
                  'data-testid-key': '',
                  key:
                    (item as React.ReactElement).key ??
                    `breadcrumb-item-${index}`
                })
              : item
          )}
          <BreadcrumbItem>
            <CollapsedItemsMenu items={[breadcrumbItems[0]]} {...menu} />
            <BreadcrumbSeparator />
          </BreadcrumbItem>
        </Breadcrumbs>
      </div>
    </div>
  )
}
