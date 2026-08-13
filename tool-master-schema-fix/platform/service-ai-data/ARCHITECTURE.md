# Service Architecture: Resilient Elasticsearch with Clean Dependency Injection

## Goals
1. Handle Elasticsearch connection failures gracefully (return 502 when ES is down)
2. Pure dependency injection - no import mocking, no monkey patching in tests
3. Fully isolated unit tests with zero external dependencies

## Core Pattern: Environment Context

### Production Environment
```python
class Environment:
    """Production environment with real dependencies"""
    elastic_service: ElasticService
    sql_service: SqlService
    akv_service: AkvService
    feature_flags: FeatureFlagService
    # ... other services
```

### Test Environment
```python
class TestEnvironment:
    """Test environment with stub implementations"""
    elastic_service: StubElasticService
    sql_service: StubSqlService
    # ... stub services, no real connections
```

## Request Flow

### 1. Middleware Layer
```python
async def elasticsearch_health_middleware(request: Request, call_next):
    """Check ES health before processing request"""
    # Access environment directly from app state
    env: Environment = request.app.state.env

    if not env.elastic_service.is_healthy():
        return JSONResponse(status_code=502, content={"error": "Elasticsearch unavailable"})

    return await call_next(request)
```

### 2. Dependency Injection via FastAPI
```python
# In dependencies.py
def get_environment(request: Request) -> Environment:
    """Get environment from app state."""
    return request.app.state.env

GetEnvironment = Annotated[Environment, Depends(get_environment)]
```

### 3. Controllers Receive Environment
```python
# No direct imports of services! Environment injected via FastAPI dependency
async def search_endpoint(env: GetEnvironment, query: QueryRequest):
    results = await env.elastic_service.search(query)
    return results
```

## Testing Pattern

### Unit Test - Zero External Dependencies
```python
def test_search_endpoint():
    # Create isolated test environment
    test_env = TestEnvironment(
        elastic_service=StubElasticService(return_data=[...]),
        sql_service=StubSqlService(...)
    )

    # Pass environment directly to endpoint
    result = await search_endpoint(test_env, query)
    assert result == expected

    # Or test via TestClient with app.state
    app.state.env = test_env
    client = TestClient(app)
    response = client.get("/search")
```

### Benefits
- **No mocking**: Services are injected, not imported
- **No monkey patching**: Real objects replaced by stubs at injection point
- **Type safety**: Environment is typed, IDE autocomplete works
- **Fast tests**: No database, no ES, no network calls

## Implementation Checklist
- [ ] Define Protocol interfaces for all services (`IElasticService`, `ISqlService`, etc.)
- [ ] Create `Environment` class with interface-typed dependencies
- [ ] Create `TestEnvironment` with stub service implementations
- [ ] Create FastAPI dependency function to access `request.app.state.env`
- [ ] Add ES health check middleware (returns 502 if down, accesses `request.app.state.env`)
- [ ] Refactor all endpoints to use `env: GetEnvironment` dependency instead of direct imports
- [ ] Update tests to use `TestEnvironment` instances
- [ ] Remove all `@patch` and `Mock()` import mocking from tests

## Key Principle
**Pass dependencies down, don't import them sideways.**

Every function receives its dependencies explicitly through the Environment object, making the entire dependency graph visible, testable, and replaceable.

## Interface-Driven Design (Protocols)

### Why Use Interfaces
- **Clear contracts**: Define what methods/properties a service must have
- **Type safety**: Static type checkers (mypy/pyright) verify implementations
- **Self-documenting**: Interface shows all available operations
- **Interchangeable**: Swap real/stub implementations without changing calling code

### Pattern with Protocol
```python
from typing import Protocol

class IElasticService(Protocol):
    """Interface for Elasticsearch operations"""
    def is_healthy(self) -> bool: ...
    async def search(self, query: dict) -> list: ...
    async def index(self, doc: dict) -> str: ...

class ElasticService:
    """Real implementation with ES client"""
    def is_healthy(self) -> bool:
        return self._client.ping()

    async def search(self, query: dict) -> list:
        return await self._client.search(query)

    async def index(self, doc: dict) -> str:
        return await self._client.index(doc)

class StubElasticService:
    """Test implementation - no external dependencies"""
    def __init__(self, healthy: bool = True, data: list = None):
        self._healthy = healthy
        self._data = data or []

    def is_healthy(self) -> bool:
        return self._healthy

    async def search(self, query: dict) -> list:
        return self._data

    async def index(self, doc: dict) -> str:
        return "stub-doc-id"
```

### Environment with Interfaces
```python
class Environment:
    elastic_service: IElasticService
    sql_service: ISqlService
    akv_service: IAkvService
    # Type checker ensures only compatible implementations
```

### Benefits
- Both `ElasticService` and `StubElasticService` satisfy `IElasticService`
- No inheritance required (structural typing)
- Type checker catches missing methods
- IDE autocomplete works on interfaces
- Refactor interface → all implementations must update
