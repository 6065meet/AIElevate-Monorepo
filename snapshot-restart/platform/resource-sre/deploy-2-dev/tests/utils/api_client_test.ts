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

Deno.test({
  name: "ApiClient - getAzdoPipelineId successfully fetches pipeline ID",
  async fn() {
    originalFetch = globalThis.fetch;
    mockFetch = (input: string | Request | URL, init?: RequestInit) => {
      const url = String(input);
      assertEquals(
        url,
        "https://dev.azure.com/ailevate/Platform/_apis/build/definitions?name=service-ai-data&api-version=7.0",
      );

      const headers = init?.headers as Record<string, string>;
      assertEquals(headers?.["Content-Type"], "application/json");

      return Promise.resolve(
        new Response(
          JSON.stringify({
            value: [
              { id: 123, name: "service-ai-data" },
            ],
          }),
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
        "AZDO_PAT": "test-azdo-token",
      });

      const result = await client.getAzdoPipelineId("service-ai-data");

      assertEquals(result, 123);
    } finally {
      globalThis.fetch = originalFetch;
    }
  },
});

Deno.test({
  name: "ApiClient - getAzdoPipelineId returns null when no pipeline found",
  async fn() {
    originalFetch = globalThis.fetch;
    mockFetch = (_input: string | Request | URL, _init?: RequestInit) => {
      return Promise.resolve(
        new Response(
          JSON.stringify({
            value: [],
          }),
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
        "AZDO_PAT": "test-azdo-token",
      });

      const result = await client.getAzdoPipelineId("non-existent-service");

      assertEquals(result, null);
    } finally {
      globalThis.fetch = originalFetch;
    }
  },
});

Deno.test({
  name: "ApiClient - getAzdoPipelineId returns null when AZDO_PAT not configured",
  async fn() {
    const client = createTestApiClient({});

    const result = await client.getAzdoPipelineId("service-ai-data");

    assertEquals(result, null);
  },
});

Deno.test({
  name: "ApiClient - getAzdoPipelineId handles API errors gracefully",
  async fn() {
    originalFetch = globalThis.fetch;
    mockFetch = (_input: string | Request | URL, _init?: RequestInit) => {
      return Promise.resolve(
        new Response("Internal Server Error", {
          status: 500,
        }),
      );
    };
    globalThis.fetch = mockFetch;

    try {
      const client = createTestApiClient({
        "AZDO_PAT": "test-azdo-token",
      });

      const result = await client.getAzdoPipelineId("service-ai-data");

      assertEquals(result, null);
    } finally {
      globalThis.fetch = originalFetch;
    }
  },
});

Deno.test({
  name: "ApiClient - getLatestSuccessfulBuild fetches build for main branch",
  async fn() {
    originalFetch = globalThis.fetch;
    mockFetch = (input: string | Request | URL, init?: RequestInit) => {
      const url = String(input);
      assertEquals(
        url,
        "https://dev.azure.com/ailevate/Platform/_apis/build/builds?definitions=123&branchName=refs%2Fheads%2Fmain&statusFilter=completed&resultFilter=succeeded&$top=1&api-version=7.0",
      );

      const headers = init?.headers as Record<string, string>;
      assertEquals(headers?.["Content-Type"], "application/json");

      return Promise.resolve(
        new Response(
          JSON.stringify({
            value: [
              {
                id: 456,
                buildNumber: "20231215.1",
                sourceVersion: "abc123def456",
                sourceBranch: "refs/heads/main",
              },
            ],
          }),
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
        "AZDO_PAT": "test-azdo-token",
      });

      const result = await client.getLatestSuccessfulBuild(123, "main");

      assertEquals(result, {
        buildId: "456",
        commitSha: "abc123def456",
        branchName: "main",
      });
    } finally {
      globalThis.fetch = originalFetch;
    }
  },
});

Deno.test({
  name: "ApiClient - getLatestSuccessfulBuild fetches build for PR branch",
  async fn() {
    originalFetch = globalThis.fetch;
    mockFetch = (input: string | Request | URL, _init?: RequestInit) => {
      const url = String(input);
      assertEquals(
        url,
        "https://dev.azure.com/ailevate/Platform/_apis/build/builds?definitions=123&branchName=refs%2Fpull%2F2650%2Fmerge&statusFilter=completed&resultFilter=succeeded&$top=1&api-version=7.0",
      );

      return Promise.resolve(
        new Response(
          JSON.stringify({
            value: [
              {
                id: 789,
                buildNumber: "20231216.5",
                sourceVersion: "xyz789abc123",
                sourceBranch: "refs/pull/2650/merge",
              },
            ],
          }),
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
        "AZDO_PAT": "test-azdo-token",
      });

      const result = await client.getLatestSuccessfulBuild(123, "2650");

      assertEquals(result, {
        buildId: "789",
        commitSha: "xyz789abc123",
        branchName: "refs/pull/2650/merge",
      });
    } finally {
      globalThis.fetch = originalFetch;
    }
  },
});

Deno.test({
  name: "ApiClient - getLatestSuccessfulBuild returns null when no builds found",
  async fn() {
    originalFetch = globalThis.fetch;
    mockFetch = (_input: string | Request | URL, _init?: RequestInit) => {
      return Promise.resolve(
        new Response(
          JSON.stringify({
            value: [],
          }),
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
        "AZDO_PAT": "test-azdo-token",
      });

      const result = await client.getLatestSuccessfulBuild(123, "9999");

      assertEquals(result, null);
    } finally {
      globalThis.fetch = originalFetch;
    }
  },
});

Deno.test({
  name: "ApiClient - getLatestSuccessfulBuild returns null when AZDO_PAT not configured",
  async fn() {
    const client = createTestApiClient({});

    const result = await client.getLatestSuccessfulBuild(123, "main");

    assertEquals(result, null);
  },
});

Deno.test({
  name: "ApiClient - getLatestSuccessfulBuild handles API errors gracefully",
  async fn() {
    originalFetch = globalThis.fetch;
    mockFetch = (_input: string | Request | URL, _init?: RequestInit) => {
      return Promise.resolve(
        new Response("Unauthorized", {
          status: 401,
        }),
      );
    };
    globalThis.fetch = mockFetch;

    try {
      const client = createTestApiClient({
        "AZDO_PAT": "test-azdo-token",
      });

      const result = await client.getLatestSuccessfulBuild(123, "main");

      assertEquals(result, null);
    } finally {
      globalThis.fetch = originalFetch;
    }
  },
});

Deno.test({
  name: "ApiClient - getLatestSuccessfulBuild uses custom AZDO org and project",
  async fn() {
    originalFetch = globalThis.fetch;
    mockFetch = (input: string | Request | URL, _init?: RequestInit) => {
      const url = String(input);
      assertEquals(
        url.startsWith("https://dev.azure.com/customorg/CustomProject/_apis/build/builds"),
        true,
      );

      return Promise.resolve(
        new Response(
          JSON.stringify({
            value: [],
          }),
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
        "AZDO_PAT": "test-azdo-token",
        "AZDO_ORG": "customorg",
        "AZDO_PROJECT": "CustomProject",
      });

      await client.getLatestSuccessfulBuild(123, "main");
    } finally {
      globalThis.fetch = originalFetch;
    }
  },
});
