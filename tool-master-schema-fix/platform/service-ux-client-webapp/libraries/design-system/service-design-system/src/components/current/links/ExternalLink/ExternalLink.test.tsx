import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { ExternalLink } from './ExternalLink'

describe('ExternalLink', () => {
  it('strips anchor-only attributes when rendered as a disabled button', () => {
    const html = renderToStaticMarkup(
      <ExternalLink
        href="https://www.example.com"
        label="Disabled External Link"
        isDisabled
        download="file.txt"
        ping="/track"
        referrerPolicy="no-referrer"
        hrefLang="en"
      />
    ).toLowerCase()

    expect(html).toContain('<button')
    expect(html).not.toContain('download=')
    expect(html).not.toContain('ping=')
    expect(html).not.toContain('referrerpolicy=')
    expect(html).not.toContain('hreflang=')
  })

  it('resolves data-testid-key from props in the enabled link path', () => {
    const html = renderToStaticMarkup(
      <ExternalLink
        href="https://www.example.com"
        label="Enabled External Link"
        id="external-link-id"
      />
    )

    expect(html).toContain('data-testid-key="external-link-id"')
  })
})
