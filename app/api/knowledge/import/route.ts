import { timingSafeEqual } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { checkRateLimits } from "@/lib/rate-limit";
import { isAllowedOrigin } from "@/lib/request-origin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_FILE_BYTES = 10 * 1024 * 1024;
const MAX_REQUEST_BYTES = MAX_FILE_BYTES + 64_000;
const DATASET_ID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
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

function isAuthorized(request: NextRequest, expected: string): boolean {
  const provided = request.headers.get("x-knowledge-admin-token") ?? "";
  if (!provided || provided.length > 256) return false;
  const expectedBytes = Buffer.from(expected);
  const providedBytes = Buffer.from(provided);
  return (
    expectedBytes.length === providedBytes.length &&
    timingSafeEqual(expectedBytes, providedBytes)
  );
}

async function applyRateLimit(request: NextRequest) {
  try {
    const result = await checkRateLimits([
      {
        scope: "knowledge-import-ip",
        identity: getClientIp(request),
        limit: 10,
        windowMs: 60 * 60 * 1_000,
      },
    ]);
    if (!result.allowed) {
      return jsonError(
        "Too many import attempts. Please wait before trying again.",
        429,
        result.retryAfterSeconds,
      );
    }
    return null;
  } catch {
    console.error("SomaBuddy knowledge-import rate-limit service is unavailable.");
    return jsonError(
      "Knowledge imports are temporarily unavailable. Please try again later.",
      503,
    );
  }
}

export async function POST(request: NextRequest) {
  if (!isAllowedOrigin(request)) {
    return jsonError("This request could not be verified.", 403);
  }

  const contentLength = Number(request.headers.get("content-length") ?? 0);
  if (Number.isFinite(contentLength) && contentLength > MAX_REQUEST_BYTES) {
    return jsonError("Choose a source file that is 10 MB or smaller.", 413);
  }

  const rateLimit = await applyRateLimit(request);
  if (rateLimit) return rateLimit;

  const adminToken = process.env.KNOWLEDGE_ADMIN_TOKEN?.trim();
  if (!adminToken || adminToken.length < 32) {
    return jsonError(
      "Knowledge import is not configured. Set a strong admin token first.",
      503,
    );
  }
  if (!isAuthorized(request, adminToken)) {
    return jsonError("Admin access was not accepted.", 401);
  }

  const datasetApiKey = process.env.DIFY_KNOWLEDGE_API_KEY?.trim();
  const datasetId = process.env.DIFY_KNOWLEDGE_BASE_ID?.trim();
  if (!datasetApiKey || !datasetId || !DATASET_ID_PATTERN.test(datasetId)) {
    return jsonError(
      "Knowledge import is not connected. Check the Dify Knowledge API settings.",
      503,
    );
  }

  const baseUrl = process.env.DIFY_BASE_URL?.trim();
  if (!baseUrl) return jsonError("DIFY_BASE_URL is not configured.", 503);

  let endpoint: URL;
  try {
    const base = new URL(baseUrl);
    if (
      base.protocol !== "https:" &&
      base.hostname !== "localhost" &&
      base.hostname !== "127.0.0.1"
    ) {
      return jsonError("DIFY_BASE_URL must use HTTPS.", 500);
    }
    endpoint = new URL(
      `${base.toString().replace(/\/+$/, "")}/datasets/${datasetId}/document/create-by-file`,
    );
  } catch {
    return jsonError("DIFY_BASE_URL is not a valid URL.", 500);
  }

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return jsonError("The submitted Knowledge source is invalid.", 400);
  }

  const file = form.get("file");
  if (
    !(file instanceof File) ||
    !file.size ||
    file.size > MAX_FILE_BYTES ||
    file.name.length > 255 ||
    /[\\/]/.test(file.name)
  ) {
    return jsonError("Choose a source file that is 10 MB or smaller.", 415);
  }

  const extension = file.name.split(".").pop()?.toLowerCase();
  if (!extension || !DOCUMENT_EXTENSIONS.has(extension)) {
    return jsonError(
      "Use a supported Knowledge document: PDF, DOC, DOCX, TXT, MD, CSV, HTML, PPTX, or XLSX.",
      415,
    );
  }

  const difyForm = new FormData();
  difyForm.set("file", file, file.name);
  let upstream: Response;
  try {
    upstream = await fetch(endpoint, {
      method: "POST",
      headers: { Authorization: `Bearer ${datasetApiKey}` },
      body: difyForm,
      cache: "no-store",
      signal: AbortSignal.timeout(120_000),
    });
  } catch {
    console.error("SomaBuddy could not reach the Dify Knowledge API.");
    return jsonError("The Knowledge source could not be sent to Dify.", 502);
  }

  const result = (await upstream.json().catch(() => null)) as
    | {
        batch?: unknown;
        document?: { id?: unknown; name?: unknown };
      }
    | null;
  if (!upstream.ok) {
    console.error("Dify Knowledge import returned:", upstream.status);
    return jsonError(
      "Dify could not import this source. Check the Knowledge base format and settings.",
      upstream.status >= 400 && upstream.status < 500 ? 422 : 502,
    );
  }

  if (
    !result ||
    typeof result.batch !== "string" ||
    !result.document ||
    typeof result.document.id !== "string"
  ) {
    return jsonError("Dify returned an invalid Knowledge import response.", 502);
  }

  return NextResponse.json(
    {
      batchId: result.batch,
      documentId: result.document.id,
      name:
        typeof result.document.name === "string"
          ? result.document.name
          : file.name,
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
