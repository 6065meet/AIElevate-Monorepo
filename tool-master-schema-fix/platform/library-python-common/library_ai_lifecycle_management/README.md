# library-ai-lifecycle-management

Shared FastAPI lifecycle and application setup utilities used by AI services.

## Features

- `configure_app(...)`: standard logging/tracing/error-handler wiring
- `LifecycleManager`: ordered startup + LIFO shutdown with timeout/error isolation
- `RedisLifecycleAdapter`: tiny adapter for existing init/close runtime functions
