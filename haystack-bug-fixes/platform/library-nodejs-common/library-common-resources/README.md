# @ailevate/library-common-resources

A shared TypeScript library that provides **schemas, validators, utilities, functions, and types** for use across projects in the monorepo.

## Installation

This library is consumed directly through **TypeScript path aliases** in the monorepo projects.
That means each service can compile independently without having to build this library first.

It’s still possible to build the library explicitly if needed:

```bash
npm run build
```

## Schemas

* Located in `src/schemas/`.
* Generated from `library-schemas-common` (at the monorepo root).
* Exposed as **Zod schemas** and **inferred TypeScript types**.
* Can be imported directly or composed into higher-level validators (e.g. for Middleware ↔ UI communication).

Schema generation is handled by scripts in `src/scripts/`.

## Validators

* Located in `src/validators/`.
* Composite Zod schemas built on top of base schemas.
* Mainly used for **Middleware ↔ UI** communication.
* See the [README in the folder](./src/validators/README.md) for naming conventions and usage rules.

## Other Folders

* `utils/` → small runtime helpers (dates, guards, transformers, predicates).
* `types/` → type-level utilities.
* `adapters/` → mapping and integration helpers.
* `constants/`, `errors/`, `testing/fixtures/` → shared constants, error classes, and test fixtures.

## Usage

This library is currently used in both the **Middleware** and the **UI**.
Import resources via the configured TypeScript alias:

```ts
import { OrganizationDocument }
  from '@/library-common-resources/validators/domains/Organization'
```
