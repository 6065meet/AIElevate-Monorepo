import { assertEquals } from "std/assert/mod.ts";

/**
 * Unit tests for DepSee Workflow
 */

Deno.test("DepSeeWorkflow - has correct metadata", async () => {
  const { DepSeeWorkflow } = await import("../../workflows/depsee_workflow.ts");

  assertEquals(DepSeeWorkflow.definition.callback_id, "depsee_workflow");
  assertEquals(typeof DepSeeWorkflow.definition.title, "string");
  assertEquals(typeof DepSeeWorkflow.definition.description, "string");
});

Deno.test("DepSeeWorkflow - has required input parameters", async () => {
  const { DepSeeWorkflow } = await import("../../workflows/depsee_workflow.ts");

  const inputParams = DepSeeWorkflow.definition.input_parameters;

  if (!inputParams) {
    throw new Error("Input parameters are undefined");
  }

  const requiredFields = ["interactivity", "channel_id"];
  assertEquals(inputParams.required.length, 2);

  requiredFields.forEach((field) => {
    assertEquals(inputParams.required.includes(field as never), true, `Missing required field: ${field}`);
  });

  // Check that environment_filter is optional
  if (inputParams.properties) {
    assertEquals(typeof inputParams.properties.environment_filter, "object");
  }
});

Deno.test("DepSeeWorkflow - has valid workflow definition", async () => {
  const { DepSeeWorkflow } = await import("../../workflows/depsee_workflow.ts");

  // Verify workflow has a valid callback_id
  assertEquals(DepSeeWorkflow.definition.callback_id, "depsee_workflow");

  // Verify workflow definition exists
  assertEquals(typeof DepSeeWorkflow.definition, "object");
});
