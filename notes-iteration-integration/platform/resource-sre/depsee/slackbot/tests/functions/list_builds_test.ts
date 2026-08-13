import { assertEquals } from "std/assert/mod.ts";

/**
 * Unit tests for List Builds Function
 */

Deno.test("ListBuildsFunction - has correct metadata", async () => {
  const { ListBuildsFunction } = await import("../../functions/list_builds.ts");

  assertEquals(ListBuildsFunction.definition.callback_id, "list_builds");
  assertEquals(typeof ListBuildsFunction.definition.title, "string");
  assertEquals(typeof ListBuildsFunction.definition.description, "string");
});

Deno.test("ListBuildsFunction - has correct input parameters", async () => {
  const { ListBuildsFunction } = await import("../../functions/list_builds.ts");

  const inputParams = ListBuildsFunction.definition.input_parameters;

  if (!inputParams) {
    throw new Error("Input parameters are undefined");
  }

  // environment_filter is optional
  assertEquals(inputParams.required.length, 0);

  // Check that environment_filter exists in properties
  if (inputParams.properties) {
    assertEquals(typeof inputParams.properties.environment_filter, "object");
  }
});

Deno.test("ListBuildsFunction - has correct output parameters", async () => {
  const { ListBuildsFunction } = await import("../../functions/list_builds.ts");

  const outputParams = ListBuildsFunction.definition.output_parameters;

  if (!outputParams) {
    throw new Error("Output parameters are undefined");
  }

  const requiredOutputs = ["success", "messages"];
  assertEquals(outputParams.required.length, 2);

  requiredOutputs.forEach((field) => {
    assertEquals(
      outputParams.required.includes(field as never),
      true,
      `Missing required output field: ${field}`,
    );
  });

  // Check parameter types
  if (outputParams.properties) {
    assertEquals(typeof outputParams.properties.success, "object");
    assertEquals(typeof outputParams.properties.messages, "object");
  }
});
