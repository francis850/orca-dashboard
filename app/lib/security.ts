// Security utilities for OSINT dashboard
// All external data is treated as adversarial

/**
 * Sanitize a string for safe insertion into HTML.
 * Escapes &, <, >, ", and ' to prevent XSS.
 */
export function escapeHtml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#x27;");
}

/**
 * Validate that a URL is a safe HTTPS link (not javascript:, data:, etc.)
 */
export function isSafeUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

/**
 * Sanitize a URL — return empty string if unsafe.
 */
export function sanitizeUrl(url: string): string {
  return isSafeUrl(url) ? url : "";
}

/**
 * Clamp a numeric value to a safe range.
 * Prevents NaN, Infinity, and out-of-range values from external APIs.
 */
export function safeNumber(val: unknown, min: number, max: number, fallback: number): number {
  const n = typeof val === "string" ? parseFloat(val) : Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}

/**
 * Sanitize a string from external API — strip control chars, limit length.
 */
export function sanitizeExternalString(str: unknown, maxLength: number = 500): string {
  if (typeof str !== "string") return "";
  // Strip control characters except newline/tab
  return str.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, "").slice(0, maxLength);
}

/**
 * Fetch with timeout and response size limit.
 * Prevents slow-loris and memory exhaustion from adversarial upstreams.
 */
export async function safeFetch(
  url: string,
  options: RequestInit & { next?: { revalidate?: number } } = {},
  limits: { timeoutMs?: number; maxBytes?: number } = {}
): Promise<Response> {
  const { timeoutMs = 10000, maxBytes = 5 * 1024 * 1024 } = limits; // 10s timeout, 5MB max

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const res = await fetch(url, {
      ...options,
      signal: controller.signal,
    });

    // Check content-length if available
    const contentLength = res.headers.get("content-length");
    if (contentLength && parseInt(contentLength) > maxBytes) {
      throw new Error(`Response too large: ${contentLength} bytes (max: ${maxBytes})`);
    }

    return res;
  } finally {
    clearTimeout(timeout);
  }
}

/**
 * Read response body with size limit.
 */
export async function safeReadText(res: Response, maxBytes: number = 5 * 1024 * 1024): Promise<string> {
  const reader = res.body?.getReader();
  if (!reader) return "";

  const chunks: Uint8Array[] = [];
  let totalSize = 0;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    totalSize += value.length;
    if (totalSize > maxBytes) {
      reader.cancel();
      throw new Error(`Response body exceeded ${maxBytes} bytes`);
    }
    chunks.push(value);
  }

  const combined = new Uint8Array(totalSize);
  let offset = 0;
  for (const chunk of chunks) {
    combined.set(chunk, offset);
    offset += chunk.length;
  }

  return new TextDecoder().decode(combined);
}

/**
 * Rate limiting via simple in-memory counter.
 * Not distributed (each serverless instance has its own counter),
 * but prevents basic abuse.
 */
const rateLimitStore = new Map<string, { count: number; resetAt: number }>();

export function checkRateLimit(
  key: string,
  maxRequests: number = 30,
  windowMs: number = 60000
): { allowed: boolean; remaining: number } {
  const now = Date.now();
  const entry = rateLimitStore.get(key);

  if (!entry || now > entry.resetAt) {
    rateLimitStore.set(key, { count: 1, resetAt: now + windowMs });
    return { allowed: true, remaining: maxRequests - 1 };
  }

  entry.count++;
  if (entry.count > maxRequests) {
    return { allowed: false, remaining: 0 };
  }

  return { allowed: true, remaining: maxRequests - entry.count };
}
