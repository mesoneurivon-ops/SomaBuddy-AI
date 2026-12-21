
import { NextRequest, NextResponse } from "next/server";
import { isSubject } from "@/lib/subjects";
import { buildSubjectAwareQuery } from "@/lib/subject-context";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_BODY_BYTES = 48_000;
const MAX_QUERY_LENGTH = 10_000;
const ID_PATTERN = /^[A-Za-z0-9_-]{1,128}$/;
const REQUEST_TIMEOUT_MS = 120_000;

function jsonError(message: string, status: number) {
  return NextResponse.json(
    { error: message },
    {
      status,
      headers: { "Cache-Control": "no-store" },
    },
  );
}

function isAllowedOrigin(request: NextRequest): boolean {
  const origin = request.headers.get("origin");

  // Non-browser requests may omit Origin.
  if (!origin) console.log("[SomaBuddy origin check]", {
  requestOrigin: request.headers.get("origin"),
  requestHost: request.headers.get("host"),
  configuredAppOrigin: process.env.APP_ORIGIN,
}); return true;

  try {
    const parsedOrigin = new URL(origin);

    if (
      parsedOrigin.protocol !== "https:" &&
      parsedOrigin.hostname !== "localhost" &&
      parsedOrigin.hostname !== "127.0.0.1"
    ) {
      return false;
    }

    // Configure this to the exact public website origin.
    const configuredOrigin =
      process.env.APP_ORIGIN?.trim().replace(/\/+$/, "");

    if (configuredOrigin) {
      return parsedOrigin.origin === configuredOrigin;
    }

    // Development fallback: compare with the request host.
    const host = request.headers.get("host");

    if (!host) return false;
    return parsedOrigin.host.toLowerCase() === host.toLowerCase();
  } catch {
    return false;
  }
}

