// Simple error reporting — logs to console.
// Replace with Sentry or another service if you need production error tracking.

export function reportError(error: unknown, context: Record<string, unknown> = {}) {
  console.error("[DocTutor Error]", error, context);
}
