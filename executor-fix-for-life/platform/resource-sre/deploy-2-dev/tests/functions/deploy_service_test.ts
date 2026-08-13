import { assertEquals } from "std/assert/mod.ts";

/**
 * Unit tests for Deploy Service Function
 */

Deno.test("DeployServiceFunction - has correct metadata", async () => {
  const { DeployServiceFunction } = await import("../../functions/deploy_service.ts");

  assertEquals(DeployServiceFunction.definition.callback_id, "deploy_service");
  assertEquals(typeof DeployServiceFunction.definition.title, "string");
  assertEquals(typeof DeployServiceFunction.definition.description, "string");
});

Deno.test("DeployServiceFunction - has required input parameters", async () => {
  const { DeployServiceFunction } = await import("../../functions/deploy_service.ts");

  const inputParams = DeployServiceFunction.definition.input_parameters;

  if (!inputParams) {
    throw new Error("Input parameters are undefined");
  }

  const requiredFields = ["service", "pr_number", "user_id", "user_email", "channel_id"];
  assertEquals(inputParams.required.length, 5);

  requiredFields.forEach((field) => {
    assertEquals(inputParams.required.includes(field as never), true, `Missing required field: ${field}`);
  });

  // Check parameter types
  if (inputParams.properties) {
    assertEquals(typeof inputParams.properties.service, "object");
    assertEquals(typeof inputParams.properties.pr_number, "object");
    assertEquals(typeof inputParams.properties.user_id, "object");
    assertEquals(typeof inputParams.properties.user_email, "object");
    assertEquals(typeof inputParams.properties.channel_id, "object");
  }
});
Deno.test("DeployServiceFunction - has correct output parameters", async () => {
  const { DeployServiceFunction } = await import("../../functions/deploy_service.ts");

  const outputParams = DeployServiceFunction.definition.output_parameters;

  if (!outputParams) {
    throw new Error("Output parameters are undefined");
  }

  const requiredOutputs = ["success", "message"];
  assertEquals(outputParams.required.length, 2);

  requiredOutputs.forEach((field) => {
    assertEquals(outputParams.required.includes(field as never), true, `Missing required output: ${field}`);
  });
});
