
import { NextRequest, NextResponse } from "next/server";
import { isSubject } from "@/lib/subjects";
import { buildSubjectAwareQuery } from "@/lib/subject-context";
import { checkRateLimits } from "@/lib/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_JSON_BODY_BYTES = 48_000;
const MAX_FILE_BYTES = 10 * 1024 * 1024;
const MAX_MULTIPART_BODY_BYTES = MAX_FILE_BYTES + 64_000;
const MAX_QUERY_LENGTH = 10_000;
const ID_PATTERN = /^[A-Za-z0-9_-]{1,128}$/;
const REQUEST_TIMEOUT_MS = 120_000;
const DAY_MS = 24 * 60 * 60 * 1_000;

function jsonError(message: string, status: number, retryAfter?: number) {
  return NextResponse.json(
    { error: message },
    {
      status,
      headers: {
        "Cache-Control": "no-store",
        ...(retryAfter
          ? { "Retry-After": String(retryAfter) }
          : {}),
      },
    },
  );
}

function isAllowedOrigin(request: NextRequest): boolean {
  const origin = request.headers.get("origin");

  // Non-browser requests may omit Origin.
  if (!origin) {
    console.log("[SomaBuddy origin check]", {
      requestOrigin: request.headers.get("origin"),
      requestHost: request.headers.get("host"),
      configuredAppOrigin: process.env.APP_ORIGIN,
    });
    return true;
  }

  try {
    const parsedOrigin = new URL(origin);

    const configuredOrigin = process.env.APP_ORIGIN?.trim();

    if (configuredOrigin) {
      const expectedOrigin = new URL(configuredOrigin);
      return parsedOrigin.origin === expectedOrigin.origin;
    }

    const isLocal =
      parsedOrigin.hostname === "localhost" ||
      parsedOrigin.hostname === "127.0.0.1";

    if (parsedOrigin.protocol !== "https:" && !isLocal) {
      return false;
    }

    const host = request.headers.get("host");
    return Boolean(
      host && parsedOrigin.host.toLowerCase() === host.toLowerCase(),
    );
  } catch {
    return false;
  }
}

function getClientIp(request: NextRequest): string {
  const forwarded = request.headers.get("x-forwarded-for");
  const firstForwarded = forwarded?.split(",")[0]?.trim();

  return (
    firstForwarded ||
    request.headers.get("x-real-ip") ||
    "unknown"
  );
}

async function applyRateLimits(
  rules: Array<{
    scope: string;
    identity: string;
    limit: number;
    windowMs: number;
  }>,
): Promise<Response | null> {
  try {
    const result = await checkRateLimits(rules);

    if (!result.allowed) {
      return jsonError(
        "Too many requests. Please wait before trying again.",
        429,
        result.retryAfterSeconds,
      );
    }

    return null;
  } catch {
    console.error("SomaBuddy rate-limit service is unavailable.");

    return jsonError(
      "The learning assistant is temporarily unavailable. Please try again later.",
      503,
    );
  }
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

    if (totalBytes > MAX_JSON_BODY_BYTES) {
      await reader.cancel();
      throw new Error("BODY_TOO_LARGE");
    }

    chunks.push(value);
  }

  const bytes = new Uint8Array(totalBytes);
  let offset = 0;

  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.length;
  }

  try {
    return JSON.parse(new TextDecoder().decode(bytes));
  } catch {
    throw new Error("INVALID_JSON");
  }
}


function isSupportedImage(file: File): boolean {
  return (
    file.type === "image/jpeg" ||
    file.type === "image/png" ||
    file.type === "image/webp" ||
    file.type === "image/gif"
  );
}

const DOCUMENT_EXTENSIONS = new Set([
  "csv",
  "doc",
  "docx",
  "html",
  "htm",
  "md",
  "pdf",
  "pptx",
  "txt",
  "xlsx",
]);

const AUDIO_MIMES_BY_EXTENSION: Record<string, Set<string>> = {
  amr: new Set(["audio/amr"]),
  m4a: new Set(["audio/m4a", "audio/x-m4a", "audio/mp4"]),
  mp3: new Set(["audio/mp3", "audio/mpeg"]),
  mpga: new Set(["audio/mpga", "audio/mpeg"]),
  wav: new Set(["audio/wav", "audio/wave", "audio/x-wav"]),
};

function isSupportedDocument(file: File): boolean {
  const extension = file.name.split(".").pop()?.toLowerCase();
  return Boolean(extension && DOCUMENT_EXTENSIONS.has(extension));
}

