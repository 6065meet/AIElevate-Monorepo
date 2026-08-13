import z from 'zod'
import { getEmailDigestPolicyChangeDescription } from '../../../utils/emailDigestPolicyChanges'
import { EmailDigestWidgetPayloadBaseSchema } from './entities'

const PolicyChangeTypeSchema = z.enum(['new', 'update'])

const toNonEmptyString = (value: unknown): string | undefined => {
  return typeof value === 'string' && value.trim().length > 0
    ? value.trim()
    : undefined
}

const toPolicyId = (...candidates: unknown[]): number | undefined => {
  for (const candidate of candidates) {
    if (typeof candidate === 'number' && Number.isInteger(candidate)) {
      return candidate
    }

    if (typeof candidate === 'string' && candidate.trim()) {
      const numericCandidate = candidate.trim().match(/\d+/)?.[0]

      if (!numericCandidate) {
        continue
      }

      const parsed = Number.parseInt(numericCandidate, 10)
      if (Number.isInteger(parsed)) {
        return parsed
      }
    }
  }

  return undefined
}

const PolicyChangeResponseItemSchema = z.object({
  type: PolicyChangeTypeSchema,
  name: z.string(),
  description: z.string(),
  policy_id: z.number(),
  payer_name: z.string().optional(),
  plan_name: z.string().optional(),
  date_effective: z.string().optional(),
  updated_at: z.string().optional(),
  file_url: z.string().optional()
})

const PolicyChangeResponseInputItemSchema = z
  .object({
    type: PolicyChangeTypeSchema,
    name: z.string().optional(),
    policy_name: z.string().optional(),
    title: z.string().optional(),
    description: z.string().optional(),
    summary: z.string().optional(),
    policy_id: z.union([z.number(), z.string()]).optional(),
    plan_policy_id: z.union([z.number(), z.string()]).optional(),
    id: z.union([z.number(), z.string()]).optional(),
    plan_name: z.string().optional(),
    payer_name: z.string().optional(),
    company_name: z.string().optional(),
    plan: z
      .union([
        z.string(),
        z.object({
          name: z.string().optional(),
          plan_name: z.string().optional(),
          payer_name: z.string().optional(),
          company_name: z.string().optional()
        })
      ])
      .optional(),
    date_effective: z.string().optional(),
    effective_date: z.string().optional(),
    date_active: z.string().optional(),
    updated_at: z.string().optional(),
    last_updated: z.string().optional(),
    modified_at: z.string().optional(),
    date_updated: z.string().optional(),
    file_url: z.string().optional(),
    policy_url: z.string().optional(),
    document_url: z.string().optional(),
    url: z.string().optional()
  })
  .transform(value => {
    const planRecord =
      value.plan && typeof value.plan === 'object' ? value.plan : undefined

    const planName =
      toNonEmptyString(value.plan_name) ??
      (typeof value.plan === 'string'
        ? toNonEmptyString(value.plan)
        : undefined) ??
      toNonEmptyString(planRecord?.name) ??
      toNonEmptyString(planRecord?.plan_name)

    const payerName =
      toNonEmptyString(value.payer_name) ??
      toNonEmptyString(value.company_name) ??
      toNonEmptyString(planRecord?.payer_name) ??
      toNonEmptyString(planRecord?.company_name)

    return PolicyChangeResponseItemSchema.parse({
      type: value.type,
      name:
        toNonEmptyString(value.name) ??
        toNonEmptyString(value.policy_name) ??
        toNonEmptyString(value.title),
      description: getEmailDigestPolicyChangeDescription({
        description: value.description,
        summary: value.summary,
        planName
      }),
      policy_id: toPolicyId(value.policy_id, value.plan_policy_id, value.id),
      ...(payerName ? { payer_name: payerName } : {}),
      plan_name: planName,
      date_effective:
        toNonEmptyString(value.date_effective) ??
        toNonEmptyString(value.effective_date) ??
        toNonEmptyString(value.date_active),
      updated_at:
        toNonEmptyString(value.updated_at) ??
        toNonEmptyString(value.last_updated) ??
        toNonEmptyString(value.modified_at) ??
        toNonEmptyString(value.date_updated),
      file_url:
        toNonEmptyString(value.file_url) ??
        toNonEmptyString(value.policy_url) ??
        toNonEmptyString(value.document_url) ??
        toNonEmptyString(value.url)
    })
  })

export const EmailDigestWidgetKeyUpdatesPoliciesChangesRequestSchema =
  EmailDigestWidgetPayloadBaseSchema.extend({
    policyBotPlanFilter: z
      .object({
        planIds: z.array(z.string().min(1)).optional(),
        planName: z.string().min(1).optional(),
        states: z.array(z.string().min(1)).optional(),
        linesOfBusiness: z.array(z.string().min(1)).optional()
      })
      .optional()
  })

export const EmailDigestWidgetKeyUpdatesPoliciesChangesResponseSchema =
  z.object({
    data: z
      .object({
        total_new_changes: z.number(),
        new_policies_count: z.number(),
        policies_updated_count: z.number(),
        policies: z.array(PolicyChangeResponseInputItemSchema)
      })
      .nullable()
  })
