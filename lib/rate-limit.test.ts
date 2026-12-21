import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  checkRateLimits,
  resetLocalRateLimitsForTests,
} from "./rate-limit";

describe("checkRateLimits", () => {
  beforeEach(() => {
    vi.stubEnv("NODE_ENV", "test");
    vi.stubEnv("UPSTASH_REDIS_REST_URL", "");
    vi.stubEnv("UPSTASH_REDIS_REST_TOKEN", "");
    vi.stubEnv("RATE_LIMIT_HASH_SECRET", "");
    resetLocalRateLimitsForTests();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    resetLocalRateLimitsForTests();
  });

  it("allows requests up to the configured count and returns a retry delay", async () => {
    const rule = {
      scope: "test-minute",
      identity: crypto.randomUUID(),
      limit: 2,
      windowMs: 60_000,
    };

    await expect(checkRateLimits([rule])).resolves.toEqual({
      allowed: true,
      retryAfterSeconds: 0,
    });
    await expect(checkRateLimits([rule])).resolves.toEqual({
      allowed: true,
      retryAfterSeconds: 0,
    });

    const limited = await checkRateLimits([rule]);
    expect(limited.allowed).toBe(false);
    expect(limited.retryAfterSeconds).toBeGreaterThan(0);
  });

  it("uses the shared Redis store in production and maps its decision", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("UPSTASH_REDIS_REST_URL", "https://redis.example");
    vi.stubEnv("UPSTASH_REDIS_REST_TOKEN", "test-token");
    vi.stubEnv("RATE_LIMIT_HASH_SECRET", "test-hash-secret");
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(
      Response.json({ result: [0, 2_500] }),
    );
    vi.stubGlobal("fetch", fetchMock);

    const result = await checkRateLimits([
      {
        scope: "test-user",
        identity: "browser-id-not-auth",
        limit: 4,
        windowMs: 60_000,
      },
    ]);

    expect(result).toEqual({ allowed: false, retryAfterSeconds: 3 });
    const [url, options] = fetchMock.mock.calls[0];
    expect(String(url)).toBe("https://redis.example/");
    expect(options?.headers).toMatchObject({
      Authorization: "Bearer test-token",
    });
    const redisCommand = JSON.parse(String(options?.body)) as string[];
    expect(redisCommand[0]).toBe("EVAL");
    expect(redisCommand).not.toContain("browser-id-not-auth");
  });

  it("fails closed in production when shared rate-limit configuration is missing", async () => {
    vi.stubEnv("NODE_ENV", "production");

    await expect(
      checkRateLimits([
        {
          scope: "test-ip",
          identity: "192.0.2.1",
          limit: 2,
          windowMs: 60_000,
        },
      ]),
    ).rejects.toThrow("shared rate-limit store");
  });
});
