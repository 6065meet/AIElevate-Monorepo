import { app } from '../../app'
import { postDailyDigest } from '../../services/dailyDigest'
import RESTService from '../../services/RESTService'
import type { DailyDigest } from '../../types/dailyDigest'

jest.mock('../../app', () => ({
  app: {
    client: {
      chat: {
        postMessage: jest.fn()
      }
    }
  }
}))

jest.mock('../../services/RESTService')

describe('postDailyDigest', () => {
  const mockChannelId = 'mockChannelId'
  const mockToken = 'mockToken'
  const mockText = 'Daily Digest'
  const mockedDailyDigest: DailyDigest = {
    revenue_kpis: {
      cost_to_collection: 11,
      revenue_collection_rate: 22,
      accounts_receivable: 33
    },
    claim_statistics: {
      denied_claims: 44,
      denied_claims_fixed: 55,
      denied_claims_resubmitted: 66
    },
    platform_performance: {
      ai_predictions: 77,
      common_mistakes_detected: 88
    }
  }
  let mockGetDailyDigest: jest.SpyInstance

  beforeEach(() => {
    mockGetDailyDigest = jest.spyOn(RESTService.prototype, 'getDailyDigest')
  })
  afterEach(() => {
    jest.clearAllMocks()
  })

  it('should post a daily digest message to the specified Slack channel', async () => {
    mockGetDailyDigest.mockResolvedValueOnce(mockedDailyDigest)
    const currentDate = new Date()
    const expectedBlocks = [
      {
        type: 'header',
        text: {
          type: 'plain_text',
          text: 'Daily Digest',
          emoji: true
        }
      },
      {
        type: 'context',
        elements: [
          {
            type: 'plain_text',
            text: `${currentDate.toLocaleString()}`,
            emoji: true
          }
        ]
      },
      {
        type: 'divider'
      },
      {
        type: 'rich_text',
        elements: [
          {
            type: 'rich_text_section',
            elements: [
              {
                type: 'text',
                text: 'Here is your report (last 24 hours):\n'
              }
            ]
          },
          {
            type: 'rich_text_section',
            elements: [
              {
                type: 'text',
                text: 'Revenue KPIs:\n'
              }
            ]
          },
          {
            type: 'rich_text_list',
            style: 'bullet',
            indent: 0,
            elements: [
              {
                type: 'rich_text_section',
                elements: [
                  {
                    type: 'text',
                    text: `Cost to collection: ${mockedDailyDigest.revenue_kpis.cost_to_collection}`
                  }
                ]
              },
              {
                type: 'rich_text_section',
                elements: [
                  {
                    type: 'text',
                    text: `Revenue collection rate: ${mockedDailyDigest.revenue_kpis.revenue_collection_rate}`
                  }
                ]
              },
              {
                type: 'rich_text_section',
                elements: [
                  {
                    type: 'text',
                    text: `Accounts receivable: ${mockedDailyDigest.revenue_kpis.accounts_receivable}`
                  }
                ]
              }
            ]
          },
          {
            type: 'rich_text_section',
            elements: [
              {
                type: 'text',
                text: 'Claim Statistics:\n'
              }
            ]
          },
          {
            type: 'rich_text_list',
            style: 'bullet',
            indent: 0,
            elements: [
              {
                type: 'rich_text_section',
                elements: [
                  {
                    type: 'text',
                    text: `Denied Claims: ${mockedDailyDigest.claim_statistics.denied_claims}`
                  }
                ]
              },
              {
                type: 'rich_text_section',
                elements: [
                  {
                    type: 'text',
                    text: `Denied Claims Fixed: ${mockedDailyDigest.claim_statistics.denied_claims_fixed}`
                  }
                ]
              },
              {
                type: 'rich_text_section',
                elements: [
                  {
                    type: 'text',
                    text: `Denied Claims Resubmitted: ${mockedDailyDigest.claim_statistics.denied_claims_resubmitted}`
                  }
                ]
              }
            ]
          },
          {
            type: 'rich_text_section',
            elements: [
              {
                type: 'text',
                text: 'Platform Performance:\n'
              }
            ]
          },
          {
            type: 'rich_text_list',
            style: 'bullet',
            indent: 0,
            elements: [
              {
                type: 'rich_text_section',
                elements: [
                  {
                    type: 'text',
                    text: `AI Predictions: ${mockedDailyDigest.platform_performance.ai_predictions}`
                  }
                ]
              },
              {
                type: 'rich_text_section',
                elements: [
                  {
                    type: 'text',
                    text: `Common Mistakes Detected: ${mockedDailyDigest.platform_performance.common_mistakes_detected}`
                  }
                ]
              }
            ]
          }
        ]
      },

      {
        type: 'actions',
        elements: [
          {
            type: 'button',
            text: {
              type: 'plain_text',
              text: 'Details'
            },
            value: 'click_me_123',
            action_id: 'actionId-0'
          }
        ]
      }
    ]

    await postDailyDigest(mockChannelId, mockToken)

    expect(app.client.chat.postMessage).toHaveBeenCalledWith({
      channel: mockChannelId,
      token: mockToken,
      text: mockText,
      blocks: expectedBlocks
    })
  })

  it('should throw an error when postMessage fails', async () => {
    mockGetDailyDigest.mockResolvedValueOnce(mockedDailyDigest)
    const mockError = new Error('Failed to post message')
    ;(app.client.chat.postMessage as jest.Mock).mockRejectedValueOnce(mockError)

    await expect(postDailyDigest(mockChannelId, mockToken)).rejects.toThrow(
      'Failed to post message'
    )

    expect(app.client.chat.postMessage).toHaveBeenCalledWith({
      channel: mockChannelId,
      token: mockToken,
      text: mockText,
      blocks: expect.any(Array) // We don't need to validate the entire block structure here
    })
  })
})
