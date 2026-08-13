import { describe, expect, it } from 'vitest'
import {
  applyEmailDigestReportPrintSearchParams,
  EmailDigestReportPrintRenderModes,
  resolveEmailDigestReportRenderMode
} from './emailDigestReportRenderMode'

describe('emailDigestReportRenderMode', () => {
  describe('resolveEmailDigestReportRenderMode', () => {
    it('treats bare print mode as capture mode for backward compatibility', () => {
      const renderMode = resolveEmailDigestReportRenderMode({
        isPrintMode: true,
        isPrintMedia: false
      })

      expect(renderMode).toBe(EmailDigestReportPrintRenderModes.capture)
    })

    it('prefers pdf mode when print media is active', () => {
      const renderMode = resolveEmailDigestReportRenderMode({
        isPrintMode: true,
        isPrintMedia: true,
        renderMode: EmailDigestReportPrintRenderModes.capture
      })

      expect(renderMode).toBe(EmailDigestReportPrintRenderModes.pdf)
    })
  })

  describe('applyEmailDigestReportPrintSearchParams', () => {
    it('adds print and renderMode params to the export URL', () => {
      const url = new URL(
        'https://example.com/public/email-digest-report/report-1'
      )

      applyEmailDigestReportPrintSearchParams(
        url,
        EmailDigestReportPrintRenderModes.pdf
      )

      expect(url.searchParams.get('print')).toBe('true')
      expect(url.searchParams.get('renderMode')).toBe(
        EmailDigestReportPrintRenderModes.pdf
      )
    })
  })
})
