import pino from "pino";

export const log = pino();
type Health = {
  lastSuccess: string | null;
  lastError: { at: string; message: string } | null;
  consecutiveFailures: number;
};
const health = new Map<string, Health>();
const lastWarning = new Map<string, number>();

function record(name: string) {
  let entry = health.get(name);
  if (!entry) {
    entry = { lastSuccess: null, lastError: null, consecutiveFailures: 0 };
    health.set(name, entry);
  }
  return entry;
}
export function providerSuccess(name: string) {
  const entry = record(name);
  entry.lastSuccess = new Date().toISOString();
  entry.consecutiveFailures = 0;
}

// Upstream exceptions can include request URLs, headers and response bodies.
const publicMessages = new Set([
  "fetch failed", "Unexpected provider timestamp", "Symbol mismatch", "Symbol or venue mismatch",
  "No exchange session bars", "Missing previous close", "Invalid closing date",
  "Trading Economics data unavailable", "Unconfirmed Trading Economics benchmark",
  "Closing feed unavailable", "Two dated closes required", "Unrecognized bulletin", "Unexpected MOEX history",
]);
export function providerFailure(name: string, marketId: string | string[], error: unknown) {
  const entry = record(name);
  let message = "Upstream request failed";
  if (error instanceof Error) {
    if (publicMessages.has(error.message) || /^HTTP [1-5]\d{2}$/.test(error.message)) message = error.message;
    else if (error.name === "ZodError" || error instanceof SyntaxError) message = "Invalid provider response";
    else if (["AbortError", "TimeoutError"].includes(error.name)) message = "Request timed out";
  }
  const now = Date.now();
  entry.lastError = { at: new Date(now).toISOString(), message };
  entry.consecutiveFailures++;
  if (now - (lastWarning.get(name) ?? -Infinity) >= 60_000) {
    lastWarning.set(name, now);
    log.warn({ provider: name, marketId, message }, "Provider read failed");
  }
}
export function providerHealth(names: Iterable<string>) {
  for (const name of names) record(name);
  return Object.fromEntries(health);
}
