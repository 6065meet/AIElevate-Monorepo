import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { Link } from './Link'

describe('Link', () => {
  it('strips anchor-only attributes when rendered as a disabled button', () => {
    const html = renderToStaticMarkup(
      <Link
        href="https://www.example.com"
        label="Disabled Link"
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
      <Link href="https://www.example.com" label="Enabled Link" id="link-id" />
    )

    expect(html).toContain('data-testid-key="link-id"')
  })
})