function isSupportedAudio(file: File): boolean {
  const extension = file.name.split(".").pop()?.toLowerCase() ?? "";
  const supportedMimes = AUDIO_MIMES_BY_EXTENSION[extension];
  return Boolean(
    supportedMimes &&
      (!file.type || supportedMimes.has(file.type.toLowerCase())),
  );
}

async function validateImageSignature(file: File): Promise<boolean> {
  const bytes = new Uint8Array(await file.slice(0, 12).arrayBuffer());

  if (file.type === "image/jpeg") {
    return (
      bytes.length >= 3 &&
      bytes[0] === 0xff &&
      bytes[1] === 0xd8 &&
      bytes[2] === 0xff
    );
  }

  if (file.type === "image/png") {
    return (
      bytes.length >= 8 &&
      bytes[0] === 0x89 &&
      bytes[1] === 0x50 &&
      bytes[2] === 0x4e &&
      bytes[3] === 0x47 &&
      bytes[4] === 0x0d &&
      bytes[5] === 0x0a &&
      bytes[6] === 0x1a &&
      bytes[7] === 0x0a
    );
  }

  if (file.type === "image/gif") {
    return (
      bytes.length >= 6 &&
      new TextDecoder().decode(bytes.slice(0, 6)).startsWith("GIF8")
    );
  }

  if (file.type === "image/webp") {
    return (
      bytes.length >= 12 &&
      new TextDecoder().decode(bytes.slice(0, 4)) === "RIFF" &&
      new TextDecoder().decode(bytes.slice(8, 12)) === "WEBP"
    );
  }

  return false;
}

type ChatPayload = {
  query: string;
  user: string;
  conversationId?: string;
  subject: Parameters<typeof buildSubjectAwareQuery>[0];
  attachment?: File;
  attachmentType?: "image" | "document" | "audio";
};

async function parsePayload(
  request: NextRequest,
  contentType: string,
): Promise<ChatPayload | Response> {
  let query: string;
  let user: string;
  let conversationId: string | undefined;
  let subject: unknown;
  let attachment: File | undefined;
  let attachmentType: ChatPayload["attachmentType"];

  if (contentType.includes("application/json")) {
    let body: unknown;

    try {
      body = await readJsonBody(request);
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

    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return jsonError("The request body must be an object.", 400);
    }

    const payload = body as Record<string, unknown>;

    query = typeof payload.query === "string" ? payload.query.trim() : "";
    user = typeof payload.user === "string" ? payload.user : "";
    conversationId =
      typeof payload.conversation_id === "string"
        ? payload.conversation_id || undefined
        : undefined;
    subject = payload.subject;
  } else if (contentType.includes("multipart/form-data")) {
    let form: FormData;

    try {
      form = await request.formData();
    } catch {
      return jsonError("The submitted form is invalid.", 400);
    }

    query = String(form.get("query") ?? "").trim();
    user = String(form.get("user") ?? "");
    conversationId = String(form.get("conversation_id") ?? "") || undefined;
    subject = String(form.get("subject") ?? "") || null;

    const uploadedFile = form.get("file") ?? form.get("image");

    if (uploadedFile instanceof File) {
      if (
        !uploadedFile.size ||
        uploadedFile.size > MAX_FILE_BYTES ||
        uploadedFile.name.length > 255 ||
        /[\\/]/.test(uploadedFile.name)
      ) {
        return jsonError("Choose a supported file that is 10 MB or smaller.", 415);
      }

      if (isSupportedImage(uploadedFile)) {
        if (!(await validateImageSignature(uploadedFile))) {
          return jsonError("The uploaded image is not a valid image file.", 415);
        }
        attachment = uploadedFile;
        attachmentType = "image";
      } else if (isSupportedDocument(uploadedFile)) {
        attachment = uploadedFile;
        attachmentType = "document";
      } else if (isSupportedAudio(uploadedFile)) {
        attachment = uploadedFile;
        attachmentType = "audio";
      } else {
        return jsonError(
          "Choose an image, a supported document, or MP3, M4A, WAV, AMR, or MPGA audio.",
          415,
        );
      }
    } else if (uploadedFile !== null && uploadedFile !== "") {
      return jsonError("The uploaded file is invalid.", 415);
    }
  } else {
    return jsonError("Send the message as JSON or multipart form data.", 415);
  }

  if (!query || query.length > MAX_QUERY_LENGTH) {
    return jsonError(
      `Your message must be between 1 and ${MAX_QUERY_LENGTH} characters.`,
      400,
    );
  }

  if (!ID_PATTERN.test(user)) {
    return jsonError(
      "The chat user identifier is invalid. Refresh the page and try again.",
      400,
    );
  }

  if (
    conversationId !== undefined &&
    !ID_PATTERN.test(conversationId)
  ) {
    return jsonError(
      "The conversation identifier is invalid. Start a new conversation and try again.",
      400,
    );
  }

  if (subject !== undefined && subject !== null && subject !== "" && !isSubject(subject)) {
    return jsonError(
      "Choose a supported learning subject or leave the subject unset.",
      400,
    );
  }

  return {
    query,
    user,
    conversationId,
    subject: isSubject(subject) ? subject : null,
    attachment,
    attachmentType,
  };
}

