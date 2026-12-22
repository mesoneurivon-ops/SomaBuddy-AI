import { NextRequest, NextResponse } from "next/server";
import { checkRateLimits } from "@/lib/rate-limit";
import { isAllowedOrigin } from "@/lib/request-origin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_AUDIO_BYTES = 10 * 1024 * 1024;
const MAX_MULTIPART_BYTES = MAX_AUDIO_BYTES + 64_000;
const MAX_JSON_BYTES = 48_000;
const MAX_TEXT_LENGTH = 10_000;
const USER_ID_PATTERN = /^[A-Za-z0-9_-]{1,128}$/;
const DAY_MS = 24 * 60 * 60 * 1_000;

const AUDIO_MIME_BY_EXTENSION: Record<string, string> = {
  amr: "audio/amr",
  m4a: "audio/m4a",
  mp3: "audio/mp3",
  mpga: "audio/mpga",
  wav: "audio/wav",
};

const AUDIO_MIMES_BY_EXTENSION: Record<string, Set<string>> = {
  amr: new Set(["audio/amr"]),
  m4a: new Set(["audio/m4a", "audio/x-m4a", "audio/mp4"]),
  mp3: new Set(["audio/mp3", "audio/mpeg"]),
  mpga: new Set(["audio/mpga", "audio/mpeg"]),
  wav: new Set(["audio/wav", "audio/wave", "audio/x-wav"]),
};

function jsonError(message: string, status: number, retryAfter?: number) {
  return NextResponse.json(
    { error: message },
    {
      status,
      headers: {
        "Cache-Control": "no-store",
        ...(retryAfter ? { "Retry-After": String(retryAfter) } : {}),
      },
    },
  );
}

function getClientIp(request: NextRequest): string {
  return (
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    request.headers.get("x-real-ip") ||
    "unknown"
  );
}

async function applyRateLimit(
  rules: Array<{
    scope: string;
    identity: string;
    limit: number;
    windowMs: number;
  }>,
): Promise<NextResponse | null> {
  try {
    const result = await checkRateLimits(rules);
    if (!result.allowed) {
      return jsonError(
        "Too many audio requests. Please wait before trying again.",
        429,
        result.retryAfterSeconds,
      );
    }
    return null;
  } catch {
    console.error("SomaBuddy audio rate-limit service is unavailable.");
    return jsonError(
      "Audio services are temporarily unavailable. Please try again later.",
      503,
    );
  }
}

function getDifyEndpoint(path: string): URL | Response {
  const baseUrl = process.env.DIFY_BASE_URL?.trim();
  const apiKey = process.env.DIFY_APP_API_KEY?.trim();
  if (!baseUrl || !apiKey) {
    return jsonError(
      "The learning assistant is not connected. Check the Dify server environment variables.",
      503,
    );
  }

  try {
    const base = new URL(baseUrl);
    if (
      base.protocol !== "https:" &&
      base.hostname !== "localhost" &&
      base.hostname !== "127.0.0.1"
    ) {
      return jsonError("DIFY_BASE_URL must use HTTPS.", 500);
    }
    return new URL(`${base.toString().replace(/\/+$/, "")}/${path}`);
  } catch {
    return jsonError("DIFY_BASE_URL is not a valid URL.", 500);
  }
}

function normalizeAudioType(file: File): string | null {
  const extension = file.name.split(".").pop()?.toLowerCase() ?? "";
  const declaredType = file.type.toLowerCase();
  const allowedTypes = AUDIO_MIMES_BY_EXTENSION[extension];
  if (!allowedTypes || (declaredType && !allowedTypes.has(declaredType))) {
    return null;
  }
  return AUDIO_MIME_BY_EXTENSION[extension];
}

function validateUser(user: string): string | null {
  return USER_ID_PATTERN.test(user)
    ? null
    : "The chat user identifier is invalid.";
}

