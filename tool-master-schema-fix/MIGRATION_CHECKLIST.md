# Migration Checklist: Schema-Driven SQL Retrieval

## Pre-Migration

- [ ] Review `docs/SCHEMA_DRIVEN_RETRIEVAL.md` for overview
- [ ] Review `IMPLEMENTATION_SUMMARY.md` for changes
- [ ] Understand `query_from_schema()` vs `execute_schema_query()` difference
- [ ] Check existing retriever nodes to identify candidates for migration
- [ ] Plan model creation for entities without Pydantic models

## Step 1: Verify Schema Validation Passes

- [ ] Deploy updated code
- [ ] Check application startup logs for "Master schema validation completed successfully"
- [ ] Check for "Model registry initialized" message
- [ ] Verify no RuntimeError about schema initialization

**Expected Log Output**:
```
Master schema validation completed successfully
Model registry initialized
```

**If Validation Fails**:
- Review error message for specific path that failed
- Check `library-schemas-common/master_schema/entities/` for missing files
- Verify `x-collection` metadata is present and valid
- Re-run validation after fixes

## Step 2: Test Enhanced Error Messages

- [ ] In local environment, trigger a missing parameter error:
  ```python
  await retriever_node.execute_schema_query(
      connection_id="test_conn"
      # Missing required parameter
  )
  ```
- [ ] Verify error message includes:
  - [ ] Missing parameter name
  - [ ] Filter name that requires it
  - [ ] Available parameters
  - [ ] Complete filter expression

**Example**:
```
Missing parameter {PERSON_ID} for filter 'person' in clinical.historical.dap.
Available parameters: encounter_timestamp, connection_id.
Filter expression: person_id = '{PERSON_ID}'
```

## Step 3: Create Pydantic Models (Per Entity)

For each entity without a model:

- [ ] **Create model file** in `app/models/`:
  ```python
  # app/models/encounter.py
  from pydantic import BaseModel, Field
  
  class EncounterTimestamp(BaseModel):
      create_timestamp: str
  
  class BasicEncounter(BaseModel):
      person_id: str
      enc_id: str
  ```

- [ ] **Add field descriptions** from schema metadata
- [ ] **Set ConfigDict** with appropriate extra handling
- [ ] **Test model validation** with sample data
- [ ] **Document** field types and meanings

**Checklist for Each Model**:
- [ ] All fields in entity's `x-collection.columns` are represented
- [ ] Field types match database column types
- [ ] Optional vs required fields are correct
- [ ] Field descriptions are present
- [ ] Model passes validation with sample database rows

## Step 4: Register Models

- [ ] **Import model** in `app/utils/model_registry_init.py`:
  ```python
  try:
      from app.models.encounter import EncounterTimestamp
      SchemaAwareRetrieverNode.register_model(
          "claim.encounter.timestamp", EncounterTimestamp
      )
  except ImportError:
      pass
  ```

- [ ] **Verify registration**:
  - [ ] Add logging to confirm registration
  - [ ] Check `_model_registry` at runtime

- [ ] **Test lookup**:
  ```python
  from app.utils.schema_aware_retriever import SchemaAwareRetrieverNode
  model = SchemaAwareRetrieverNode._model_registry.get("claim.encounter.timestamp")
  assert model is not None
  ```

## Step 5: Update Retriever Node (Per Node)

For each retriever node to migrate:

- [ ] **Change execute method**:
  ```python
  # OLD
  rows = await self.execute_schema_query(...)
  
  # NEW
  records = await self.query_from_schema(...)
  data = [r.model_dump() if hasattr(r, 'model_dump') else r for r in records]
  ```

- [ ] **Update return statement**:
  ```python
  return {"output_key": data}
  ```

- [ ] **Add helpful comment**:
  ```python
  # Use query_from_schema for typed validation.
  # Falls back to raw dicts if model not registered.
  ```

- [ ] **Run tests**:
  - [ ] Unit tests for the node
  - [ ] Integration tests with actual queries
  - [ ] Pipeline tests with connected nodes
  - [ ] Verify backward compatibility

- [ ] **Update docstring** if needed

**Affected Nodes** (Priority Order):

*Priority 1 - Simple entities with models*:
- [ ] `DeniedClaimsRetrieverNode` (model exists)
- [ ] `EncounterTimestampRetrieverNode` (example updated)

*Priority 2 - Encounter entities*:
- [ ] `EncounterRetrieverNode` - Create BasicEncounter model
- [ ] `FrontendEncounterRetrieverNode` - Create FrontendEncounter model

*Priority 3 - Clinical entities*:
- [ ] `DAPRetrieverNode` - Create DAP model
- [ ] `HOPIRetrieverNode` - Create HOPI model
- [ ] `OrdersRetrieverNode` - Create Order model
- [ ] `PhysicalExamRetrieverNode` - Create PhysicalExam model

