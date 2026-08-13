import { assertEquals } from "https://deno.land/std@0.208.0/assert/mod.ts";
import { ApiClient } from "../../utils/api_client.ts";
import { AppEnv, EnvManager } from "../../utils/env.ts";

// Helper to create ApiClient with mock environment
const createTestApiClient = (vars: Record<string, string>) => {
  const envManager = new EnvManager(vars);
  const appEnv = new AppEnv(envManager);
  return new ApiClient(appEnv);
};

// Mock fetch function
let mockFetch: typeof fetch;
let originalFetch: typeof fetch;

Deno.test({
  name: "ApiClient - constructor accepts env context",
  fn() {
    const client = createTestApiClient({
      "LOGIC_APP_URL": "https://test.logic.app",
      "GITHUB_TOKEN_PLATFORM_REPO": "test-token",
    });

    assertEquals(typeof client, "object");
  },
});

Deno.test({
  name: "ApiClient - createWithLocalEnv handles ROSI environment",
  async fn() {
    const mockEnv = {
      get: (key: string) => {
        const vars: Record<string, string> = {
          "LOGIC_APP_URL": "https://rosi.logic.app",
          "GITHUB_TOKEN_PLATFORM_REPO": "rosi-token",
        };
        return vars[key] || undefined;
      },
    };

    const client = await ApiClient.createWithLocalEnv(mockEnv);
    assertEquals(typeof client, "object");
  },
});

Deno.test({
  name: "ApiClient - createWithLocalEnv handles local development",
  async fn() {
    // Test with no ROSI env context (simulating local development)
    const client = await ApiClient.createWithLocalEnv();
    assertEquals(typeof client, "object");

    // Test with regular object (simulating mixed scenario)
    const localEnv = { "LOGIC_APP_URL": "https://local.logic.app" };
    const client2 = await ApiClient.createWithLocalEnv(localEnv);
    assertEquals(typeof client2, "object");
  },
});

Deno.test({
  name: "ApiClient - fetchPRs successfully fetches GitHub PRs",
  async fn() {
    // Setup mock
    originalFetch = globalThis.fetch;
    mockFetch = (input: string | Request | URL, init?: RequestInit) => {
      assertEquals(input, "https://api.github.com/repos/Ailevate-LLC/platform/pulls?state=open");

      const headers = init?.headers as Record<string, string>;
      assertEquals(headers?.["Authorization"], "Bearer test-token");
      assertEquals(headers?.["Accept"], "application/vnd.github.v3+json");
      assertEquals(headers?.["User-Agent"], "Deploy2Dev-Slack-App");

      return Promise.resolve(
        new Response(
          JSON.stringify([
            { number: 123, title: "Test PR 1" },
            { number: 456, title: "Test PR 2" },
          ]),
          {
            status: 200,
            headers: { "Content-Type": "application/json" },
          },
        ),
      );
    };
    globalThis.fetch = mockFetch;

    try {
      const client = createTestApiClient({
        "GITHUB_TOKEN_PLATFORM_REPO": "test-token",
      });

      const result = await client.fetchPRs();

      assertEquals(result, ["123", "456", "main"]);
    } finally {
      globalThis.fetch = originalFetch;
    }
  },
});

Deno.test({
  name: "ApiClient - deployService successfully sends deployment request",
  async fn() {
    // Setup mock
    originalFetch = globalThis.fetch;
    mockFetch = (input: string | Request | URL, init?: RequestInit) => {
      assertEquals(input, "https://test.logic.app");
      assertEquals(init?.method, "POST");
      assertEquals((init?.headers as Record<string, string>)?.["Content-Type"], "application/json");

      const body = JSON.parse(init?.body as string);
      assertEquals(body.service, "test-service");
      assertEquals(body.prNumber, "123");
      assertEquals(body.who, "test-user");

      return Promise.resolve(
        new Response("Success", {
          status: 200,
        }),
      );
    };
    globalThis.fetch = mockFetch;

    try {
      const client = createTestApiClient({
        "LOGIC_APP_URL": "https://test.logic.app",
      });

      const result = await client.deployService({
        service: "test-service",
        prNumber: "123",
        who: "test-user",
      });

      assertEquals(result.success, true);
      assertEquals(result.message, "✅ Deployment triggered successfully!");
      assertEquals(result.statusCode, 200);
    } finally {
      globalThis.fetch = originalFetch;
    }
  },
});
