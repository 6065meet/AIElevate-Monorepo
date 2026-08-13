import { assertEquals } from "std/assert/mod.ts";

/**
 * Unit tests for DepSee Trigger
 */

Deno.test("DepSeeTrigger - has correct type", async () => {
  const depseeTrigger = (await import("../../triggers/depsee_trigger.ts")).default;

  assertEquals(depseeTrigger.type, "shortcut");
});

Deno.test("DepSeeTrigger - has correct name and description", async () => {
  const depseeTrigger = (await import("../../triggers/depsee_trigger.ts")).default;

  assertEquals(typeof depseeTrigger.name, "string");
  assertEquals(typeof depseeTrigger.description, "string");
  assertEquals(depseeTrigger.name.length > 0, true);
  if (depseeTrigger.description) {
    assertEquals(depseeTrigger.description.length > 0, true);
  }
});

Deno.test("DepSeeTrigger - references correct workflow", async () => {
  const depseeTrigger = (await import("../../triggers/depsee_trigger.ts")).default;

  assertEquals(depseeTrigger.workflow, "#/workflows/depsee_workflow");
});

Deno.test("DepSeeTrigger - has required input parameters", async () => {
  const depseeTrigger = (await import("../../triggers/depsee_trigger.ts")).default;

  if (!depseeTrigger.inputs) {
    throw new Error("Inputs are undefined");
  }

  // Check that required inputs exist
  assertEquals(typeof depseeTrigger.inputs.interactivity, "object");
  assertEquals(typeof depseeTrigger.inputs.channel_id, "object");
});