export async function POST(request: NextRequest) {
  if (!isAllowedOrigin(request)) {
    return jsonError("This request could not be verified.", 403);
  }

  // Apply the IP quota before parsing content or contacting Dify.
  const ipLimit = await applyRateLimits([
    {
      scope: "chat-ip",
      identity: getClientIp(request),
      limit: 60,
      windowMs: 60 * 60 * 1_000,
    },
  ]);

  if (ipLimit) return ipLimit;

  const contentType = (
    request.headers.get("content-type") ?? ""
  ).toLowerCase();

  const contentLength = Number(request.headers.get("content-length") ?? 0);

  const maxBodyBytes = contentType.includes("multipart/form-data")
    ? MAX_MULTIPART_BODY_BYTES
    : MAX_JSON_BODY_BYTES;

  if (Number.isFinite(contentLength) && contentLength > maxBodyBytes) {
    return jsonError("The request is too large.", 413);
  }

  const parsed = await parsePayload(request, contentType);

  if (parsed instanceof Response) return parsed;

  const { query, user, conversationId, subject, attachment, attachmentType } = parsed;

  const globalLimit = Number(process.env.CHAT_GLOBAL_DAILY_LIMIT ?? 10_000);

  if (!Number.isSafeInteger(globalLimit) || globalLimit < 1) {
    return jsonError("The chat usage limit is misconfigured.", 500);
  }

  // Browser IDs are supplemental quota identities, not authentication.
  const usageLimit = await applyRateLimits([
    {
      scope: "chat-browser",
      identity: user,
      limit: 12,
      windowMs: DAY_MS,
    },
    {
      scope: "chat-global-daily",
      identity: "all-users",
      limit: globalLimit,
      windowMs: DAY_MS,
    },
  ]);

  if (usageLimit) return usageLimit;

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

    const root = parsedBase.toString().replace(/\/+$/, "");
    endpoint = new URL(`${root}/chat-messages`);
  } catch {
    return jsonError("DIFY_BASE_URL is not a valid URL.", 500);
  }

  const controller = new AbortController();

  const abortFromClient = () => controller.abort();

  request.signal.addEventListener("abort", abortFromClient, { once: true });

  const timeout = setTimeout(
    () => controller.abort(),
    REQUEST_TIMEOUT_MS,
  );

  const cleanup = () => {
    clearTimeout(timeout);
    request.signal.removeEventListener("abort", abortFromClient);
  };

  let upstream: Response;

  try {
    let uploadId: string | undefined;

    if (attachment && attachmentType) {
      const uploadEndpoint = new URL(
        `${endpoint.origin}${endpoint.pathname.replace(/\/chat-messages$/, "")}/files/upload`,
      );

      const uploadForm = new FormData();
      uploadForm.set("user", user);
      uploadForm.set("file", attachment, attachment.name);

      const uploadResponse = await fetch(uploadEndpoint, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
        },
        body: uploadForm,
        cache: "no-store",
        signal: controller.signal,
      });

      if (!uploadResponse.ok) {
        cleanup();
        console.error("Dify chat file upload failed:", uploadResponse.status);
        return jsonError("The file could not be uploaded. Please try again.", 502);
      }

      const uploadResult = (await uploadResponse.json().catch(() => null)) as
        | { id?: unknown }
        | null;

      if (!uploadResult || typeof uploadResult.id !== "string" || !uploadResult.id) {
        cleanup();
        return jsonError("The file upload returned an invalid response.", 502);
      }

      uploadId = uploadResult.id;
    }

    const difyQuery = buildSubjectAwareQuery(subject, query);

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
        ...(conversationId ? { conversation_id: conversationId } : {}),
        ...(uploadId
          ? {
              files: [
                {
                  type: attachmentType,
                  transfer_method: "local_file",
                  upload_file_id: uploadId,
                },
              ],
            }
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

    const errorPayload = (await upstream.json().catch(() => null)) as
      | { code?: string }
      | null;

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
