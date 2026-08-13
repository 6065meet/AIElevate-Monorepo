import { assertEquals } from "std/assert/mod.ts";

/**
 * Unit tests for List PRs Function
 */

Deno.test("ListPRsFunction - has correct metadata", async () => {
  const { ListPRsFunction } = await import("../../functions/list_prs.ts");

  assertEquals(ListPRsFunction.definition.callback_id, "list_prs");
  assertEquals(typeof ListPRsFunction.definition.title, "string");
  assertEquals(typeof ListPRsFunction.definition.description, "string");
});

Deno.test("ListPRsFunction - has correct output parameters", async () => {
  const { ListPRsFunction } = await import("../../functions/list_prs.ts");

  const outputParams = ListPRsFunction.definition.output_parameters;

  if (!outputParams) {
    throw new Error("Output parameters are undefined");
  }

  const requiredOutputs = ["prs", "interactivity"];
  assertEquals(outputParams.required.length, 2);

  requiredOutputs.forEach((field) => {
    assertEquals(outputParams.required.includes(field as never), true, `Missing required output: ${field}`);
  });

  // Check that prs is an array type
  if (outputParams.properties && outputParams.properties.prs) {
    assertEquals(typeof outputParams.properties.prs, "object");
  }
});

Deno.test("ListPRsFunction - structure is valid", async () => {
  const { ListPRsFunction } = await import("../../functions/list_prs.ts");

  // Basic structure validation
  assertEquals(typeof ListPRsFunction, "object");
  assertEquals(typeof ListPRsFunction.definition, "object");

  // Check required properties exist
  assertEquals("callback_id" in ListPRsFunction.definition, true);
  assertEquals("title" in ListPRsFunction.definition, true);
  assertEquals("description" in ListPRsFunction.definition, true);
});
