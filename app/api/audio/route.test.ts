import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { resetLocalRateLimitsForTests } from "@/lib/rate-limit";
import { POST } from "./route";

const APP_ORIGIN = "https://somabuddy.test";
const CLIENT_IP = "198.51.100.27";

function requestHeaders(ip = CLIENT_IP) {
  return new Headers({
    origin: APP_ORIGIN,
    "x-forwarded-for": ip,
  });
}

function audioFormRequest(formData: FormData) {
  return new NextRequest(`${APP_ORIGIN}/api/audio`, {
    method: "POST",
    headers: requestHeaders(),
    body: formData,
  });
}

function speechRequest(body: Record<string, unknown>) {
  const headers = requestHeaders();
  headers.set("content-type", "application/json");
  return new NextRequest(`${APP_ORIGIN}/api/audio`, {
    method: "POST",
    headers,
    body: JSON.stringify(body),
  });
}

describe("POST /api/audio", () => {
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

    fetchMock = vi.fn<typeof fetch>().mockResolvedValue(
      Response.json({ text: "What is photosynthesis?" }),
    );
    vi.stubGlobal("fetch", fetchMock);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    resetLocalRateLimitsForTests();
  });

  it("transcribes supported audio through Dify and returns the text", async () => {
    const formData = new FormData();
    formData.set("action", "transcribe");
    formData.set("user", "browser-user-id");
    formData.set(
      "file",
      new File(["audio bytes"], "question.mp3", { type: "audio/mpeg" }),
    );

    const response = await POST(audioFormRequest(formData));

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({
      text: "What is photosynthesis?",
    });
    const [url, options] = fetchMock.mock.calls[0];
    expect(String(url)).toBe("https://dify.test/v1/audio-to-text");
    expect(options?.headers).toMatchObject({
      Authorization: "Bearer test-dify-key",
    });
    const upstreamForm = options?.body as FormData;
    expect(upstreamForm.get("user")).toBe("browser-user-id");
    expect((upstreamForm.get("file") as File).type).toBe("audio/mp3");
  });

  it("proxies generated audio bytes from Dify", async () => {
    fetchMock.mockResolvedValueOnce(
      Response.json({
        text_to_speech: { enabled: true, voice: "alloy" },
      }),
    ).mockResolvedValueOnce(
      new Response(new Uint8Array([0x49, 0x44, 0x33]), {
        headers: { "Content-Type": "audio/mpeg" },
      }),
    );

    const response = await POST(
      speechRequest({
        action: "synthesize",
        text: "A short spoken answer.",
        user: "browser-user-id",
      }),
    );

    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe("audio/mpeg");
    expect(new Uint8Array(await response.arrayBuffer())).toEqual(
      new Uint8Array([0x49, 0x44, 0x33]),
    );
    const [url] = fetchMock.mock.calls[0];
    expect(String(url)).toBe("https://dify.test/v1/parameters");
    const [speechUrl, speechOptions] = fetchMock.mock.calls[1];
    expect(String(speechUrl)).toBe("https://dify.test/v1/text-to-audio");
    expect(JSON.parse(String(speechOptions?.body))).toEqual({
      text: "A short spoken answer.",
      user: "browser-user-id",
      voice: "alloy",
    });
  });

  it("explains when Text to Speech is disabled in published Dify settings", async () => {
    fetchMock.mockResolvedValueOnce(
      Response.json({
        text_to_speech: { enabled: false, voice: "alloy" },
      }),
    );

    const response = await POST(
      speechRequest({
        action: "synthesize",
        text: "A short spoken answer.",
        user: "browser-user-id",
      }),
    );

    expect(response.status).toBe(503);
    await expect(response.json()).resolves.toMatchObject({
      error: expect.stringContaining("published Dify app settings"),
    });
    expect(fetchMock).toHaveBeenCalledOnce();
  });

  it("rejects untrusted origins and unsupported audio before calling Dify", async () => {
    const badOriginHeaders = requestHeaders("198.51.100.28");
    badOriginHeaders.set("origin", "https://attacker.example");
    const badOrigin = await POST(
      new NextRequest(`${APP_ORIGIN}/api/audio`, {
        method: "POST",
        headers: badOriginHeaders,
        body: JSON.stringify({
          action: "synthesize",
          text: "Hello",
          user: "browser-user-id",
        }),
      }),
    );
    expect(badOrigin.status).toBe(403);

    const formData = new FormData();
    formData.set("action", "transcribe");
    formData.set("user", "browser-user-id");
    formData.set(
      "file",
      new File(["not audio"], "question.exe", { type: "application/octet-stream" }),
    );
    const unsupported = await POST(audioFormRequest(formData));

    expect(unsupported.status).toBe(415);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
