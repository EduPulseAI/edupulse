import { registerOTel } from '@vercel/otel';

/**
 * Where traces go: any OTLP backend (Grafana Tempo, Honeycomb, Datadog, New
 * Relic, Axiom, an OpenTelemetry Collector, ...), configured with the standard
 * variables only. On Vercel, its OpenTelemetry integration sets
 * VERCEL_OTEL_ENDPOINTS instead.
 */
export const OTLP_ENDPOINT_ENV = [
  'OTEL_EXPORTER_OTLP_ENDPOINT',
  'OTEL_EXPORTER_OTLP_TRACES_ENDPOINT',
  'VERCEL_OTEL_ENDPOINTS',
] as const;

/**
 * Backends that receive the trace context (W3C `traceparent`), so their spans
 * join the app's traces: the base URL of every API client, read from its
 * `<NAME>_API_URL` variable (client-config). Matched as URL prefixes; add
 * other backends you call (string prefixes or RegExps) here.
 */
export function propagateContextUrls(env: NodeJS.ProcessEnv = process.env): (string | RegExp)[] {
  return Object.entries(env)
    .filter(([key, value]) => key.endsWith('_API_URL') && !!value)
    .map(([, value]) => value as string);
}

/** True when a trace destination is configured (and OTEL_SDK_DISABLED isn't set) */
export function isTracingConfigured(env: NodeJS.ProcessEnv = process.env): boolean {
  if (env.OTEL_SDK_DISABLED === 'true') return false;
  return OTLP_ENDPOINT_ENV.some((key) => !!env[key]);
}

/**
 * Registers OpenTelemetry tracing: Next.js' own spans for each request and
 * render, and a client span for every outgoing `fetch` and http(s) request,
 * including the ApiClient's (axios), with W3C `traceparent` sent to the
 * `propagateContextUrls()` backends. Exported over OTLP. Log lines from
 * @next-feature/logging carry the active span's `trace_id` / `span_id`.
 *
 * Without an endpoint nothing is registered, so nothing is exported and no
 * trace headers are sent (@vercel/otel would otherwise export to
 * localhost:4318). `OTEL_SERVICE_NAME` overrides the service name;
 * `OTEL_EXPORTER_OTLP_HEADERS` carries the backend's API key.
 */
export function registerTracing(): void {
  if (!isTracingConfigured()) return;
  registerOTel({
    serviceName: 'web',
    // @vercel/otel's "fetch" instrumentation also covers node:http(s), which axios uses
    instrumentationConfig: { fetch: { propagateContextUrls: propagateContextUrls() } },
  });
}
