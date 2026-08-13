# src-onboarding — Domain Context & Business Rules

## What is onboarding?

A setup wizard that connects **Revenue Recovery** to an **ElasticSearch** cluster. The user authenticates via magic-link email, optionally configures ES credentials, then triggers **bootstrap** — a backend process that initializes the product (creates indices, runs migrations, etc.). Once complete, the user is redirected to the main app.

The flow is a **linear wizard**: Auth → ES Config → Initialization. Each step is gated — you can't proceed until the current step succeeds.

## SaaS-managed vs self-managed

The platform can be deployed in two modes, determined by `ProductSetupStore.isSaasManaged` (fetched from `/api/product-setup/needs-onboarding`):

| | SaaS-managed | Self-managed |
|---|---|---|
| **Who runs the ES cluster?** | Ailevate | The customer |
| **ES credentials** | Stored in AKV (Azure Key Vault), invisible to the user | Entered manually by the user on the ES credentials page |
| **Onboarding steps** | Auth → Initialization (ES config skipped) | Auth → ES Config → Initialization |
| **`/apply` body** | Omitted — BFF reads credentials from AKV | Provided — BFF forwards user-entered credentials to the gateway |

The sidebar and routing adapt to this: "Configure ElasticSearch" is hidden for SaaS, and `getNextStepAfterAuth()` returns `/initialization` for SaaS vs `/configure-elastic-search` for self-managed.

## Authentication: magic-link flow

No passwords. Identity is verified via a **one-time code** sent to the configured **admin email**.

1. User enters or confirms the admin email (first-time setup) or the system shows a masked version
2. A 6-digit code is sent to that email via `/api/product-setup/request-magic-link`
3. User enters the code; it's verified via `/api/product-setup/verify-magic-link?code={token}&xhr=1`
4. On success, the code is cleared from the form, and the user is redirected to the next step

The admin email is **immutable after first setup** — stored in AKV, cannot be changed later. It's used for all future onboarding sessions.

If the user is **already authenticated** (has a valid session with an email in their profile), the auth page shows a skip link to the next step. The `LoginReturnPage` handles users returning from magic-link emails — it validates the session and routes them to the correct step.

## Bootstrap (product initialization)

**Bootstrap** is the backend process that initializes Revenue Recovery against ElasticSearch. It can **take minutes** — which is why the frontend never waits for the `/apply` response directly.

### Why fire-and-forget?

`POST /api/product-setup/config/apply` triggers bootstrap on the backend. The response is **not meaningful** — bootstrap runs asynchronously on the server. Waiting for the response would risk browser timeouts. Instead:

1. **Pre-check:** `POST /api/product-setup/config/test` — verifies the ES connection is valid *before* attempting bootstrap. If ES credentials are wrong, catch it here (fast failure) rather than after minutes of waiting.
2. **Fire:** `POST /api/product-setup/config/apply` — fire-and-forget. `.catch()` only logs; the poller detects failures.
3. **Poll:** `GET /api/product-setup/status` every 2 seconds. The `bootstrap_status` field drives all UI state.

### Bootstrap status lifecycle

```
not_started → in_progress → complete
                          → error (with bootstrap_error details)
```

The poller (`_trackBootstrapStatus`) runs until status is `complete` or `error`. On page reload during polling, `ensureBootstrapTracking()` resumes the poller so the UI doesn't get stuck on a stale status.

### Error states

There are two distinct error scenarios that share the same UI component (`DatastoreInitializationApplyError`):

- **Apply error** — the `/config/test` or `/apply` request itself fails. ES credentials may be wrong.
- **Bootstrap error** — the bootstrap ran on the backend but ended with `bootstrap_status: 'error'`. The backend provides `bootstrap_error` with details.

In both cases:
- **Self-managed:** "Back to ElasticSearch credentials" button (go fix your ES config)
- **SaaS-managed:** "Contact Ailevate support" button (Ailevate manages the ES cluster)
- Both show a retry button

## Key backend endpoints

| Endpoint | Method | Purpose |
|---|---|---|
| `/api/product-setup/profile` | GET | Current user profile (email, auth status) |
| `/api/product-setup/admin-email` | GET/POST | Fetch or save the admin email to AKV |
| `/api/product-setup/needs-onboarding` | GET | Whether the platform is SaaS-managed |
| `/api/product-setup/config` | GET | Current ES config (host, user, certs) from AKV |
| `/api/product-setup/config/test` | POST | Test ES connection with given credentials |
| `/api/product-setup/config/apply` | POST | Trigger bootstrap — fire-and-forget |
| `/api/product-setup/status` | GET | Current bootstrap status and ES health |
| `/api/product-setup/request-magic-link` | POST | Send verification code to admin email |
| `/api/product-setup/verify-magic-link` | GET | Verify the one-time code (use `xhr=1`) |
| `/api/product-setup/logout` | GET | End onboarding session |

## AKV (Azure Key Vault)

Used by the backend to store:
- **Admin email** — configured once, used for all future auth
- **ES credentials** (SaaS only) — host, username, password, CA certs

The frontend never reads AKV directly — all access goes through the BFF.

## Navigation rules

- All routes are type-checked via `z.enum(['/', '/login', '/configure-elastic-search', '/initialization', '/login/return'])`
- `getNextStepAfterAuth()` centralizes the SaaS routing decision in one place
- Sidebar items are clickable to navigate between completed steps
- The login return page (`/login/return`) validates the session then routes to the correct step

