# LocalAKV

Local fake Azure Key Vault service for development.

## Run

```bash
npm ci
npm run dev
```

- Web (dev): `http://127.0.0.1:3700`
- API: `http://127.0.0.1:3700/api`

## Build and Start

```bash
npm run build
npm run start
```

This serves:

- API under `/api`
- UI under `/`

## Persistence

Secrets can be persisted to a local JSON file.

Default configuration (from `.env.template`):

```env
LOCALAKV_HOST=127.0.0.1
LOCALAKV_STORAGE=file
LOCALAKV_DATA_FILE=.data/secrets.json
```

Behavior:

- `LOCALAKV_STORAGE=file`: uses file-backed storage
- `LOCALAKV_STORAGE=memory`: uses in-memory storage (not persistent)
- `LOCALAKV_DATA_FILE`: path to the JSON file used for persistence
- `LOCALAKV_HOST`: bind host for API server (`127.0.0.1` by default)

Quick setup:

1. Create `localakv/.env`.
2. Add:

```env
LOCALAKV_STORAGE=file
LOCALAKV_DATA_FILE=.data/secrets.json
```

3. Start the service and create secrets.
4. Restart the service. Secrets remain in `.data/secrets.json`.

You can also use a custom file path:

```env
LOCALAKV_DATA_FILE=/absolute/path/my-secrets.json
```

## Startup Seed Secrets

You can pre-load secrets at startup through environment variables (useful for PM2 and local stacks).

Configuration:

```env
LOCALAKV_SEED_STRATEGY=if-missing
LOCALAKV_SEED_SECRETS_JSON={"db-password":{"value":"secret123"},"jwt-signing-key":{"value":"abcxyz","contentType":"text/plain"}}
```

Behavior:

- `LOCALAKV_SEED_SECRETS_JSON`: JSON object keyed by secret name
- `LOCALAKV_SEED_STRATEGY=if-missing`: create only missing secrets (default)
- `LOCALAKV_SEED_STRATEGY=reset`: clear all existing secrets first, then insert configured seed entries

Seed JSON format:

```json
{
  "secret-name": {
    "value": "secret-value",
    "contentType": "text/plain"
  }
}
```

Note: values are plain text in env vars and process config, which is expected for local/dev setups.

## Scripts

- `npm run check:code`
- `npm run format:code`
- `npm run lint:code`
- `npm run test`
