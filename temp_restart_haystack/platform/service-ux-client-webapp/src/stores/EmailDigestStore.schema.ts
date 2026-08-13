import { DateTime } from 'luxon'
import { z } from 'zod'
import { ReportDomain } from '@/library-common-resources/validators/domains/Report'
import { EmailDigestStore } from './EmailDigestStore'

export function parseRecipients(recipientsStr: string): string[] {
  return recipientsStr
    .split(/[,\n]/)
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
    title: requiredTrimmedString.default(''),
    emailSubject: requiredTrimmedString.default(''),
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
            return false
          }
        },
        { params: { code: 'invalidTimezone' } }
      )
      .default(''),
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
            !ReportDomain.validators.ValidEmailSchema.safeParse(email).success
        )
        if (invalidEmails.length > 0) {
          ctx.issues.push({
            code: 'custom',
            input: ctx.value,
            path: ['recipients'],
            params: { code: 'invalidEmails', count: invalidEmails.length },
            message: `${invalidEmails.length} email address(es) are invalid`
          })
        } else {
          const duplicates = findDuplicateEmails(recipients)
          if (duplicates.length > 0) {
            ctx.issues.push({
              code: 'custom',
              input: ctx.value,
              path: ['recipients'],
              params: { code: 'duplicateEmails', count: duplicates.length },
              message: `${duplicates.length} duplicate email address(es) found`
            })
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

    // Safety-net: ensure the combined start date + time is not in the past.
    // The UI already prevents selecting past values, but this guards against
    // clock roll-overs, edits that bypass the pickers, and timezone mismatches.
    // We construct a full datetime in the selected schedule timezone and compare
    // it to the current moment, so a past date (not just a past time on today)
    // and timezone differences between the browser and the selected timezone are
    // both caught correctly.
    if (ctx.value.startOnDate && ctx.value.time) {
      const tz = ctx.value.timezone || 'local'
      const scheduled = DateTime.fromFormat(
        `${ctx.value.startOnDate} ${ctx.value.time}`,
        'yyyy-MM-dd HH:mm',
        { zone: tz }
      )
      if (scheduled.isValid && scheduled <= DateTime.now()) {
        ctx.issues.push({
          code: 'custom',
          input: ctx.value,
          path: ['time'],
          params: { code: 'pastDateTime' },
          message:
            'The selected date and time are in the past. Please select a future date and time.'
        })
      }
    }
  })

export type EmailDigestDrawerFormState = z.infer<
  typeof EmailDigestDrawerFormSchema
>

export type EmailDigestDrawerFormField = keyof EmailDigestDrawerFormState
