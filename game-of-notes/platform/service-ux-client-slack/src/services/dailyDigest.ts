import { app } from '../app'
import type { DailyDigest } from '../types/dailyDigest'
import RESTService from './RESTService'

const restService = new RESTService()

export const postDailyDigest = async (channelId: string, token: string) => {
  const dailyDigest: DailyDigest = await getDailyDigest()
  try {
    const currentDate = new Date()
    const _result = await app.client.chat.postMessage({
      channel: channelId,
      token: token,
      text: 'Daily Digest',
      blocks: [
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
                      text: `Cost to collection: ${dailyDigest.revenue_kpis.cost_to_collection}`
                    }
                  ]
                },
                {
                  type: 'rich_text_section',
                  elements: [
                    {
                      type: 'text',
                      text: `Revenue collection rate: ${dailyDigest.revenue_kpis.revenue_collection_rate}`
                    }
                  ]
                },
                {
                  type: 'rich_text_section',
                  elements: [
                    {
                      type: 'text',
                      text: `Accounts receivable: ${dailyDigest.revenue_kpis.accounts_receivable}`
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
                      text: `Denied Claims: ${dailyDigest.claim_statistics.denied_claims}`
                    }
                  ]
                },
                {
                  type: 'rich_text_section',
                  elements: [
                    {
                      type: 'text',
                      text: `Denied Claims Fixed: ${dailyDigest.claim_statistics.denied_claims_fixed}`
                    }
                  ]
                },
                {
                  type: 'rich_text_section',
                  elements: [
                    {
                      type: 'text',
                      text: `Denied Claims Resubmitted: ${dailyDigest.claim_statistics.denied_claims_resubmitted}`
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
                      text: `AI Predictions: ${dailyDigest.platform_performance.ai_predictions}`
                    }
                  ]
                },
                {
                  type: 'rich_text_section',
                  elements: [
                    {
                      type: 'text',
                      text: `Common Mistakes Detected: ${dailyDigest.platform_performance.common_mistakes_detected}`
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
    })
  } catch (error) {
    throw new Error(String(error))
  }
}

const getDailyDigest = async (): Promise<DailyDigest> => {
  const dailyDigest = await restService.getDailyDigest()
  return dailyDigest
}
