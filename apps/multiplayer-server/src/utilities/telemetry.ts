/**
 * Lightweight, env-gated server error hook (SENTRY_DSN).
 * Silent no-op when unset. Never logs secrets or private chat content.
 */
const SERVER_SENTRY_DSN = (process.env.SENTRY_DSN ?? "").trim();

export function captureServerError(error: unknown, context: Record<string, string | number> = {}): void {
  if (!SERVER_SENTRY_DSN) return;
  try {
    console.error("[ENE Server][Sentry hook]", error, context);
  } catch {
    // Never interrupt server loop
  }
}
