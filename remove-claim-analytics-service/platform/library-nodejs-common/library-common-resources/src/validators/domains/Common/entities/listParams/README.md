# List Parameters Query String API

Query string-based API for filtering, sorting, and paginating Elasticsearch results. Supports both offset-based and cursor-based pagination.

## Query Parameters

### Common Parameters

- `type`: Pagination type (`offset` | `cursor`)
- `filter[n]`: AND filters (format: `field:operator:value`)
- `filterOr[n]`: OR filters (format: `field:operator:value`)
- `sort[n]`: Sort fields (format: `field:direction`)
- `size`: Results per page
- `page`: Page number (only for offset pagination)
- `debug`: Include Elasticsearch query in response metadata (`true` | `false`)

### Filter Operators

| Operator | Description | Example |
|----------|-------------|---------|
| `eq` | Equals | `status:eq:active` |
| `neq` | Not equals | `status:neq:deleted` |
| `gt` | Greater than | `age:gt:18` |
| `gte` | Greater than or equal | `age:gte:21` |
| `lt` | Less than | `price:lt:100` |
| `lte` | Less than or equal | `price:lte:99.99` |
| `contains` | Text search (wildcard for `.keyword` fields, match for text fields) | `email:contains:test` |
| `exists` | Field exists | `email:exists` |
| `notExists` | Field does not exist | `deletedAt:notExists` |

### Field Types

The `contains` operator behaves differently based on field type:

- **Text fields** (`user.email`): Uses `match` query for full-text search with tokenization
- **Keyword fields** (`user.email.keyword`): Uses `wildcard` query for exact substring matching

## Examples

### Offset Pagination (Page-Based)

**Initial Request:**
```
GET /users/list?type=offset&filter[0]=user.active:eq:true&filter[1]=user.email.keyword:contains:ailevate&size=1&page=1&sort[0]=user.email.keyword:asc&sort[1]=user.name.keyword:asc&debug=true
```

**Parameters:**
- `type=offset`: Page-based pagination
- `filter[0]=user.active:eq:true`: Active users only
- `filter[1]=user.email.keyword:contains:ailevate`: Email contains "ailevate"
- `size=1`: 1 result per page
- `page=1`: First page
- `sort[0]=user.email.keyword:asc`: Sort by email ascending
- `sort[1]=user.name.keyword:asc`: Then by name ascending
- `debug=true`: Include ES query in metadata

**Response Metadata:**
```json
{
  "data": [...],
  "metadata": {
    "total": 42,
    "page": 1,
    "size": 1,
    "totalPages": 42,
    "filter": [...],
    "sort": [...],
    "esQuery": {
      "query": { "bool": { "must": [...] } },
      "sort": [...],
      "from": 0,
      "size": 1
    }
  }
}
```

**Next Page:**
```
GET /users/list?type=offset&filter[0]=...&page=2&size=1&sort[0]=...
```

### Cursor Pagination (Performance-Optimized)

**Initial Request:**
```
GET /users/list?type=cursor&filter[0]=user.active:eq:true&filter[1]=user.email.keyword:contains:ailevate&size=3&sort[0]=user.email.keyword:asc&sort[1]=user.name.keyword:asc&debug=true
```

**Parameters:**
- `type=cursor`: Cursor-based pagination (no deep pagination penalty)
- `size=3`: 3 results per page
- **Note:** `sort` is required for cursor pagination

**Response Metadata:**
```json
{
  "data": [...],
  "metadata": {
    "size": 3,
    "hasMore": true,
    "cursor": "eyJzb3J0IjpbeyJ1c2VyLmVtYWlsLmtleXdvcmQiOiJhc2MifV0sInNlYXJjaF9hZnRlciI6WyJ0ZXN0QGFpbGV2YXRlLmNvbSJdfQ==",
    "filter": [...],
    "sort": [...]
  }
}
```

**Subsequent Request:**
```
GET /users/list?type=cursor&size=3&cursor=eyJzb3J0IjpbeyJ1c2VyLmVtYWlsLmtleXdvcmQiOiJhc2MifSx7InVzZXIubmFtZS5rZXl3b3JkIjoiYXNjIn1dLCJzZWFyY2hfYWZ0ZXIiOlsiYW5raXQucGF0ZWxAYWlsZXZhdGUuY29tIiwiYW5raXQucGF0ZWwiXSwiZmlsdGVyIjpbeyJmaWVsZCI6InVzZXIuYWN0aXZlIiwib3BlcmF0b3IiOiJlcSIsInZhbHVlIjoidHJ1ZSJ9LHsiZmllbGQiOiJ1c2VyLmVtYWlsLmtleXdvcmQiLCJvcGVyYXRvciI6ImNvbnRhaW5zIiwidmFsdWUiOiJhaWxldmF0ZSJ9XSwiZmlsdGVyT3IiOltdfQ==
```

