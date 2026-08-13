import fs from 'node:fs/promises'
import path from 'node:path'
import puppeteer from 'puppeteer'
import { EMAIL_DIGEST_REPORT_READY_SELECTOR } from '@/library-common-resources/constants'
import { NotFoundError } from '@/library-common-resources/errors/exceptions'
import { TestSelectors } from '@/library-common-resources/testing'
import type { EmailDigestDomain } from '@/library-common-resources/validators/domains/EmailDigest'
import { BaseEnvironment } from '@/src/environment/BaseEnvironment'
import { buildEmailDigestReportUrl } from '@/src/lib/helpers/buildEmailDigestReportUrl'

const EMAIL_DIGEST_REPORT_ERROR_SELECTOR = `[data-testid="${TestSelectors.webapp.EmailDigestReportRouteSelectors.state.error}"]`
const EMAIL_DIGEST_REPORT_CAPTURE_SECTION_SELECTORS = [
  `[data-testid="${TestSelectors.webapp.EmailDigestReportRouteSelectors.header.container}"]`,
  `[data-testid="${TestSelectors.webapp.EmailDigestReportRouteSelectors.content.container}"]`,
  `[data-testid="${TestSelectors.webapp.EmailDigestReportRouteSelectors.footer.container}"]`
] as const
const REPORT_IMAGE_WIDTH = 1280
const INITIAL_VIEWPORT_HEIGHT = 900

interface ClipBounds {
  x: number
  y: number
  width: number
  height: number
}

/**
 * Computes screenshot clip bounds from section bounding rectangles.
 * Fails fast if any required selector is missing.
 *
 * @param sectionRects - Bounding rectangles for content sections, must include all expected sections
 * @param scrollOffsets - Optional {scrollX, scrollY} offsets; defaults to {0, 0}
 * @param selectorLabels - Descriptive labels for error reporting
 * @returns Clip bounds encompassing all sections
 * @throws Error if sectionRects is empty or misses required sections
 */
export function computeReportClipBounds(
  sectionRects: DOMRect[],
  scrollOffsets: { scrollX: number; scrollY: number } = {
    scrollX: 0,
    scrollY: 0
  },
  selectorLabels?: string[]
): ClipBounds {
  if (sectionRects.length === 0) {
    const labels = selectorLabels?.join(', ') || 'report sections'
    throw new Error(
      `Unable to find required report capture sections: ${labels}`
    )
  }

  const minLeft = Math.min(...sectionRects.map(rect => rect.left))
  const minTop = Math.min(...sectionRects.map(rect => rect.top))
  const maxRight = Math.max(...sectionRects.map(rect => rect.right))
  const maxBottom = Math.max(...sectionRects.map(rect => rect.bottom))

  return {
    x: Math.max(0, Math.floor(minLeft + scrollOffsets.scrollX)),
    y: Math.max(0, Math.floor(minTop + scrollOffsets.scrollY)),
    width: Math.ceil(maxRight - minLeft),
    height: Math.ceil(maxBottom - minTop)
  }
}

/**
 * Generates and reads rendered email digest report images.
 */
export class EmailDigestImageService extends BaseEnvironment {
  /**
   * Public API Methods
   */

  /**
   * Reads a rendered PNG image from disk for a given report ID.
   */
  async readReportImage(reportId: string): Promise<Buffer> {
    const outputDir = this.appConfig.reportImage.outputDir
    const imagePath = path.join(outputDir, `${reportId}.png`)

    // Defense-in-depth: reject paths that escape the output directory after resolution.
    if (
      !path.resolve(imagePath).startsWith(path.resolve(outputDir) + path.sep)
    ) {
      throw new NotFoundError(
        `Report image not found for reportId: ${reportId}`
      )
    }

    return fs.readFile(imagePath).catch((error: NodeJS.ErrnoException) => {
      if (error.code === 'ENOENT') {
        throw new NotFoundError(
          `Report image not found for reportId: ${reportId}`
        )
      }
      throw error
    })
  }

