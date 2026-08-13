import type { Request } from 'express'
import type { FeedbackDomain } from '@/library-common-resources/validators/domains/Feedback'
import type { UserDomain } from '@/library-common-resources/validators/domains/User'
import { BaseEnvironment } from '@/src/environment/BaseEnvironment'
import { normalizeClientIp } from '@/src/lib/normalizeClientIp'

const CLIENT_HINT_HEADER_NAMES = [
  'sec-ch-ua',
  'sec-ch-ua-mobile',
  'sec-ch-ua-platform',
  'sec-ch-ua-platform-version'
] as const

type ClientHintHeaderName = (typeof CLIENT_HINT_HEADER_NAMES)[number]

interface FeedbackRequestHeaders {
  userAgent?: string
  acceptLanguage?: string
  referer?: string
  clientHints: Partial<Record<ClientHintHeaderName, string>>
}

interface FeedbackLogClientContext {
  submitted?: FeedbackDomain.FeedbackClientContext
  headers: FeedbackRequestHeaders
  ip: string
}

interface FeedbackLogMetadata {
  feedbackType: FeedbackDomain.FeedbackType
  feature: FeedbackDomain.FeedbackFeature
  target: FeedbackDomain.FeedbackTarget
  organizationIds?: string[]
  metadata: FeedbackDomain.FeedbackMetadata
  comment?: string
  client: FeedbackLogClientContext
  receivedAt: string
}

/**
 * Reads a single string header value. Express types headers as
 * `string | string[] | undefined`; arrays are conservatively dropped so
 * downstream consumers always see a string or undefined.
 */
function readSingleHeader(req: Request, name: string): string | undefined {
  const value = req.headers[name]
  if (typeof value === 'string') {
    return value
  }
  return undefined
}

function collectClientHints(
  req: Request
): Partial<Record<ClientHintHeaderName, string>> {
  const hints: Partial<Record<ClientHintHeaderName, string>> = {}
  for (const headerName of CLIENT_HINT_HEADER_NAMES) {
    const value = readSingleHeader(req, headerName)
    if (value !== undefined) {
      hints[headerName] = value
    }
  }
  return hints
}

/**
 * Handles the feedback endpoint.
 *
 * For now this is a log-only sink — no Elasticsearch index is written. The
 * structured payload is shaped so a future indexer can ingest it without
 * any schema changes.
 */
export class FeedbackController extends BaseEnvironment {
  /**
   * Logs a single feedback event and returns the success message.
   */
  async submitFeedback(
    body: FeedbackDomain.FeedbackCreateRequest,
    req: Request,
    userContext: UserDomain.UserContext
  ): Promise<FeedbackDomain.FeedbackCreateResponse> {
    const trimmedComment = body.comment?.trim()

    const headers: FeedbackRequestHeaders = {
      userAgent: readSingleHeader(req, 'user-agent'),
      acceptLanguage: readSingleHeader(req, 'accept-language'),
      referer: readSingleHeader(req, 'referer'),
      clientHints: collectClientHints(req)
    }

    const logMetadata: FeedbackLogMetadata = {
      feedbackType: body.feedbackType,
      feature: body.feature,
      target: body.target,
      organizationIds: body.organizationIds,
      metadata: body.metadata,
      comment:
        trimmedComment && trimmedComment.length > 0
          ? trimmedComment
          : undefined,
      client: {
        submitted: body.client,
        headers,
        ip: normalizeClientIp(req.ip)
      },
      receivedAt: new Date().toISOString()
    }

    this.logger.info({
      message: 'Feedback submitted',
      requestId: userContext.requestId,
      userId: userContext.userId,
      metadata: logMetadata
    })

    return { status: 'success' }
  }
}