async function transcribe(form: FormData) {
  if (form.get("action") !== "transcribe") {
    return jsonError("Choose a supported audio operation.", 400);
  }

  const user = String(form.get("user") ?? "");
  const file = form.get("file");
  const userError = validateUser(user);
  if (userError) return jsonError(userError, 400);
  if (
    !(file instanceof File) ||
    !file.size ||
    file.size > MAX_AUDIO_BYTES ||
    file.name.length > 255 ||
    /[\\/]/.test(file.name)
  ) {
    return jsonError("Choose an audio file that is 10 MB or smaller.", 415);
  }

  const audioType = normalizeAudioType(file);
  if (!audioType) {
    return jsonError("Use an MP3, M4A, WAV, AMR, or MPGA audio file.", 415);
  }

  const userLimit = await applyRateLimit([
    {
      scope: "audio-user",
      identity: user,
      limit: 12,
      windowMs: DAY_MS,
    },
  ]);
  if (userLimit) return userLimit;

  const endpoint = getDifyEndpoint("audio-to-text");
  if (endpoint instanceof Response) return endpoint;
  const apiKey = process.env.DIFY_APP_API_KEY?.trim();
  const upstreamForm = new FormData();
  upstreamForm.set("user", user);
  upstreamForm.set(
    "file",
    new File([file], file.name, { type: audioType }),
    file.name,
  );

  let upstream: Response;
  try {
    upstream = await fetch(endpoint, {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}` },
      body: upstreamForm,
      cache: "no-store",
      signal: AbortSignal.timeout(60_000),
    });
  } catch {
    console.error("SomaBuddy could not reach Dify audio transcription.");
    return jsonError("Audio transcription is unavailable. Please try again.", 502);
  }

  if (!upstream.ok) {
    console.error("Dify audio transcription returned:", upstream.status);
    return jsonError(
      "Audio transcription is unavailable. Check that Speech to Text is enabled in Dify.",
      502,
    );
  }

  const result = (await upstream.json().catch(() => null)) as
    | { text?: unknown }
    | null;
  if (!result || typeof result.text !== "string" || !result.text.trim()) {
    return jsonError("Dify returned no transcribed text. Try another recording.", 502);
  }
  if (result.text.length > MAX_TEXT_LENGTH) {
    return jsonError(
      "The transcription is too long to send as one message. Use a shorter recording.",
      413,
    );
  }

  return NextResponse.json(
    { text: result.text.trim() },
    { headers: { "Cache-Control": "no-store" } },
  );
}

async function readJsonBody(request: NextRequest): Promise<unknown> {
  const reader = request.body?.getReader();
  if (!reader) throw new Error("BODY_MISSING");

  const chunks: Uint8Array[] = [];
  let totalBytes = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    totalBytes += value.byteLength;
    if (totalBytes > MAX_JSON_BYTES) {
      await reader.cancel();
      throw new Error("BODY_TOO_LARGE");
    }
    chunks.push(value);
  }

  const bytes = new Uint8Array(totalBytes);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  try {
    return JSON.parse(new TextDecoder().decode(bytes));
  } catch {
    throw new Error("INVALID_JSON");
  }
}

async function synthesize(request: NextRequest) {
  const contentLength = Number(request.headers.get("content-length") ?? 0);
  if (Number.isFinite(contentLength) && contentLength > MAX_JSON_BYTES) {
    return jsonError("The text is too long to convert to speech.", 413);
  }

  let body: unknown;
  try {
    body = await readJsonBody(request);
  } catch (error) {
    return error instanceof Error && error.message === "BODY_TOO_LARGE"
      ? jsonError("The text is too long to convert to speech.", 413)
      : jsonError("The speech request must be valid JSON.", 400);
  }
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return jsonError("The speech request must be an object.", 400);
  }

  const payload = body as Record<string, unknown>;
  if (payload.action !== "synthesize") {
    return jsonError("Choose a supported audio operation.", 400);
  }
  const text = typeof payload.text === "string" ? payload.text.trim() : "";
  const user = typeof payload.user === "string" ? payload.user : "";
  const userError = validateUser(user);
  if (userError) return jsonError(userError, 400);
  if (!text || text.length > MAX_TEXT_LENGTH) {
    return jsonError(
      `The text must be between 1 and ${MAX_TEXT_LENGTH} characters.`,
      400,
    );
  }

  const userLimit = await applyRateLimit([
    {
      scope: "audio-user",
      identity: user,
      limit: 12,
      windowMs: DAY_MS,
    },
  ]);
  if (userLimit) return userLimit;

  const endpoint = getDifyEndpoint("text-to-audio");
  if (endpoint instanceof Response) return endpoint;
  const apiKey = process.env.DIFY_APP_API_KEY?.trim();

  const parametersEndpoint = getDifyEndpoint("parameters");
  if (parametersEndpoint instanceof Response) return parametersEndpoint;

  let parametersResponse: Response;
  try {
    parametersResponse = await fetch(parametersEndpoint, {
      headers: { Authorization: `Bearer ${apiKey}` },
      cache: "no-store",
      signal: AbortSignal.timeout(15_000),
    });
  } catch {
    console.error("SomaBuddy could not reach Dify app parameters.");
    return jsonError(
      "Text-to-speech settings could not be checked. Please try again.",
      502,
    );
  }
  if (!parametersResponse.ok) {
    console.error("Dify app parameters returned:", parametersResponse.status);
    return jsonError(
      "Dify app settings are unavailable. Check the app API key and published app.",
      502,
    );
  }

  const parameters = (await parametersResponse.json().catch(() => null)) as
    | {
        text_to_speech?: { enabled?: unknown; voice?: unknown };
      }
    | null;
  if (parameters?.text_to_speech?.enabled !== true) {
    return jsonError(
      "Text to Speech is not enabled in the published Dify app settings. Enable it under Features → Audio and publish the app.",
      503,
    );
  }
  const voice =
    typeof parameters.text_to_speech.voice === "string"
      ? parameters.text_to_speech.voice.trim()
      : "";
  if (!voice) {
    return jsonError(
      "No Text to Speech voice is configured in the published Dify app. Select a voice and publish the app.",
      503,
    );
  }

  let upstream: Response;
  try {
    upstream = await fetch(endpoint, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ text, user, voice }),
      cache: "no-store",
      signal: AbortSignal.timeout(60_000),
    });
  } catch {
    console.error("SomaBuddy could not reach Dify text-to-speech.");
    return jsonError("Spoken replies are unavailable. Please try again.", 502);
  }

  if (!upstream.ok || !upstream.body) {
    const errorResult = (await upstream.json().catch(() => null)) as
      | { code?: unknown }
      | null;
    const errorCode =
      typeof errorResult?.code === "string" ? errorResult.code : "";
    console.error("Dify text-to-speech returned:", upstream.status, errorCode);
    const message =
      errorCode === "provider_not_initialize"
        ? "Dify has no default Text to Speech model configured. Configure a model and credentials in the Dify workspace."
        : errorCode === "provider_quota_exceeded"
          ? "The configured Text to Speech provider has reached its quota."
          : errorCode === "model_currently_not_support"
            ? "The configured Dify model does not support Text to Speech."
            : errorCode === "invalid_param"
              ? "Dify could not use the configured Text to Speech voice. Choose a supported voice and publish the app."
              : "Spoken replies are unavailable. Check the published Dify app and its Text to Speech provider.";
    return jsonError(
      message,
      502,
    );
  }
  const contentType = upstream.headers.get("content-type")?.split(";")[0] ?? "";
  if (!contentType.startsWith("audio/")) {
    return jsonError("Dify returned an unsupported audio format.", 502);
  }

  return new Response(upstream.body, {
    headers: {
      "Content-Type": contentType,
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

export async function POST(request: NextRequest) {
  if (!isAllowedOrigin(request)) {
    return jsonError("This request could not be verified.", 403);
  }

  const ipLimit = await applyRateLimit([
    {
      scope: "audio-ip",
      identity: getClientIp(request),
      limit: 30,
      windowMs: 60 * 60 * 1_000,
    },
  ]);
  if (ipLimit) return ipLimit;

  const contentType = (request.headers.get("content-type") ?? "").toLowerCase();
  if (contentType.includes("multipart/form-data")) {
    const contentLength = Number(request.headers.get("content-length") ?? 0);
    if (Number.isFinite(contentLength) && contentLength > MAX_MULTIPART_BYTES) {
      return jsonError("Choose an audio file that is 10 MB or smaller.", 413);
    }
    let form: FormData;
    try {
      form = await request.formData();
    } catch {
      return jsonError("The submitted audio form is invalid.", 400);
    }
    return transcribe(form);
  }
  if (contentType.includes("application/json")) return synthesize(request);
  return jsonError("Send audio as multipart form data or speech text as JSON.", 415);
}
