import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { resetLocalRateLimitsForTests } from "@/lib/rate-limit";
import { POST } from "./route";

const APP_ORIGIN = "https://somabuddy.test";
const DATASET_ID = "123e4567-e89b-42d3-a456-426614174000";
const ADMIN_TOKEN = "this-is-a-test-knowledge-admin-token-123";

function requestHeaders(ip = "198.51.100.27") {
  return new Headers({
    origin: APP_ORIGIN,
    "x-forwarded-for": ip,
    "x-knowledge-admin-token": ADMIN_TOKEN,
  });
}

function importRequest(formData: FormData, headers = requestHeaders()) {
  return new NextRequest(`${APP_ORIGIN}/api/knowledge/import`, {
    method: "POST",
    headers,
    body: formData,
  });
}

describe("POST /api/knowledge/import", () => {
  let fetchMock: ReturnType<typeof vi.fn<typeof fetch>>;

  beforeEach(() => {
    vi.stubEnv("NODE_ENV", "test");
    vi.stubEnv("APP_ORIGIN", APP_ORIGIN);
    vi.stubEnv("DIFY_BASE_URL", "https://dify.test/v1");
    vi.stubEnv("DIFY_KNOWLEDGE_API_KEY", "test-knowledge-key");
    vi.stubEnv("DIFY_KNOWLEDGE_BASE_ID", DATASET_ID);
    vi.stubEnv("KNOWLEDGE_ADMIN_TOKEN", ADMIN_TOKEN);
    vi.stubEnv("UPSTASH_REDIS_REST_URL", "");
    vi.stubEnv("UPSTASH_REDIS_REST_TOKEN", "");
    vi.stubEnv("RATE_LIMIT_HASH_SECRET", "");
    resetLocalRateLimitsForTests();

    fetchMock = vi.fn<typeof fetch>().mockResolvedValue(
      Response.json({
        batch: "batch-123",
        document: { id: "document-123", name: "lesson.pdf" },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    resetLocalRateLimitsForTests();
  });

  it("requires the admin token before sending a source to Dify", async () => {
    const formData = new FormData();
    formData.set("file", new File(["lesson"], "lesson.pdf", { type: "application/pdf" }));
    const headers = requestHeaders("198.51.100.28");
    headers.delete("x-knowledge-admin-token");

    const response = await POST(importRequest(formData, headers));

    expect(response.status).toBe(401);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("imports a supported document into the configured Dify Knowledge base", async () => {
    const formData = new FormData();
    formData.set("file", new File(["lesson"], "lesson.pdf", { type: "application/pdf" }));

    const response = await POST(importRequest(formData));

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({
      batchId: "batch-123",
      documentId: "document-123",
      name: "lesson.pdf",
    });
    const [url, options] = fetchMock.mock.calls[0];
    expect(String(url)).toBe(
      `https://dify.test/v1/datasets/${DATASET_ID}/document/create-by-file`,
    );
    expect(options?.headers).toMatchObject({
      Authorization: "Bearer test-knowledge-key",
    });
    expect((options?.body as FormData).get("file")).toBeInstanceOf(File);
  });

  it("rejects a forged admin token without contacting Dify", async () => {
    const formData = new FormData();
    formData.set("file", new File(["lesson"], "lesson.pdf", { type: "application/pdf" }));
    const headers = requestHeaders("198.51.100.29");
    headers.set("x-knowledge-admin-token", "incorrect-admin-token");

    const response = await POST(importRequest(formData, headers));

    expect(response.status).toBe(401);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
