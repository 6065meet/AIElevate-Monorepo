# Validators

This folder contains **Zod validators** for domain-level payloads.
They are designed to be **reusable** both in API/Middleware integration and in the UI.

They are **built on top of generated base schemas** (from `src/schemas/`) and may add:

* Field selection (`pick`, `omit`, `partial`, `required`)
* Cross-field validation (`superRefine`)
* Nullability adjustments (`.nullish()`, `.optional()`)
* Additional constraints (`.min()`, `.max()`, `.regex()`, etc.)

---

## 🏗️ Architecture

Validators are organized using a **domain-based namespace pattern**:

* `domains/` → domain-specific schemas grouped by business domain (e.g., `Claim/`, `Organization/`, `User/`)
* `utils/` → reusable helpers for composing schemas

Each domain folder contains:
- **Request/Response schemas** for API endpoints (e.g., `ClaimGet.ts`, `UserCreate.ts`)
- **Entity schemas** in `entities.ts` for domain-specific data models
- **Type guards** in `typeguards.ts` for runtime type checking (when needed)
- **Main export** in `index.ts` that exposes everything through a domain namespace

---

## 📐 Naming Convention

### Domain Namespaces

Each domain exports its validators and types through a dedicated namespace:

```ts
// Example: ClaimDomain namespace
export namespace ClaimDomain {
  export const validators = claimDomainValidators
  export const typeguards = claimDomainTypeguards // when applicable

  type Validators = InferZodSchemas<typeof claimDomainValidators>

  // Exported types
  export type ClaimGetRequest = Validators['ClaimGetRequestSchema']
  export type ClaimGetResponse = Validators['ClaimGetResponseSchema']
  export type Claim = Validators['ClaimSchema']
}
```

### Schema Naming

Each exported schema is suffixed with **`Schema`**. The inferred type is the same name without the suffix.
Include the **operation** and **target** in the name to make the context explicit:

```ts
// API request/response schemas
export const ClaimGetRequestSchema = z.object({ /* … */ })
export const ClaimGetResponseSchema = z.object({ /* … */ })

// Entity schemas
export const ClaimSchema = z.object({ /* … */ })
export const ClaimSummarySchema = z.object({ /* … */ })
```

---

## ✅ Domain Examples

Current domain structure:

```bash
src/validators/domains/
├── Claim/              # Claims management
│   ├── ClaimGet.ts
│   ├── ClaimList.ts
│   ├── entities.ts
│   ├── typeguards.ts
│   └── index.ts
├── Organization/       # Organization management
│   ├── OrganizationCreate.ts
│   ├── OrganizationGet.ts
│   ├── entities.ts
│   └── index.ts
├── User/              # User management
│   ├── UserCreate.ts
│   ├── UserGet.ts
│   ├── entities.ts
│   └── index.ts
└── ...
```

### Usage Examples

```ts
// Import domain namespace
import { ClaimDomain } from '@/validators/domains/Claim'
import { OrganizationDomain } from '@/validators/domains/Organization'

// Use validators
const claimData = ClaimDomain.validators.ClaimGetRequestSchema.parse(request)

// Use types
type ClaimResponse = ClaimDomain.ClaimGetResponse
type Organization = OrganizationDomain.Organization

// Use typeguards (when available)
if (ClaimDomain.typeguards?.ensureClaimStatus(status)) {
  // status is now typed
}
```

---

## 🔑 Pitfalls

### No transformations inside validators

Validators must **only check** the structure and constraints of data, with careful consideration for transformations.

* ✅ **Safe transformations**: `.toLowerCase()`, `.trim()`, `.coerce.number()`, `.default()` - these don't change the input structure and work consistently in both backend and UI.
* ⚠️ **Use with caution**: Transformations that modify values but keep them valid for the same schema (e.g., formatting dates to ISO strings).
* ❌ **Avoid**: renaming keys, camel⇆snake conversion, restructuring objects, or any transformation that makes the output invalid for the input schema.

> **Why this matters**: These validators are used **both in the backend and in the UI**.
>
> **Safe example**: `.toLowerCase()` on email addresses works everywhere - the UI gets the normalized email, and it's still a valid email string.
>
> **Problematic example**: Converting `user_name` to `userName` breaks reusability because the transformed output can't be validated again by the same schema that expects `user_name`.
>
> **Rule of thumb**: If the transformed output would fail validation by the same schema that produced it, the transformation belongs in adapters or mappers, not validators.
