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
| `includes` | Value in list (checks if field value is in comma-separated list) | `role:includes:admin,moderator,editor` |
| `exists` | Field exists | `email:exists` |
| `notExists` | Field does not exist | `deletedAt:notExists` |

**Note on `includes` operator:** When filter values contain commas (e.g., "ILR Eval/ Prog., Office, Global"), values must be URL-encoded before being joined with commas. The `buildListParamsQuery` helper automatically handles this encoding.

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
## Multi-Field Filtering

Search across multiple fields with a single filter expression using comma-separated field names or a wildcard.

### Comma-Separated Fields

Apply a filter operator to multiple specific fields:

```
filter[0]=user.name,user.email.keyword,user.description:contains:john
```

**Elasticsearch Query (OR across fields):**
```json
{
  "bool": {
    "should": [
      { "match": { "user.name": "john" } },
      { "wildcard": { "user.email.keyword": { "value": "*john*", "case_insensitive": true } } },
      { "match": { "user.description": "john" } }
    ],
    "minimum_should_match": 1
  }
}
```

### Wildcard Field Selector

Use `_any` to search all fields that support the given operator:

```
filter[0]=_any:contains:search text
```

**Configuration:**
The wildcard keyword is defined by the `WILDCARD_FIELD` constant in [filter.ts](filter.ts), currently set to `_any`. The underscore prefix avoids conflicts with actual field names and prevents security scanner issues.

**Behavior:**
- Automatically expands to all filterable fields of compatible types
- For `contains`: searches keyword and text fields only
- For `eq/neq/includes`: searches keyword fields only
- For `gte/gt/lte/lt`: searches date and numeric fields only
- For `exists/notExists`: searches all fields

**Example Elasticsearch Query:**
```json
{
  "bool": {
    "should": [
      { "match": { "user.name": "search text" } },
      { "wildcard": { "user.email.keyword": { "value": "*search text*", "case_insensitive": true } } },
      { "match": { "user.description": "search text" } }
    ],
    "minimum_should_match": 1
  }
}
```

### Multi-Field with Includes Operator

Search for multiple values across multiple fields:

```
filter[0]=status,state:includes:active,pending,completed
```

**Elasticsearch Query:**
```json
{
  "bool": {
    "should": [
      { "terms": { "status": ["active", "pending", "completed"] } },
      { "terms": { "state": ["active", "pending", "completed"] } }
    ],
    "minimum_should_match": 1
  }
}
```

### Global Search Example

Replace multiple OR filters with a single multi-field filter:

**Before (multiple OR filters):**
```
filterOr[0]=user.name:contains:john&filterOr[1]=user.email.keyword:contains:john&filterOr[2]=user.description:contains:john
```

**After (single multi-field filter):**
```
filter[0]=user.name,user.email.keyword,user.description:contains:john
```

**Or with wildcard:**
```
filter[0]=_any:contains:john
```

### Combining Multi-Field with Other Filters

Multi-field filters work seamlessly with other filters:

```
filter[0]=user.active:eq:true&filter[1]=user.name,user.email.keyword:contains:john&filter[2]=user.age:gte:18
```

**Elasticsearch Query:**
```json
{
  "bool": {
    "must": [
      { "term": { "user.active": { "value": "true" } } },
      {
        "bool": {
          "should": [
            { "match": { "user.name": "john" } },
            { "wildcard": { "user.email.keyword": { "value": "*john*", "case_insensitive": true } } }
          ],
          "minimum_should_match": 1
        }
      },
      { "range": { "user.age": { "gte": 18 } } }
    ]
  }
}
```

### Benefits

- **Simpler Query Strings**: One filter instead of many OR filters
- **Better Performance**: Single bool/should query instead of multiple separate queries
- **Cleaner Code**: Less complexity in filter construction
- **Flexible**: Mix multi-field and single-field filters as needed

### Response Metadata Expansion

When using the `_any` wildcard in filters, the response metadata automatically expands wildcards to actual field names. This ensures response validation succeeds and provides clients with visibility into which fields were searched.

**Request:**
```
filter[0]=_any:contains:hello&filter[1]=status:eq:active
```

**Response Metadata:**
```json
{
  "metadata": {
    "filter": [
      {
        "fields": [
          "user.name",
          "user.email.keyword",
          "user.description",
          "user.phone.keyword",
          "user.company.keyword"
        ],
        "operator": "contains",
        "value": "hello"
      },
      {
        "field": "status",
        "operator": "eq",
        "value": "active"
      }
    ]
  }
}
```

**Key Points:**
- Wildcards (`_any`) are **expanded** in response metadata to show actual field names
- Expansion happens in `ListParamsSearchResults.parseHitsWithMetadata()`
- Uses `expandWildcardsInFilters()` helper with `fieldsMetadata` from the schema
- **Operator-aware expansion**: Only includes fields compatible with the operator
  - `contains`: keyword and text fields only
  - `eq`, `neq`, `includes`: keyword fields only
  - `gt`, `gte`, `lt`, `lte`: numeric (float) and date fields only
  - `exists`, `notExists`: all fields
- Respects `filterable: false` metadata - non-filterable fields are never included
- Prevents validation errors in response schemas that expect actual field names
- Provides transparency to clients about which fields were searched
- Other filters remain unchanged in the response

### Operator Compatibility Examples

**Example 1: `contains` operator**
```typescript
// fieldsMetadata:
{
  name: { type: 'keyword', filterable: true },
  email: { type: 'keyword', filterable: true },
  bio: { type: 'text', filterable: true },
  age: { type: 'float', filterable: true },
  created_at: { type: 'date', filterable: true }
}

// Request: filter[0]=_any:contains:john
// Expands to: ["name", "email", "bio"]
// Excludes: age (float), created_at (date) - incompatible with contains
```

**Example 2: `gt` operator**
```typescript
// Same fieldsMetadata as above

// Request: filter[0]=_any:gt:100
// Expands to: ["age", "created_at"]
// Excludes: name, email, bio (keyword/text) - incompatible with range operators
```

**Example 3: `eq` operator**
```typescript
// Same fieldsMetadata as above

// Request: filter[0]=_any:eq:active
// Expands to: ["name", "email"]
// Excludes: bio (text - use contains), age (float), created_at (date)
```