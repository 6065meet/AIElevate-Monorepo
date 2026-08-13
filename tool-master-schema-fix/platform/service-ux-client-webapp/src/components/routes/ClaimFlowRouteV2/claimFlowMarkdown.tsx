import type { ReactNode } from 'react'
import type { Components } from 'react-markdown'
import { List, Paragraph } from '@/service-design-system'

type ClaimFlowMarkdownParagraphVariant = 'body' | 'sub-text'
type ClaimFlowMarkdownParagraphTone = 'foreground' | 'default'

type MarkdownChildrenProps = {
  children?: ReactNode
}

export const CLAIM_FLOW_MARKDOWN_ALLOWED_ELEMENTS = [
  'p',
  'strong',
  'ul',
  'ol',
  'li',
  'br'
] as const

export const CLAIM_FLOW_MARKDOWN_UNWRAP_DISALLOWED = true

/**
 * Creates the constrained markdown renderer set used by Claim Flow v2 text cards.
 * `paragraphTone` defaults to 'foreground' to match the existing card styles.
 */
export function createClaimFlowMarkdownComponents(
  paragraphVariant: ClaimFlowMarkdownParagraphVariant,
  paragraphTone: ClaimFlowMarkdownParagraphTone = 'foreground'
): Components {
  return {
    p: ({ children }: MarkdownChildrenProps) =>
      renderParagraph(children, paragraphVariant, paragraphTone),
    ul: ({ children }: MarkdownChildrenProps) => <List>{children}</List>,
    ol: ({ children }: MarkdownChildrenProps) => (
      <List kind="ordered">{children}</List>
    ),
    li: ({ children }: MarkdownChildrenProps) => (
      <Paragraph component="li" variant={paragraphVariant} tone={paragraphTone}>
        {children}
      </Paragraph>
    ),
    strong: ({ children }: MarkdownChildrenProps) => (
      <strong className="[font-size:inherit] [color:inherit] [line-height:inherit]">
        {children}
      </strong>
    )
  }
}

function renderParagraph(
  children: ReactNode,
  paragraphVariant: ClaimFlowMarkdownParagraphVariant,
  paragraphTone: ClaimFlowMarkdownParagraphTone
) {
  return (
    <Paragraph variant={paragraphVariant} tone={paragraphTone}>
      {children}
    </Paragraph>
  )
}
