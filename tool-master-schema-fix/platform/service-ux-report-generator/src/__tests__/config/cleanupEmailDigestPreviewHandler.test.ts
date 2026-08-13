import { createCleanupEmailDigestPreviewHandler } from '@/src/config/cronJobs/cleanupEmailDigestPreviewHandler'
import { createTestEnvironment } from '@/src/environment/createTestEnvironment'

describe('createCleanupEmailDigestPreviewHandler', () => {
  const testEnvironment = createTestEnvironment()

  beforeEach(() => {
    testEnvironment.mockClear()
    vi.clearAllMocks()
  })

  it('queries inactive preview schedulers using preview flag', async () => {
    testEnvironment.spies.dataService
      .spyFor('searchRawDocuments')
      .mockResolvedValueOnce({
        hits: {
          total: { value: 1, relation: 'eq' },
          hits: [
            {
              _index: testEnvironment.appConfigEntity.getEsIndex(
                'email_digest_schedulers'
              ),
              _id: 'preview-scheduler-1',
              _score: 1,
              _source: { id: 'preview-scheduler-1', preview: true },
              sort: ['preview-scheduler-1']
            }
          ]
        }
      })
      .mockResolvedValueOnce({
        hits: {
          total: { value: 0, relation: 'eq' },
          hits: []
        }
      })

    testEnvironment.spies.dataService
      .spyFor('deleteDocument')
      .mockResolvedValue({ message: 'deleted' })

    const handler = createCleanupEmailDigestPreviewHandler(testEnvironment)

    await handler()

    expect(
      testEnvironment.spies.dataService.spyFor('searchRawDocuments')
    ).toHaveBeenCalledWith(
      testEnvironment.appConfigEntity.getEsIndex('email_digest_schedulers'),
      expect.objectContaining({
        query: {
          bool: {
            filter: expect.arrayContaining([
              { term: { status: 'inactive' } },
              {
                bool: expect.objectContaining({
                  should: expect.arrayContaining([
                    { term: { preview: true } },
                    { term: { preview: 'true' } },
                    { prefix: { description: 'PREVIEW - ' } },
                    { prefix: { email_title: 'PREVIEW - ' } }
                  ]),
                  minimum_should_match: 1
                })
              }
            ])
          }
        }
      })
    )
    expect(
      testEnvironment.spies.dataService.spyFor('deleteDocument')
    ).toHaveBeenCalledWith(
      testEnvironment.appConfigEntity.getEsIndex('email_digest_schedulers'),
      'preview-scheduler-1'
    )
  })
})