**Parameters:**
- `cursor`: Base64-encoded cursor from previous response (contains sort, search_after, and filters)
- **Note:** When using cursor, do NOT pass `filter`, `filterOr`, or `sort` params (they're encoded in the cursor)

**Cursor Contents (decoded):**
```json
{
  "sort": [
    { "user.email.keyword": "asc" },
    { "user.name.keyword": "asc" }
  ],
  "search_after": ["ankit.patel@ailevate.com", "ankit.patel"],
  "filter": [
    { "field": "user.active", "operator": "eq", "value": "true" },
    { "field": "user.email.keyword", "operator": "contains", "value": "ailevate" }
  ],
  "filterOr": []
}
```

## Key Differences

### Offset vs Cursor Pagination

| Feature | Offset (`page`) | Cursor (`cursor`) |
|---------|----------------|-------------------|
| **Performance** | Degrades with deep pages | Consistent performance |
| **Use Case** | Small datasets, page jumping | Large datasets, infinite scroll |
| **Total Count** | Provides `totalPages` | No total (just `hasMore`) |
| **Page Jumping** | ✅ Can jump to any page | ❌ Sequential only |
| **ES Query** | Uses `from` + `size` | Uses `search_after` + `size` |
| **Filter Consistency** | Passed in each request | Encoded in cursor |

## Debug Mode

Add `debug=true` to include the raw Elasticsearch query in the response metadata:

```json
{
  "metadata": {
    "esQuery": {
      "query": {
        "bool": {
          "must": [
            { "term": { "user.active": { "value": "true" } } },
            { "wildcard": { "user.email.keyword": { "value": "*ailevate*" } } }
          ]
        }
      },
      "sort": [
        { "user.email.keyword": "asc" },
        { "user.name.keyword": "asc" }
      ],
      "from": 0,
      "size": 3
    }
  }
}
```

Useful for:
- Debugging filter/sort issues
- Understanding generated ES queries
- Performance optimization

## Implementation

```typescript
export class UserController extends BaseEnvironment {
  async getUsers(
    params: UserDomain.UserGetOffsetParams | UserDomain.UserGetCursorParams,
    userContext: UserDomain.UserContext
  ): Promise<UserDomain.UserGetListParamsResponse> {
    const results =
      await this.environment.dataService.searchDocumentsByListParams(
        this.environment.userService.INDEX_NAME,
        params,
        userContext.requestId,
        userContext.userId
      )

    const users =
      results.parseHitsWithMetadata<UserDomain.UserGetListParamsResponse>(
        UserDomain.validators.UserGetListParamsDataSchema
      )

    return users
  }
}
```

## Elasticsearch Query Examples

### Text Field (Full-Text Search)
```
filter[0]=user.email:contains:ailevate
```
```json
{ "match": { "user.email": "ailevate" } }
```

### Keyword Field (Exact Substring)
```
filter[0]=user.email.keyword:contains:ailevate
```
```json
{ "wildcard": { "user.email.keyword": { "value": "*ailevate*" } } }
```

### Multiple AND Filters
```
filter[0]=user.active:eq:true&filter[1]=user.verified:eq:true
```
```json
{
  "bool": {
    "must": [
      { "term": { "user.active": { "value": "true" } } },
      { "term": { "user.verified": { "value": "true" } } }
    ]
  }
}
```

### OR Filters
```
filterOr[0]=status:eq:active&filterOr[1]=status:eq:pending
```
```json
{
  "bool": {
    "should": [
      { "term": { "status": { "value": "active" } } },
      { "term": { "status": { "value": "pending" } } }
    ],
    "minimum_should_match": 1
  }
}
```

### Combined AND + OR
```
filter[0]=user.active:eq:true&filterOr[0]=role:eq:admin&filterOr[1]=role:eq:moderator
```
```json
{
  "bool": {
    "must": [
      { "term": { "user.active": { "value": "true" } } }
    ],
    "should": [
      { "term": { "role": { "value": "admin" } } },
      { "term": { "role": { "value": "moderator" } } }
    ],
    "minimum_should_match": 1
  }
}
```
