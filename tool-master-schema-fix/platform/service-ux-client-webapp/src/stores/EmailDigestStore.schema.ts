import { z } from 'zod'
import { TIMEZONE_OPTIONS } from '@/library-common-resources/constants'
import { CommonDomain } from '@/library-common-resources/validators/domains/Common'
import { EmailDigestStore } from './EmailDigestStore'

const SUPPORTED_TIMEZONE_VALUES: ReadonlySet<string> = new Set(
  TIMEZONE_OPTIONS.map(o => o.value)
)

export function parseRecipients(recipientsStr: string): string[] {
  return recipientsStr
    .split(',')
    .map(email => email.trim())
    .filter(email => email.length > 0)
}

export function findDuplicateEmails(emails: string[]): string[] {
  const seen = new Set<string>()
  const duplicates = new Set<string>()
  for (const email of emails) {
    const lowerEmail = email.toLowerCase()
    if (seen.has(lowerEmail)) {
      duplicates.add(lowerEmail)
    } else {
      seen.add(lowerEmail)
    }
  }
  return Array.from(duplicates)
}

const requiredTrimmedString = z.string().trim().min(1)

// Normalize nullable controls (date/time pickers) to the same required behavior
// as regular string fields so they use validation.common.too_small.
const requiredNullableString = z
  .string()
  .nullable()
  .refine(value => typeof value === 'string' && value.trim().length > 0, {
    params: { code: 'too_small' }
  })

const requiredNullableStatus = z
  .enum(['active', 'inactive'])
  .nullable()
  .refine(value => value !== null, { params: { code: 'too_small' } })

export const EmailDigestDrawerFormSchema = z
  .object({
    description: requiredTrimmedString.default(''),
    emailTitle: requiredTrimmedString.default(''),
    recipients: requiredTrimmedString.default(''),
    startOnDate: requiredNullableString.default(null),
    time: requiredNullableString.default(null),
    timezone: z
      .string()
      .trim()
      .min(1)
      .refine(
        value => {
          try {
            Intl.DateTimeFormat(undefined, { timeZone: value })
            return true
          } catch {
            // Intl.DateTimeFormat throws for two distinct reasons:
            //   1. The timezone string is genuinely invalid (RangeError)
            //   2. The Intl API itself is blocked/unavailable (TypeError/other)
            // In case 2, fall back to our curated list so UTC and other supported
            // timezones are never incorrectly rejected when Intl is restricted.
            return SUPPORTED_TIMEZONE_VALUES.has(value)
          }
        },
        { params: { code: 'invalidTimezone' } }
      )
      .default('UTC'),
    frequency: requiredTrimmedString.default(''),
    status: requiredNullableStatus.default(null),
    customDays: z.array(z.number()).default([]),
    customInterval: z.number().int().gte(1).default(1),
    customUnit: z.enum(['week', 'month']).default('week'),
    customMonthlyPattern: z
      .enum(['dayOfMonth', 'dayOfWeek'])
      .default('dayOfMonth'),
    organizationIds: z.array(z.string()).min(1).default([])
  })
  .check(ctx => {
    // Recipients validation
    // Only run when the field has content; an empty string is caught by the
    // field's own min(1) validator (→ validation.recipients.too_small).
    if (ctx.value.recipients.trim().length > 0) {
      // Reject inputs that contain newlines (\r or \n). Only commas are valid
      // delimiters. This must be checked before parsing so that newline-separated
      // addresses are never silently accepted as valid emails.
      if (/[\r\n]/.test(ctx.value.recipients)) {
        const firstNewlineIndex = ctx.value.recipients.search(/[\r\n]/)
        // Find the nearest non-empty token to the line break to help the user locate it.
        // Filter empty segments so commas immediately adjacent to the newline don't
        // produce a misleading "near ''" message (e.g. "a@b.com,\nb@c.com").
        const tokensBeforeNewline = ctx.value.recipients
          .slice(0, firstNewlineIndex)
          .split(',')
          .map(s => s.trim())
          .filter(s => s.length > 0)
        const tokensAfterNewline = ctx.value.recipients
          .slice(firstNewlineIndex + 1)
          .split(/[,\r\n]/)
          .map(s => s.trim())
          .filter(s => s.length > 0)
        const nearestChunk = tokensBeforeNewline.at(-1) ?? tokensAfterNewline[0]
        ctx.issues.push({
          code: 'custom',
          input: ctx.value,
          path: ['recipients'],
          params: nearestChunk
            ? { code: 'invalidDelimiter', contextChunk: nearestChunk }
            : { code: 'invalidDelimiterNoContext' },
          message:
            'Emails must be separated by commas only. Remove any line breaks or other delimiters.'
        })
      } else {
        const recipients = parseRecipients(ctx.value.recipients)

        if (recipients.length === 0) {
          ctx.issues.push({
            code: 'custom',
            input: ctx.value,
            path: ['recipients'],
            params: { code: 'requiredOneEmail' },
            message: 'Please enter at least one recipient email.'
          })
        } else if (recipients.length > EmailDigestStore.MAX_RECIPIENTS) {
          ctx.issues.push({
            code: 'custom',
            input: ctx.value,
            path: ['recipients'],
            params: {
              code: 'tooMany',
              count: recipients.length,
              max: EmailDigestStore.MAX_RECIPIENTS,
              exceeded: recipients.length - EmailDigestStore.MAX_RECIPIENTS
            },
            message: `Too many recipients (${recipients.length}/${EmailDigestStore.MAX_RECIPIENTS})`
          })
        } else {
          const invalidEmails = recipients.filter(
            email =>
              !CommonDomain.validators.ValidEmailSchema.safeParse(email).success
          )
          if (invalidEmails.length > 0) {
            ctx.issues.push({
              code: 'custom',
              input: ctx.value,
              path: ['recipients'],
              params: {
                code: 'invalidEmails',
                count: invalidEmails.length,
                firstEmail: invalidEmails[0]
              },
              message: `${invalidEmails.length} email address(es) are invalid`
            })
          } else {
            const duplicates = findDuplicateEmails(recipients)
            if (duplicates.length > 0) {
              ctx.issues.push({
                code: 'custom',
                input: ctx.value,
                path: ['recipients'],
                params: {
                  code: 'duplicateEmails',
                  count: duplicates.length,
                  firstEmail: duplicates[0]
                },
                message: `${duplicates.length} duplicate email address(es) found`
              })
            }
          }
        }
      }
    }

    // For custom schedules with week unit, at least one day must be selected.
    // Error is surfaced on 'frequency' so the standard focus-first-invalid
    // mechanism can find it (day buttons are not natively focusable/invalid).
    if (
      ctx.value.frequency === 'custom' &&
      ctx.value.customUnit === 'week' &&
      ctx.value.customDays.length === 0
    ) {
      ctx.issues.push({
        code: 'custom',
        input: ctx.value,
        path: ['frequency'],
        params: { code: 'customDays_required' },
        message: 'Please select at least one day of the week'
      })
    }
  })

export type EmailDigestDrawerFormState = z.infer<
  typeof EmailDigestDrawerFormSchema
>

export type EmailDigestDrawerFormField = keyof EmailDigestDrawerFormState
