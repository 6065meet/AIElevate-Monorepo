import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { NotFoundError } from '@/library-common-resources/errors/exceptions'
import { createTestEnvironment } from '@/src/environment/createTestEnvironment'
import { computeReportClipBounds } from '@/src/services/EmailDigestImageService'

describe('EmailDigestImageService', () => {
  let tempDir: string
  let testEnvironment: ReturnType<typeof createTestEnvironment>
  let service: ReturnType<
    typeof createTestEnvironment
  >['emailDigestImageService']

  beforeEach(async () => {
    tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'email-digest-image-'))
    testEnvironment = createTestEnvironment()
    testEnvironment.appConfig.reportImage.outputDir = tempDir
    service = testEnvironment.emailDigestImageService
    testEnvironment.mockClear()
    jest.clearAllMocks()
  })

  afterEach(async () => {
    await fs.rm(tempDir, { recursive: true, force: true })
  })

  describe('readReportImage', () => {
    it('success: returns buffer for a valid reportId', async () => {
      const filePath = path.join(tempDir, 'report-abc.png')
      const fakeBuffer = Buffer.from('fake-image-data')
      await fs.writeFile(filePath, fakeBuffer)

      const result = await service.readReportImage('report-abc')

      expect(result).toEqual(fakeBuffer)
    })

    it('error: throws NotFoundError when file does not exist', async () => {
      await expect(service.readReportImage('missing-report')).rejects.toThrow(
        NotFoundError
      )

      await expect(service.readReportImage('missing-report')).rejects.toThrow(
        'Report image not found for reportId: missing-report'
      )
    })

    it('error: throws NotFoundError for path traversal reportId', async () => {
      await expect(service.readReportImage('../../etc/passwd')).rejects.toThrow(
        NotFoundError
      )
    })

    it('error: throws NotFoundError when reportId is an absolute path', async () => {
      await expect(service.readReportImage('/tmp/evil')).rejects.toThrow(
        NotFoundError
      )
    })

    it('error: rethrows non-ENOENT OS errors without wrapping', async () => {
      await fs.mkdir(path.join(tempDir, 'report-dir.png'))

      await expect(service.readReportImage('report-dir')).rejects.not.toThrow(
        NotFoundError
      )
    })
  })

  describe('computeReportClipBounds', () => {
    it('success: computes union bounds from multiple sections', () => {
      const sections: DOMRect[] = [
        {
          left: 10,
          top: 20,
          right: 100,
          bottom: 50,
          width: 90,
          height: 30,
          x: 10,
          y: 20,
          toJSON: () => ({})
        },
        {
          left: 10,
          top: 50,
          right: 100,
          bottom: 150,
          width: 90,
          height: 100,
          x: 10,
          y: 50,
          toJSON: () => ({})
        },
        {
          left: 10,
          top: 150,
          right: 100,
          bottom: 200,
          width: 90,
          height: 50,
          x: 10,
          y: 150,
          toJSON: () => ({})
        }
      ]

      const bounds = computeReportClipBounds(sections, {
        scrollX: 0,
        scrollY: 0
      })

      expect(bounds).toEqual({
        x: 10,
        y: 20,
        width: 90,
        height: 180
      })
    })

    it('success: accounts for window scroll offset', () => {
      const sections: DOMRect[] = [
        {
          left: 10,
          top: 20,
          right: 100,
          bottom: 200,
          width: 90,
          height: 180,
          x: 10,
          y: 20,
          toJSON: () => ({})
        }
      ]

      const bounds = computeReportClipBounds(sections, {
        scrollX: 100,
        scrollY: 50
      })

      expect(bounds).toEqual({
        x: 110,
        y: 70,
        width: 90,
        height: 180
      })
    })

    it('error: throws when no sections provided', () => {
      expect(() =>
        computeReportClipBounds([], { scrollX: 0, scrollY: 0 }, [])
      ).toThrow('Unable to find required report capture sections: ')
    })

    it('error: includes selector labels in error message', () => {
      expect(() =>
        computeReportClipBounds([], { scrollX: 0, scrollY: 0 }, [
          '[data-testid="header"]',
          '[data-testid="content"]',
          '[data-testid="footer"]'
        ])
      ).toThrow(
        'Unable to find required report capture sections: [data-testid="header"], [data-testid="content"], [data-testid="footer"]'
      )
    })

    it('success: clamps negative coordinates to zero', () => {
      const sections: DOMRect[] = [
        {
          left: -50,
          top: -30,
          right: 50,
          bottom: 100,
          width: 100,
          height: 130,
          x: -50,
          y: -30,
          toJSON: () => ({})
        }
      ]

      const bounds = computeReportClipBounds(sections, {
        scrollX: 0,
        scrollY: 0
      })

      expect(bounds).toEqual({
        x: 0,
        y: 0,
        width: 100,
        height: 130
      })
    })

    it('success: rounds coordinates correctly for fractional values', () => {
      const sections: DOMRect[] = [
        {
          left: 10.4,
          top: 20.6,
          right: 100.7,
          bottom: 200.3,
          width: 90.3,
          height: 179.7,
          x: 10.4,
          y: 20.6,
          toJSON: () => ({})
        }
      ]

      const bounds = computeReportClipBounds(sections, {
        scrollX: 0,
        scrollY: 0
      })

      expect(bounds).toEqual({
        x: 10,
        y: 20,
        width: 91,
        height: 180
      })
    })
  })
})
