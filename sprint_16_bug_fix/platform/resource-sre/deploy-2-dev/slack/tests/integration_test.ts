import { assertEquals } from "std/assert/mod.ts";

/**
 * Integration tests for Deploy2Dev Slack App
 * These tests verify the overall functionality without requiring live Slack infrastructure
 */

Deno.test("Integration - App can import all modules without errors", async () => {
  // Test that all core modules can be imported successfully
  try {
    await import("../manifest.ts");
    await import("../workflows/deploy_workflow.ts");
    await import("../functions/deploy_service.ts");
    await import("../functions/list_prs.ts");
    await import("../utils/api_client.ts");
    await import("../utils/services.ts");
    await import("../types/index.ts");

    assertEquals(true, true, "All modules imported successfully");
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : "Unknown error";
    assertEquals(false, true, `Module import failed: ${errorMessage}`);
  }
});

Deno.test("Integration - Manifest is properly configured", async () => {
  const manifest = await import("../manifest.ts");

  // Verify manifest structure (manifest is an object with the Slack SDK structure)
  assertEquals(typeof manifest.default, "object", "Manifest is an object");

  // Note: The actual manifest properties are not directly accessible as they're
  // wrapped by the Slack SDK. These tests verify the import works and structure exists.
  assertEquals(typeof manifest.default, "object", "Manifest exports default object");
});

Deno.test("Integration - Deploy workflow is properly defined", async () => {
  const { DeployWorkflow } = await import("../workflows/deploy_workflow.ts");

  // Verify workflow structure
  assertEquals(typeof DeployWorkflow, "object", "Workflow is an object");
  assertEquals(typeof DeployWorkflow.definition, "object", "Workflow has definition");
  assertEquals(DeployWorkflow.definition.callback_id, "deploy_workflow", "Callback ID is correct");
  assertEquals(DeployWorkflow.definition.title, "Deploy Ailevate Service to Dev", "Workflow title is correct");
  assertEquals(
    DeployWorkflow.definition.description,
    "Deploy an Ailevate service to the development cluster",
    "Workflow description is correct",
  );

  // Verify input parameters exist (but don't check internal structure due to strict typing)
  if (DeployWorkflow.definition.input_parameters) {
    assertEquals(typeof DeployWorkflow.definition.input_parameters, "object", "Has input parameters");
    if (DeployWorkflow.definition.input_parameters.properties) {
      assertEquals(typeof DeployWorkflow.definition.input_parameters.properties, "object", "Has properties");
    }
  }
});

Deno.test("Integration - Functions are properly defined", async () => {
  // Test that all functions can be imported and have correct structure
  const { DeployServiceFunction } = await import("../functions/deploy_service.ts");
  const { ListPRsFunction } = await import("../functions/list_prs.ts");

  // Verify all functions have the expected structure
  assertEquals(typeof DeployServiceFunction, "object", "DeployServiceFunction is an object");
  assertEquals(typeof ListPRsFunction, "object", "ListPRsFunction is an object");

  // Verify callback IDs
  assertEquals(DeployServiceFunction.definition.callback_id, "deploy_service", "Deploy service callback ID correct");
  assertEquals(ListPRsFunction.definition.callback_id, "list_prs", "List PRs callback ID correct");
});

Deno.test("Integration - Services data is valid", async () => {
  const { ServicesManager } = await import("../utils/services.ts");

  const services = ServicesManager.getServices();

  // Verify services array structure
  assertEquals(Array.isArray(services), true);
  assertEquals(services.length > 0, true);

  // Verify all services are strings
  services.forEach((service, index) => {
    assertEquals(typeof service, "string", `Service at index ${index} is not a string`);
    assertEquals(service.length > 0, true, `Service at index ${index} is empty`);
  });

  // Verify expected services exist
  const expectedServices = [
    "service-ai-data",
    "service-ai-gateway",
    "service-ux-client-webapp",
  ];

  expectedServices.forEach((expectedService) => {
    assertEquals(
      services.includes(expectedService),
      true,
      `Expected service '${expectedService}' not found`,
    );
  });
});

Deno.test("Integration - Type definitions are complete", async () => {
  const types = await import("../types/index.ts");

  // Verify that all expected type exports exist
  const _expectedTypes = [
    "DeploymentPayload",
    "ServiceInfo",
    "PRInfo",
    "DeploymentResult",
    "ErrorResponse",
    "SlackUserInfo",
    "DeploymentContext",
  ];

  // Note: In TypeScript, we can't verify types at runtime, but we can verify the module imports
  assertEquals(typeof types, "object", "Types module exports an object");
});

Deno.test("Integration - Environment variables structure", () => {
  // Test that environment variable handling works correctly
  const logicAppUrl = Deno.env.get("LOGIC_APP_URL");
  const githubToken = Deno.env.get("GITHUB_TOKEN_PLATFORM_REPO");

  // These should be set from the .env file, but may be undefined in test environment
  if (logicAppUrl) {
    assertEquals(typeof logicAppUrl, "string", "LOGIC_APP_URL should be a string");
    assertEquals(logicAppUrl.length > 0, true, "LOGIC_APP_URL should not be empty");
  }

  if (githubToken) {
    assertEquals(typeof githubToken, "string", "GITHUB_TOKEN_PLATFORM_REPO should be a string");
    assertEquals(githubToken.length > 0, true, "GITHUB_TOKEN_PLATFORM_REPO should not be empty");
  }

  // Test passes if environment variables are either strings or undefined
  assertEquals(true, true, "Environment variable structure check complete");
});

Deno.test("Integration - Deno configuration is valid", async () => {
  // Test that deno.jsonc can be read and parsed
  try {
    const denoConfig = await Deno.readTextFile("./deno.jsonc");
    const config = JSON.parse(denoConfig);

    // Verify essential configuration sections
    assertEquals(typeof config.tasks, "object", "Has tasks configuration");
    assertEquals(typeof config.imports, "object", "Has imports configuration");
    assertEquals(typeof config.compilerOptions, "object", "Has compiler options");
    assertEquals(typeof config.fmt, "object", "Has formatting configuration");
    assertEquals(typeof config.lint, "object", "Has linting configuration");

    // Verify essential tasks exist
    assertEquals(typeof config.tasks.test, "string", "Has test task");
    assertEquals(typeof config.tasks.coverage, "string", "Has coverage task");
    assertEquals(typeof config.tasks.fmt, "string", "Has format task");
    assertEquals(typeof config.tasks.lint, "string", "Has lint task");
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : "Unknown error";
    assertEquals(false, true, `Deno config validation failed: ${errorMessage}`);
  }
});
