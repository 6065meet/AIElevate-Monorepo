import type { AnchorHTMLAttributes, PropsWithChildren } from 'react'

/**
 * Inline link that inherits font styling from its parent and uses the
 * design system's primary color. Wraps a plain <a> tag.
 */
export function OnboardingLink({
  href,
  children,
  ...props
}: PropsWithChildren<
  AnchorHTMLAttributes<HTMLAnchorElement>
>): React.ReactElement {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="text-primary underline"
      {...props}
    >
      {children}
    </a>
  )
}
