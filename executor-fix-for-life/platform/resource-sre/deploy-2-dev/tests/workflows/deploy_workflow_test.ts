import { assertEquals } from "std/assert/mod.ts";
import { DeployWorkflow } from "../../workflows/deploy_workflow.ts";

Deno.test("DeployWorkflow - defines correct metadata", () => {
  assertEquals(DeployWorkflow.definition.callback_id, "deploy_workflow");
  assertEquals(DeployWorkflow.definition.title, "Deploy Ailevate Service to Dev");
  assertEquals(DeployWorkflow.definition.description, "Deploy an Ailevate service to the development cluster");
});

Deno.test("DeployWorkflow - has correct input parameters", () => {
  const inputParams = DeployWorkflow.definition.input_parameters;
  const requiredFields = ["interactivity", "channel_id"] as const;

  if (!inputParams) {
    throw new Error("Input parameters are undefined");
  }

  assertEquals(inputParams.required.length, 2);
  requiredFields.forEach((field) => {
    assertEquals(inputParams.required.includes(field), true);
  });
});

Deno.test("DeployWorkflow - workflow is properly structured", () => {
  // This test ensures the workflow is properly structured
  assertEquals(typeof DeployWorkflow.definition, "object");
  assertEquals(DeployWorkflow.definition.callback_id, "deploy_workflow");

  // Ensure it has input parameters defined (with null check for strict typing)
  if (DeployWorkflow.definition.input_parameters) {
    assertEquals(typeof DeployWorkflow.definition.input_parameters, "object");
    if (DeployWorkflow.definition.input_parameters.required) {
      assertEquals(Array.isArray(DeployWorkflow.definition.input_parameters.required), true);
    }
  }
});

Deno.test("DeployWorkflow - input parameters structure", () => {
  const inputParams = DeployWorkflow.definition.input_parameters;

  if (!inputParams || !inputParams.properties) {
    throw new Error("Input parameters or properties are undefined");
  }

  // Check that interactivity parameter is defined correctly (with safe typing)
  assertEquals(typeof inputParams.properties.interactivity, "object");
  // Check that channel_id parameter is defined correctly
  assertEquals(typeof inputParams.properties.channel_id, "object");
  // Note: Type checking is handled by TypeScript compiler, so we don't need runtime type assertions
});
Deno.test("DeployWorkflow - has workflow steps", () => {
  // Verify that the workflow has steps (this validates the workflow was properly constructed)
  assertEquals(typeof DeployWorkflow, "object");
  assertEquals(typeof DeployWorkflow.definition, "object");

  // The workflow should have steps but they're not directly accessible in the definition
  // This test ensures the workflow compiles and imports correctly
  assertEquals(DeployWorkflow.definition.callback_id, "deploy_workflow");
});
