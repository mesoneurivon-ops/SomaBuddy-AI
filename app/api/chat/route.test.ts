import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "./route";
import { resetLocalRateLimitsForTests } from "@/lib/rate-limit";

const APP_ORIGIN = "https://somabuddy.test";
const CLIENT_IP = "198.51.100.27";

function streamingResponse() {
  return new Response(
    'event: message\ndata: {"event":"message","answer":"A streamed answer.","conversation_id":"dify-conversation-1"}\n\n',
    {
      headers: { "Content-Type": "text/event-stream" },
    },
  );
}

function requestHeaders(ip = CLIENT_IP) {
  return new Headers({
    origin: APP_ORIGIN,
    "x-forwarded-for": ip,
  });
}

function jsonRequest(
  body: Record<string, unknown>,
  options: { ip?: string; origin?: string; host?: string } = {},
) {
  const headers = requestHeaders(options.ip);
  headers.set("content-type", "application/json");
  if (options.origin) headers.set("origin", options.origin);
  if (options.host) headers.set("host", options.host);

  return new NextRequest(`${APP_ORIGIN}/api/chat`, {
    method: "POST",
    headers,
    body: JSON.stringify(body),
  });
}

function formRequest(formData: FormData, ip = CLIENT_IP) {
  return new NextRequest(`${APP_ORIGIN}/api/chat`, {
    method: "POST",
    headers: requestHeaders(ip),
    body: formData,
  });
}