*Priority 4 - Complex entities (keep as-is or create later)*:
- [ ] `Loop2300And2000ARetrieverNode` - Complex query
- [ ] `Loop2000BRetrieverNode` - Now uses structured metadata
- [ ] `Loop2400RetrieverNode` - Complex query
- [ ] `TransDetailRetrieverNode` - Simple template
- [ ] `AdjustmentsRetrieverNode` - Complex template

## Step 6: Validate and Test

For each updated node:

- [ ] **Unit Tests Pass**:
  ```bash
  pytest tests/test_components/test_<node_name>.py -v
  ```

- [ ] **Integration Tests Pass**:
  - [ ] Node successfully retrieves data
  - [ ] Data matches expected types
  - [ ] Error handling works correctly

- [ ] **No Breaking Changes**:
  - [ ] Output format unchanged
  - [ ] Pipeline connections still work
  - [ ] Downstream components work

- [ ] **Logging Looks Good**:
  - [ ] No unexpected warnings
  - [ ] Query execution logged
  - [ ] Row counts logged

- [ ] **Performance Acceptable**:
  - [ ] No regression in query time
  - [ ] Model validation doesn't significantly impact performance

## Step 7: Deploy and Monitor

- [ ] **Stage Deployment**:
  - [ ] Deploy to staging environment
  - [ ] Run integration tests
  - [ ] Monitor logs for errors

- [ ] **Monitor Startup**:
  - [ ] Application starts successfully
  - [ ] Schema validation passes
  - [ ] Model registry initialized
  - [ ] No RuntimeErrors

- [ ] **Monitor Runtime**:
  - [ ] Queries execute successfully
  - [ ] Error messages are helpful
  - [ ] No unexpected ValidationErrors
  - [ ] Performance metrics normal

- [ ] **Production Deployment** (if staging successful):
  - [ ] Blue-green or canary deployment
  - [ ] Monitor error logs
  - [ ] Roll back if needed

## Step 8: Documentation Updates

- [ ] **Update node docstrings** to mention schema-driven approach
- [ ] **Document custom fields** in model docstrings
- [ ] **Add examples** to `docs/SCHEMA_DRIVEN_RETRIEVAL.md`
- [ ] **Update team wiki/handbook** with new practices

## Rollback Plan

If issues occur:

- [ ] **Revert code** to previous version
- [ ] **Verify schema validation** errors are gone
- [ ] **Test rollback** before deploying
- [ ] **Document what went wrong**

## Common Issues and Solutions

### Issue: "No model registered for schema_path..."

**Solution**:
```python
# Model isn't registered yet - check app/utils/model_registry_init.py
# Or manually register:
from app.utils.model_registry_init import manual_register_model
from app.models.mymodel import MyModel
manual_register_model("my.schema.path", MyModel)
```

### Issue: ValidationError on row data

**Solution**:
1. Check field names match database columns exactly
2. Check field types match actual data
3. Verify optional vs required fields
4. Print sample row data for inspection
5. Update model or database query

### Issue: Schema validation fails on startup

**Solution**:
1. Check error message for specific path
2. Verify entity file exists in `library-schemas-common/master_schema/entities/`
3. Check `x-collection` metadata is present
4. Verify `table` or `sql_template` is defined
5. Verify `columns` is defined (for structured metadata)

### Issue: Performance regression

**Solution**:
1. Profile model validation overhead
2. Check if network calls increased
3. Verify queries are still optimal
4. Consider disabling validation for non-critical entities
5. Use `execute_schema_query()` for performance-critical queries

## Sign-Off

After completing all steps:

- [ ] **Code Review**: Peer review all changes
- [ ] **Team Approval**: Get team sign-off
- [ ] **Documentation**: Ensure team is trained
- [ ] **Success Criteria Met**: Verify all goals achieved

**Completion Date**: ___________

**Migrated By**: ___________

**Reviewed By**: ___________

## Quick Reference

### Schema Path Format
```
<domain>.<subdomain>.<entity>
Examples:
  - clinical.historical.dap
  - claim.loops.loop2000b
  - claim.encounter.basic
  - remediation.denied_claims
```

### Parameter Naming
- Filter placeholders: `{PARAM_NAME}`
- Query parameter: `PARAM_NAME=value`
- Case-sensitive matching required

### Error Messages
Location: Check application logs, especially startup logs

Format Expected:
```
Master schema validation completed successfully
Model registry initialized
```

## Additional Resources

- `docs/SCHEMA_DRIVEN_RETRIEVAL.md` - Complete usage guide
- `IMPLEMENTATION_SUMMARY.md` - Changes overview
- `app/utils/schema_aware_retriever.py` - Source code
- `app/utils/schema_query_builder.py` - Query builder source
