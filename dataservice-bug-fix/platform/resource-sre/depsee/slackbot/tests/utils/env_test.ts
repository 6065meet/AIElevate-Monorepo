import { assertEquals, assertThrows } from "std/assert/mod.ts";
import { EnvManager } from "../../utils/env.ts";

/**
 * Unit tests for Environment Manager
 */

Deno.test("EnvManager - gets value from provided env", () => {
  const env = { TEST_KEY: "test_value" };
  const manager = new EnvManager(env);

  assertEquals(manager.get("TEST_KEY"), "test_value");
});

Deno.test("EnvManager - returns undefined for missing key", () => {
  const env = { TEST_KEY: "test_value" };
  const manager = new EnvManager(env);

  assertEquals(manager.get("MISSING_KEY"), undefined);
});

Deno.test("EnvManager - getWithFallback returns fallback when key missing", () => {
  const env = {};
  const manager = new EnvManager(env);

  assertEquals(manager.getWithFallback("MISSING_KEY", "fallback_value"), "fallback_value");
});

Deno.test("EnvManager - getWithFallback returns actual value when key exists", () => {
  const env = { EXISTING_KEY: "actual_value" };
  const manager = new EnvManager(env);

  assertEquals(manager.getWithFallback("EXISTING_KEY", "fallback_value"), "actual_value");
});

Deno.test("EnvManager - getRequired throws when key missing", () => {
  const env = {};
  const manager = new EnvManager(env);

  assertThrows(
    () => {
      manager.getRequired("MISSING_KEY");
    },
    Error,
    "Required environment variable MISSING_KEY is not set",
  );
});

Deno.test("EnvManager - getRequired returns value when key exists", () => {
  const env = { REQUIRED_KEY: "required_value" };
  const manager = new EnvManager(env);

  assertEquals(manager.getRequired("REQUIRED_KEY"), "required_value");
});

Deno.test("EnvManager - handles SlackEnvContext interface", () => {
  const slackEnv = {
    get: (key: string) => {
      if (key === "SLACK_KEY") return "slack_value";
      return undefined;
    },
  };

  const manager = new EnvManager(slackEnv);

  assertEquals(manager.get("SLACK_KEY"), "slack_value");
  assertEquals(manager.get("OTHER_KEY"), undefined);
});
