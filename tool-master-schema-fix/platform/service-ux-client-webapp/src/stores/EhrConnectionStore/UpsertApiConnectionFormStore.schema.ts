import { z } from 'zod'

/**
 * Zod schema for the Athena REST API connection form.
 *
 * Fields map to the `api` connection config (APIConfigSchema) as follows:
 *   baseUrl      → api.url
 *   clientId     → auth.client_id      (sent as-is)
 *   clientSecret → auth.client_secret  (sent as-is; not base64-encoded)
 *
 * auth.token_url is derived from baseUrl's origin (see getApiConfig), not
 * collected from the user — Athena's OAuth2 token endpoint host always
 * matches the practice base URL's host (preview vs production).
 *
 * baseUrl and clientId have .trim() applied; the raw form input is preserved
 * in the UI but safeParse().data returns trimmed values for API payloads.
 * clientId and clientSecret are both conditionally required — enforced in the
 * store's validateAll(), not the schema — because the backend stores OAuth2
 * client credentials as a single atomic object: a legacy (pre-OAuth2) connection
 * can have a blank clientId, and unrelated fields on that connection (e.g.
 * baseUrl) must remain saveable without forcing the admin to supply credentials
 * they don't have on hand. clientId only becomes required once the admin
 * actually starts changing the auth details (see isClientIdRequired /
 * isClientSecretRequired). No trim on clientSecret to preserve exact credential
 * value.
 */
export const ApiConnectionFormSchema = z.object({
  baseUrl: z
    .string()
    .trim()
    .min(1)
    .url('Base URL must be a valid URL')
    .default(''),

  clientId: z.string().trim().default(''),

  // No trim — credential fields must preserve exact input
  clientSecret: z.string().default('')
})

export type ApiConnectionFormState = z.infer<typeof ApiConnectionFormSchema>

export type ApiConnectionFormField = keyof ApiConnectionFormState
