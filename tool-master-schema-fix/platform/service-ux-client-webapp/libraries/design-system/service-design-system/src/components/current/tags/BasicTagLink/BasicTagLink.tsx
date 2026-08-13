import { ExternalLinkIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { ExternalLink } from '@/service-design-system/components/current/links/ExternalLink/ExternalLink'
import { Link } from '@/service-design-system/components/current/links/Link/Link'
import {
  BasicTag,
  type BasicTagShape,
  type BasicTagSize,
  type BasicTagVariant
} from '@/service-design-system/components/current/tags/BasicTag/BasicTag'

export interface BasicTagLinkProps {
  /** Destination URL the tag links to. */
  href: string
  /**
   * External link: opens in a new tab (`target="_blank"` + safe `rel`) and
   * renders a trailing external-link icon inside the tag. When false (default),
   * uses the in-app `Link`.
   */
  isExternal?: boolean
  /** Tag contents (e.g. the label text). */
  children: ReactNode
  /** Tag colour variant. */
  variant?: BasicTagVariant
  /** Tag shape. */
  shape?: BasicTagShape
  /** Tag size. */
  size?: BasicTagSize
  /** Leading content rendered inside the tag, before the children. */
  leading?: ReactNode
  /** Accessible name for the link. Defaults to the tag's text content. */
  'aria-label'?: string
}

/**
 * A `BasicTag` that is itself a link — the whole tag is clickable, and for
 * external links the external-link icon is placed *inside* the tag (via its
 * trailing slot) rather than floating beside it.
 *
 * The wrapping `ExternalLink`/`Link` owns interactivity, so the tag itself is
 * static; the link signals it is clickable with a pointer cursor and a hover
 * fade. Switches between `ExternalLink` (new tab) and the in-app `Link` via
 * `isExternal`.
 */
export function BasicTagLink({
  href,
  isExternal = false,
  children,
  variant,
  shape,
  size,
  leading,
  'aria-label': ariaLabel
}: BasicTagLinkProps) {
  const tag = (
    <BasicTag
      isInteractive={false}
      variant={variant}
      shape={shape}
      size={size}
      leading={leading}
      trailing={
        isExternal ? (
          <ExternalLinkIcon aria-hidden className="size-3" />
        ) : undefined
      }
    >
      {children}
    </BasicTag>
  )

  const linkClassName =
    'inline-flex cursor-pointer rounded-md transition-opacity data-[hovered]:opacity-80'

  return isExternal ? (
    <ExternalLink
      href={href}
      variant="unstyled"
      iconAfter={null}
      aria-label={ariaLabel}
      className={linkClassName}
    >
      {tag}
    </ExternalLink>
  ) : (
    <Link
      href={href}
      variant="unstyled"
      aria-label={ariaLabel}
      className={linkClassName}
    >
      {tag}
    </Link>
  )
}
