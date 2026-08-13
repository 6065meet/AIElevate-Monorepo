import { assertEquals } from "std/assert/mod.ts";
import { ApiClient } from "../../utils/api_client.ts";
import { AppEnv, EnvManager } from "../../utils/env.ts";

// Helper to create ApiClient with mock environment
const createTestApiClient = (vars: Record<string, string>) => {
  const envManager = new EnvManager(vars);
  const appEnv = new AppEnv(envManager);
  return new ApiClient(appEnv);
};

/**
 * Unit tests for utilities
 */

Deno.test("ServicesManager - can import and use", async () => {
  const { ServicesManager } = await import("../../utils/services.ts");

  // Test that ServicesManager exists and has expected methods
  assertEquals(typeof ServicesManager, "function"); // ServicesManager is a class, so typeof is "function"
  assertEquals(typeof ServicesManager.getServices, "function");
  assertEquals(typeof ServicesManager.isValidService, "function");
  assertEquals(typeof ServicesManager.getServicesForSlack, "function");
});

Deno.test("ServicesManager - getServices returns array", async () => {
  const { ServicesManager } = await import("../../utils/services.ts");

  const services = ServicesManager.getServices();
  assertEquals(Array.isArray(services), true);
  assertEquals(services.length > 0, true);

  // Verify all services are strings
  services.forEach((service, index) => {
    assertEquals(typeof service, "string", `Service at index ${index} is not a string`);
    assertEquals(service.length > 0, true, `Service at index ${index} is empty`);
  });
});

Deno.test("ServicesManager - isValidService works correctly", async () => {
  const { ServicesManager } = await import("../../utils/services.ts");

  const services = ServicesManager.getServices();

  // Test valid services
  if (services.length > 0) {
    const firstService = services[0];
    if (firstService) {
      assertEquals(ServicesManager.isValidService(firstService), true);
    }
  }

  // Test invalid service
  assertEquals(ServicesManager.isValidService("non-existent-service"), false);
  assertEquals(ServicesManager.isValidService(""), false);
});
Deno.test("ApiClient - can import and has expected methods", async () => {
  const { ApiClient } = await import("../../utils/api_client.ts");

  // Test that ApiClient exists and is a class
  assertEquals(typeof ApiClient, "function"); // ApiClient is a class, so typeof is "function"

  // Create an instance to test methods with empty env
  const apiClient = createTestApiClient({});
  assertEquals(typeof apiClient.deployService, "function");
  assertEquals(typeof apiClient.fetchPRs, "function");
});

Deno.test("AppEnv - getAzdoToken returns token when configured", () => {
  const envManager = new EnvManager({
    "AZDO_PAT": "test-azdo-token",
  });
  const appEnv = new AppEnv(envManager);

  assertEquals(appEnv.getAzdoToken(), "test-azdo-token");
});

Deno.test("AppEnv - getAzdoToken returns null when not configured", () => {
  const envManager = new EnvManager({});
  const appEnv = new AppEnv(envManager);

  assertEquals(appEnv.getAzdoToken(), null);
});

Deno.test("AppEnv - getAzdoOrg returns configured value", () => {
  const envManager = new EnvManager({
    "AZDO_ORG": "custom-org",
  });
  const appEnv = new AppEnv(envManager);

  assertEquals(appEnv.getAzdoOrg(), "custom-org");
});

Deno.test("AppEnv - getAzdoOrg returns default value when not configured", () => {
  const envManager = new EnvManager({});
  const appEnv = new AppEnv(envManager);

  assertEquals(appEnv.getAzdoOrg(), "ailevate");
});

Deno.test("AppEnv - getAzdoProject returns configured value", () => {
  const envManager = new EnvManager({
    "AZDO_PROJECT": "CustomProject",
  });
  const appEnv = new AppEnv(envManager);

  assertEquals(appEnv.getAzdoProject(), "CustomProject");
});

Deno.test("AppEnv - getAzdoProject returns default value when not configured", () => {
  const envManager = new EnvManager({});
  const appEnv = new AppEnv(envManager);

  assertEquals(appEnv.getAzdoProject(), "Platform");
});
