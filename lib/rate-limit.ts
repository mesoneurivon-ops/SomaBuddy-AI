import { createHmac } from "node:crypto";

export type RateLimitRule = {
  scope: string;
  identity: string;
  limit: number;
  windowMs: number;
};

export type RateLimitResult = {
  allowed: boolean;
  retryAfterSeconds: number;
};

type LocalCounter = {
  count: number;
  expiresAt: number;
};

const localCounters = new Map<string, LocalCounter>();
const DEVELOPMENT_HASH_SECRET = "somabuddy-local-rate-limit-only";
const RATE_LIMIT_SCRIPT = `
for i, key in ipairs(KEYS) do
  local current = tonumber(redis.call("GET", key) or "0")
  local limit = tonumber(ARGV[(i - 1) * 2 + 1])
  if current >= limit then
    local ttl = redis.call("PTTL", key)
    if ttl < 1 then
      ttl = tonumber(ARGV[(i - 1) * 2 + 2])
    end
    return {0, ttl}
  end
end

for i, key in ipairs(KEYS) do
  local count = redis.call("INCR", key)
  if count == 1 then
    redis.call("PEXPIRE", key, tonumber(ARGV[(i - 1) * 2 + 2]))
  end
end

return {1, 0}
`;

class RateLimitStoreError extends Error {
  constructor() {
    super("The shared rate-limit store is unavailable or misconfigured.");
    this.name = "RateLimitStoreError";
  }
}

function storedKey(rule: RateLimitRule, secret: string) {
  const digest = createHmac("sha256", secret)
    .update(`${rule.scope}\0${rule.identity}`)
    .digest("hex");

  return `somabuddy:quota:v1:${rule.scope}:${digest}`;
}

function validateRules(rules: RateLimitRule[]) {
  if (!rules.length || rules.length > 10) {
    throw new Error("Provide between one and ten rate-limit rules.");
  }

  for (const rule of rules) {
    if (
      !rule.scope ||
      !rule.identity ||
      !Number.isSafeInteger(rule.limit) ||
      rule.limit < 1 ||
      !Number.isSafeInteger(rule.windowMs) ||
      rule.windowMs < 1
    ) {
      throw new Error("A rate-limit rule is invalid.");
    }
  }
}

function checkLocalLimits(
  rules: RateLimitRule[],
  secret: string,
): RateLimitResult {
  const now = Date.now();
  const keys = rules.map((rule) => storedKey(rule, secret));

  if (localCounters.size > 5_000) {
    for (const [key, counter] of localCounters) {
      if (counter.expiresAt <= now) localCounters.delete(key);
    }
  }

  for (const [index, rule] of rules.entries()) {
    const key = keys[index];
    const current = localCounters.get(key);

    if (current && current.expiresAt > now && current.count >= rule.limit) {
      return {
        allowed: false,
        retryAfterSeconds: Math.max(
          1,
          Math.ceil((current.expiresAt - now) / 1_000),
        ),
      };
    }
  }

  for (const [index, rule] of rules.entries()) {
    const key = keys[index];
    const current = localCounters.get(key);

    if (!current || current.expiresAt <= now) {
      localCounters.set(key, {
        count: 1,
        expiresAt: now + rule.windowMs,
      });
    } else {
      current.count += 1;
    }
  }

  return { allowed: true, retryAfterSeconds: 0 };
}

async function checkSharedLimits(
  rules: RateLimitRule[],
  url: string,
  token: string,
  secret: string,
): Promise<RateLimitResult> {
  let endpoint: URL;

  try {
    endpoint = new URL(url);
  } catch {
    throw new RateLimitStoreError();
  }

  if (endpoint.protocol !== "https:") {
    throw new RateLimitStoreError();
  }

  const keys = rules.map((rule) => storedKey(rule, secret));
  const argumentsList = rules.flatMap((rule) => [
    String(rule.limit),
    String(rule.windowMs),
  ]);
  let response: Response;

  try {
    response = await fetch(endpoint, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify([
        "EVAL",
        RATE_LIMIT_SCRIPT,
        String(keys.length),
        ...keys,
        ...argumentsList,
      ]),
      cache: "no-store",
      signal: AbortSignal.timeout(3_000),
    });
  } catch {
    throw new RateLimitStoreError();
  }

  if (!response.ok) throw new RateLimitStoreError();

  let result: unknown;

  try {
    result = await response.json();
  } catch {
    throw new RateLimitStoreError();
  }

  if (
    !result ||
    typeof result !== "object" ||
    !("result" in result) ||
    !Array.isArray(result.result) ||
    result.result.length < 2
  ) {
    throw new RateLimitStoreError();
  }

  const [allowed, retryAfterMs] = result.result;

  if (
    (allowed !== 0 && allowed !== 1) ||
    typeof retryAfterMs !== "number" ||
    !Number.isFinite(retryAfterMs)
  ) {
    throw new RateLimitStoreError();
  }

  return {
    allowed: allowed === 1,
    retryAfterSeconds:
      allowed === 1 ? 0 : Math.max(1, Math.ceil(retryAfterMs / 1_000)),
  };
}

export async function checkRateLimits(
  rules: RateLimitRule[],
): Promise<RateLimitResult> {
  validateRules(rules);

  const url = process.env.UPSTASH_REDIS_REST_URL?.trim();
  const token = process.env.UPSTASH_REDIS_REST_TOKEN?.trim();
  const secret = process.env.RATE_LIMIT_HASH_SECRET?.trim();
  const hasSharedConfig = Boolean(url || token);

  if (!hasSharedConfig && process.env.NODE_ENV !== "production") {
    return checkLocalLimits(
      rules,
      process.env.RATE_LIMIT_HASH_SECRET || DEVELOPMENT_HASH_SECRET,
    );
  }

  if (!url || !token || !secret) throw new RateLimitStoreError();
  return checkSharedLimits(rules, url, token, secret);
}

export function resetLocalRateLimitsForTests() {
  localCounters.clear();
}