  /**
   * Captures a screenshot of the report page and returns stored image metadata.
   */
  async generateReportImage(
    params: EmailDigestDomain.EmailDigestImageGenerateParams
  ): Promise<EmailDigestDomain.EmailDigestImageGenerateResult> {
    const outputDir = this.appConfig.reportImage.outputDir
    await fs.mkdir(outputDir, { recursive: true })

    const fileName = `${params.reportId}.png`
    const absolutePath = path.join(outputDir, fileName)
    const targetUrl = buildEmailDigestReportUrl(
      this.appConfig.clientWebappBaseUrl,
      params.reportId,
      params.token
    )

    const browser = await puppeteer.launch({
      headless: this.appConfig.headless,
      acceptInsecureCerts: true,
      args: [
        '--no-sandbox',
        '--disable-gpu',
        '--disable-setuid-sandbox',
        '--disable-web-security'
      ]
    })

    try {
      const page = await browser.newPage()
      await page.setViewport({
        width: REPORT_IMAGE_WIDTH,
        height: INITIAL_VIEWPORT_HEIGHT
      })
      // Use networkidle2 (≤2 active connections) instead of networkidle0 so that
      // background API calls in the webapp don't prevent the page from settling.
      // The 60-second timeout gives time for the React app to hydrate fully.
      await page.goto(targetUrl, { waitUntil: 'networkidle2', timeout: 60_000 })
      const renderedState = await Promise.race([
        page
          .waitForSelector(EMAIL_DIGEST_REPORT_READY_SELECTOR, {
            timeout: 30_000
          })
          .then(() => 'ready' as const),
        page
          .waitForSelector(EMAIL_DIGEST_REPORT_ERROR_SELECTOR, {
            timeout: 30_000
          })
          .then(() => 'error' as const)
      ])

      if (renderedState === 'error') {
        const pageErrorText = await page
          .$eval('[role="alert"]', el => el.textContent?.trim() ?? '')
          .catch(() => '')

        throw new Error(
          `Email digest report rendered an error state before screenshot capture${pageErrorText ? `: ${pageErrorText}` : ''}`
        )
      }

      const captureClip = await page.evaluate(
        sectionSelectors => {
          const sectionElements = sectionSelectors.map(selector =>
            document.querySelector(selector)
          )

          // Fail fast if any required selector is missing
          const missingSelectors: string[] = []
          sectionElements.forEach((element, i) => {
            if (element === null) {
              missingSelectors.push(sectionSelectors[i] ?? `selector[${i}]`)
            }
          })

          if (missingSelectors.length > 0) {
            throw new Error(
              `Unable to find required report capture sections. Missing: ${missingSelectors.join(', ')}`
            )
          }

          const sectionRects = sectionElements.map(element =>
            (element as Element).getBoundingClientRect()
          )

          const minLeft = Math.min(...sectionRects.map(rect => rect.left))
          const minTop = Math.min(...sectionRects.map(rect => rect.top))
          const maxRight = Math.max(...sectionRects.map(rect => rect.right))
          const maxBottom = Math.max(...sectionRects.map(rect => rect.bottom))

          return {
            x: Math.max(0, Math.floor(minLeft + window.scrollX)),
            y: Math.max(0, Math.floor(minTop + window.scrollY)),
            width: Math.ceil(maxRight - minLeft),
            height: Math.ceil(maxBottom - minTop)
          }
        },
        [...EMAIL_DIGEST_REPORT_CAPTURE_SECTION_SELECTORS]
      )

      await page.screenshot({
        path: absolutePath,
        type: 'png',
        clip: captureClip,
        captureBeyondViewport: true
      })

      const stat = await fs.stat(absolutePath)
      return {
        imagePath: absolutePath,
        imageSize: stat.size,
        imageWidth: captureClip.width,
        imageHeight: captureClip.height
      }
    } finally {
      await browser.close()
    }
  }
}
