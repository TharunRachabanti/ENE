/**
 * Lightweight, env-gated Sentry & PostHog telemetry hooks for the ENE client.
 *
 * When VITE_SENTRY_DSN / VITE_POSTHOG_KEY are unset, every call is a silent
 * zero-overhead no-op with zero network traffic. Private chat messages and
 * personal PII MUST NEVER be passed to trackEvent().
 */
export type ProductEventName =
  | "room_created"
  | "room_joined"
  | "episode_started"
  | "mission_completed"
  | "mission_abandoned"
  | "reconnection_success"
  | "episode_completed"
  | "player_reported";

const SENTRY_DSN = (import.meta.env.VITE_SENTRY_DSN as string | undefined)?.trim() || "";
const POSTHOG_KEY = (import.meta.env.VITE_POSTHOG_KEY as string | undefined)?.trim() || "";
const POSTHOG_HOST =
  (import.meta.env.VITE_POSTHOG_HOST as string | undefined)?.trim().replace(/\/$/, "") ||
  "https://app.posthog.com";

const FORBIDDEN_KEYS = new Set(["message", "text", "chat", "email", "password", "token"]);

function sanitizeProps(props: Record<string, string | number | boolean>): Record<string, string | number | boolean> {
  const clean: Record<string, string | number | boolean> = {};
  for (const [k, v] of Object.entries(props)) {
    if (FORBIDDEN_KEYS.has(k.toLowerCase())) continue;
    clean[k] = typeof v === "string" ? v.slice(0, 80) : v;
  }
  return clean;
}

let sentryInitialized = false;

export function initClientTelemetry(): void {
  if (sentryInitialized) return;
  sentryInitialized = true;

  if (SENTRY_DSN) {
    window.addEventListener("error", (evt) => {
      captureClientError(evt.error ?? evt.message, { source: "window.error" });
    });
    window.addEventListener("unhandledrejection", (evt) => {
      captureClientError(evt.reason, { source: "unhandledrejection" });
    });
  }
}

export function trackEvent(
  event: ProductEventName,
  distinctId: string,
  props: Record<string, string | number | boolean> = {}
): void {
  if (!POSTHOG_KEY) return;
  try {
    const safe = sanitizeProps(props);
    void fetch(`${POSTHOG_HOST}/capture/`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      keepalive: true,
      body: JSON.stringify({
        api_key: POSTHOG_KEY,
        event,
        distinct_id: distinctId.slice(0, 64),
        properties: { ...safe, app: "ene-game-client" },
      }),
    }).catch(() => {});
  } catch {
    // Telemetry must never break gameplay
  }
}

export function captureClientError(
  error: unknown,
  context: Record<string, string | number | boolean> = {}
): void {
  if (!SENTRY_DSN) return;
  try {
    // Structured safe hook — ready for full @sentry/browser SDK swap when deploying beta
    console.error("[ENE Telemetry][Sentry hook]", error, sanitizeProps(context));
  } catch {
    // Never throw from error handler
  }
}