describe("POST /api/chat", () => {
  let fetchMock: ReturnType<typeof vi.fn<typeof fetch>>;

  beforeEach(() => {
    vi.stubEnv("NODE_ENV", "test");
    vi.stubEnv("APP_ORIGIN", APP_ORIGIN);
    vi.stubEnv("DIFY_BASE_URL", "https://dify.test/v1");
    vi.stubEnv("DIFY_APP_API_KEY", "test-dify-key");
    vi.stubEnv("UPSTASH_REDIS_REST_URL", "");
    vi.stubEnv("UPSTASH_REDIS_REST_TOKEN", "");
    vi.stubEnv("RATE_LIMIT_HASH_SECRET", "");
    resetLocalRateLimitsForTests();

    fetchMock = vi.fn<typeof fetch>().mockResolvedValue(streamingResponse());
    vi.stubGlobal("fetch", fetchMock);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    resetLocalRateLimitsForTests();
  });

  it("streams Dify output and forwards the selected subject and conversation ID", async () => {
    const response = await POST(
      jsonRequest({
        query: "Explain algebra.",
        user: "browser-user-id",
        conversation_id: "dify-existing-1",
        subject: "Mathematics",
      }),
    );

    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toContain("text/event-stream");
    await expect(response.text()).resolves.toContain("A streamed answer.");

    const [url, options] = fetchMock.mock.calls[0];
    expect(String(url)).toBe("https://dify.test/v1/chat-messages");
    expect(options?.headers).toMatchObject({
      Authorization: "Bearer test-dify-key",
    });
    const payload = JSON.parse(String(options?.body)) as {
      query: string;
      user: string;
      conversation_id: string;
      response_mode: string;
    };
    expect(payload.query).toContain("CURRENT LEARNING SUBJECT: Mathematics.");
    expect(payload.query).toContain("Student's message:\nExplain algebra.");
    expect(payload.user).toBe("browser-user-id");
    expect(payload.conversation_id).toBe("dify-existing-1");
    expect(payload.response_mode).toBe("streaming");
  });

  it("uploads a selected photo to Dify before attaching its upload ID to chat", async () => {
    fetchMock
      .mockResolvedValueOnce(Response.json({ id: "dify-upload-42" }))
      .mockResolvedValueOnce(streamingResponse());
    const formData = new FormData();
    formData.set("query", "What is shown here?");
    formData.set("user", "browser-user-id");
    formData.set("conversation_id", "");
    formData.set("subject", "Biology");
    formData.set(
      "image",
      new File(
        [new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10])],
        "leaf.jpg",
        { type: "image/jpeg" },
      ),
    );

    const response = await POST(formRequest(formData, "198.51.100.28"));

    expect(response.status).toBe(200);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    const [uploadUrl, uploadOptions] = fetchMock.mock.calls[0];
    expect(String(uploadUrl)).toBe("https://dify.test/v1/files/upload");
    const uploadBody = uploadOptions?.body as FormData;
    expect(uploadBody.get("user")).toBe("browser-user-id");
    expect(uploadBody.get("file")).toBeInstanceOf(File);

    const chatPayload = JSON.parse(
      String(fetchMock.mock.calls[1][1]?.body),
    ) as {
      query: string;
      files: Array<{
        type: string;
        transfer_method: string;
        upload_file_id: string;
      }>;
    };
    expect(chatPayload.query).toContain("CURRENT LEARNING SUBJECT: Biology.");
    expect(chatPayload.files).toEqual([
      {
        type: "image",
        transfer_method: "local_file",
        upload_file_id: "dify-upload-42",
      },
    ]);
  });

  it.each([
    {
      filename: "lesson.pdf",
      mimeType: "application/pdf",
      expectedType: "document",
    },
    {
      filename: "question.mp3",
      mimeType: "audio/mpeg",
      expectedType: "audio",
    },
  ])("uploads $expectedType files to Dify before chat", async ({
    filename,
    mimeType,
    expectedType,
  }) => {
    fetchMock
      .mockResolvedValueOnce(Response.json({ id: "dify-upload-file" }))
      .mockResolvedValueOnce(streamingResponse());
    const formData = new FormData();
    formData.set("query", "Help me learn from this.");
    formData.set("user", "browser-user-id");
    formData.set("conversation_id", "");
    formData.set("subject", "");
    formData.set(
      "file",
      new File(["sample content"], filename, { type: mimeType }),
    );

    const response = await POST(formRequest(formData, "198.51.100.29"));

    expect(response.status).toBe(200);
    const upstreamForm = fetchMock.mock.calls[0][1]?.body as FormData;
    expect((upstreamForm.get("file") as File).name).toBe(filename);

    const chatPayload = JSON.parse(
      String(fetchMock.mock.calls[1][1]?.body),
    ) as {
      files: Array<{
        type: string;
        transfer_method: string;
        upload_file_id: string;
      }>;
    };
    expect(chatPayload.files).toEqual([
      {
        type: expectedType,
        transfer_method: "local_file",
        upload_file_id: "dify-upload-file",
      },
    ]);
  });

  it("allows a same-host request when APP_ORIGIN is configured to a stale alias", async () => {
    vi.stubEnv("APP_ORIGIN", "https://old.somabuddy.test");

    const response = await POST(
      jsonRequest(
        {
          query: "Who is Jensen Huang?",
          user: "browser-user-id",
          subject: null,
        },
        { ip: "198.51.100.35", host: new URL(APP_ORIGIN).host },
      ),
    );

    expect(response.status).toBe(200);
    expect(fetchMock).toHaveBeenCalledOnce();
  });

  it("rejects an invalid origin, subject, image signature, and oversized JSON body", async () => {
    const invalidOrigin = await POST(
      jsonRequest(
        { query: "Hello", user: "browser-user-id", subject: null },
        { origin: "https://attacker.example", ip: "198.51.100.30" },
      ),
    );
    expect(invalidOrigin.status).toBe(403);

    const invalidSubject = await POST(
      jsonRequest(
        { query: "Hello", user: "browser-user-id", subject: "Not a subject" },
        { ip: "198.51.100.31" },
      ),
    );
    expect(invalidSubject.status).toBe(400);

    const invalidImage = new FormData();
    invalidImage.set("query", "Read this image");
    invalidImage.set("user", "browser-user-id");
    invalidImage.set("subject", "");
    invalidImage.set(
      "image",
      new File([new Uint8Array([0x00, 0x01, 0x02])], "fake.jpg", {
        type: "image/jpeg",
      }),
    );
    const invalidImageResponse = await POST(
      formRequest(invalidImage, "198.51.100.32"),
    );
    expect(invalidImageResponse.status).toBe(415);

    const oversizedBody = await POST(
      jsonRequest(
        {
          query: "x".repeat(49_000),
          user: "browser-user-id",
          subject: null,
        },
        { ip: "198.51.100.33" },
      ),
    );
    expect(oversizedBody.status).toBe(413);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("returns 429 with Retry-After after the per-IP request limit", async () => {
    const ip = "198.51.100.34";
    let response: Response | undefined;

    for (let requestNumber = 0; requestNumber < 61; requestNumber += 1) {
      response = await POST(
        new NextRequest(`${APP_ORIGIN}/api/chat`, {
          method: "POST",
          headers: requestHeaders(ip),
          body: "unsupported",
        }),
      );
    }

    expect(response?.status).toBe(429);
    expect(Number(response?.headers.get("retry-after"))).toBeGreaterThan(0);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("applies a supplemental quota to the browser ID without treating it as authentication", async () => {
    vi.stubEnv("DIFY_BASE_URL", "");
    vi.stubEnv("DIFY_APP_API_KEY", "");
    let response: Response | undefined;

    for (let requestNumber = 1; requestNumber <= 13; requestNumber += 1) {
      response = await POST(
        jsonRequest(
          {
            query: "Hello",
            user: "same-browser-id",
            subject: null,
          },
          { ip: `198.51.100.${requestNumber}` },
        ),
      );
    }

    expect(response?.status).toBe(429);
    expect(Number(response?.headers.get("retry-after"))).toBeGreaterThan(0);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("enforces the global daily usage cap across browser IDs", async () => {
    vi.stubEnv("CHAT_GLOBAL_DAILY_LIMIT", "1");
    vi.stubEnv("DIFY_BASE_URL", "");
    vi.stubEnv("DIFY_APP_API_KEY", "");

    const first = await POST(
      jsonRequest({
        query: "First request",
        user: "first-browser-id",
        subject: null,
      }),
    );
    const second = await POST(
      jsonRequest({
        query: "Second request",
        user: "second-browser-id",
        subject: null,
      }),
    );

    expect(first.status).toBe(503);
    expect(second.status).toBe(429);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("fails closed in production when the shared quota store is not configured", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.spyOn(console, "error").mockImplementation(() => {});

    const response = await POST(
      jsonRequest(
        { query: "Hello", user: "browser-user-id", subject: null },
        { ip: "198.51.100.35" },
      ),
    );

    expect(response.status).toBe(503);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