async function readRequestBody(request: NextRequest): Promise<unknown> {
  const reader = request.body?.getReader();

  if (!reader) {
    throw new Error("BODY_MISSING");
  }

  const chunks: Uint8Array[] = [];
  let totalBytes = 0;

  while (true) {
    const { done, value } = await reader.read();

    if (done) break;

    totalBytes += value.byteLength;

    if (totalBytes > MAX_BODY_BYTES) {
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

export async function POST(request: NextRequest) {
  if (!isAllowedOrigin(request)) {
    return jsonError("This request could not be verified.", 403);
  }

  const contentType = request.headers.get("content-type") ?? "";

  if (!contentType.toLowerCase().includes("application/json")) {
    return jsonError("Send the message as JSON.", 415);
  }

  const contentLength = Number(
    request.headers.get("content-length") ?? 0,
  );

  if (
    Number.isFinite(contentLength) &&
    contentLength > MAX_BODY_BYTES
  ) {
    return jsonError("The request is too large.", 413);
  }

  let body: unknown;

  try {
    body = await readRequestBody(request);
  } catch (error) {
    const code = error instanceof Error ? error.message : "";

    if (code === "BODY_TOO_LARGE") {
      return jsonError("The request is too large.", 413);
    }

    if (code === "BODY_MISSING") {
      return jsonError("The request body is required.", 400);
    }

    return jsonError("The request body must be valid JSON.", 400);
  }

  if (
    !body ||
    typeof body !== "object" ||
    Array.isArray(body)
  ) {
    return jsonError("The request body must be an object.", 400);
  }

  const payload = body as Record<string, unknown>;

  const query =
    typeof payload.query === "string"
      ? payload.query.trim()
      : "";

  const user = payload.user;
  const conversationId = payload.conversation_id;
  const subject = payload.subject;

  if (!query || query.length > MAX_QUERY_LENGTH) {
    return jsonError(
      `Your message must be between 1 and ${MAX_QUERY_LENGTH} characters.`,
      400,
    );
  }

  if (
    typeof user !== "string" ||
    !ID_PATTERN.test(user)
  ) {
    return jsonError(
      "The chat user identifier is invalid. Refresh the page and try again.",
      400,
    );
  }

  if (
    conversationId !== undefined &&
    conversationId !== null &&
    (
      typeof conversationId !== "string" ||
      !ID_PATTERN.test(conversationId)
    )
  ) {
    return jsonError(
      "The conversation identifier is invalid. Start a new conversation and try again.",
      400,
    );
  }

  if (
    subject !== undefined &&
    subject !== null &&
    !isSubject(subject)
  ) {
    return jsonError(
      "Choose a supported learning subject or leave the subject unset.",
      400,
    );
  }
  const selectedSubject = isSubject(subject) ? subject : null;

  const baseUrl = process.env.DIFY_BASE_URL?.trim();
  const apiKey = process.env.DIFY_APP_API_KEY?.trim();

  if (!baseUrl || !apiKey) {
    return jsonError(
      "The learning assistant is not connected. Check the Dify server environment variables.",
      503,
    );
  }

  let endpoint: URL;

  try {
    const parsedBase = new URL(baseUrl);

    if (
      parsedBase.protocol !== "https:" &&
      parsedBase.hostname !== "localhost" &&
      parsedBase.hostname !== "127.0.0.1"
    ) {
      return jsonError("DIFY_BASE_URL must use HTTPS.", 500);
    }

    endpoint = new URL(
      `${parsedBase.toString().replace(/\/+$/, "")}/chat-messages`,
    );
  } catch {
    return jsonError("DIFY_BASE_URL is not a valid URL.", 500);
  }

  const controller = new AbortController();

  const abortFromClient = () => controller.abort();

  request.signal.addEventListener(
    "abort",
    abortFromClient,
    { once: true },
  );

  const timeout = setTimeout(
    () => controller.abort(),
    REQUEST_TIMEOUT_MS,
  );

  const cleanup = () => {
    clearTimeout(timeout);
    request.signal.removeEventListener(
      "abort",
      abortFromClient,
    );
  };

  let upstream: Response;

  try {
    const difyQuery = buildSubjectAwareQuery(selectedSubject, query);

    upstream = await fetch(endpoint, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
        Accept: "text/event-stream",
      },
      body: JSON.stringify({
        inputs: {},
        query: difyQuery,
        response_mode: "streaming",
        user,
        ...(conversationId
          ? { conversation_id: conversationId }
          : {}),
      }),
      cache: "no-store",
      signal: controller.signal,
    });
  } catch {
    cleanup();

    if (controller.signal.aborted) {
      return jsonError(
        "The request timed out or was cancelled. Please try again.",
        504,
      );
    }

    console.error("SomaBuddy could not reach Dify.");

    return jsonError(
      "Could not reach the learning assistant. Please try again.",
      502,
    );
  }

  if (!upstream.ok) {
    cleanup();

    const errorPayload = (await upstream
      .json()
      .catch(() => null)) as { code?: string } | null;

    console.error("Dify API returned:", upstream.status);

    if (errorPayload?.code === "conversation_not_exists") {
      return jsonError(
        "This saved conversation is no longer available. Start a new chat.",
        409,
      );
    }

    return jsonError(
      "The learning assistant could not process your message.",
      502,
    );
  }

  if (!upstream.body) {
    cleanup();

    return jsonError(
      "The learning assistant returned an empty response.",
      502,
    );
  }

  const reader = upstream.body.getReader();

  const stream = new ReadableStream<Uint8Array>({
    async pull(streamController) {
      try {
        const { done, value } = await reader.read();

        if (done) {
          cleanup();
          streamController.close();
          return;
        }

        streamController.enqueue(value);
      } catch {
        cleanup();

        streamController.error(
          new Error("The response stream ended unexpectedly."),
        );
      }
    },

    async cancel() {
      cleanup();
      controller.abort();
      await reader.cancel();
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      "X-Accel-Buffering": "no",
    },
  });
}
