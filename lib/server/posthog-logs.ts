import { after } from 'next/server';
import { SeverityNumber, type Logger } from '@opentelemetry/api-logs';
import { BatchLogRecordProcessor, LoggerProvider } from '@opentelemetry/sdk-logs';
import { OTLPLogExporter } from '@opentelemetry/exporter-logs-otlp-http';
import { resourceFromAttributes } from '@opentelemetry/resources';

/**
 * Dedicated PostHog logger. Only lines emitted through `logToPostHog` are exported; the app's
 * existing console/other logging is not attached to this exporter.
 */
type PostHogLogger = { provider: LoggerProvider; logger: Logger };

let cached: PostHogLogger | null | undefined;

function getPostHogLogger(): PostHogLogger | null {
  if (cached !== undefined) return cached;

  const token = process.env.NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN?.trim();
  const host = process.env.NEXT_PUBLIC_POSTHOG_HOST?.trim();
  if (!token) {
    if (process.env.NODE_ENV !== 'production') {
      console.warn(
        'NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN variable required by PostHog is missing or un-configured, this causes events to be silently missed. This error stops appearing once NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN is configured'
      );
    }
    cached = null;
    return cached;
  }
  if (!host) {
    if (process.env.NODE_ENV !== 'production') {
      console.warn(
        'NEXT_PUBLIC_POSTHOG_HOST variable required by PostHog is missing or un-configured, this causes events to be silently missed. This error stops appearing once NEXT_PUBLIC_POSTHOG_HOST is configured'
      );
    }
    cached = null;
    return cached;
  }

  try {
    // Take the logger from the provider we construct, not from the global `logs` API.
    const provider = new LoggerProvider({
      resource: resourceFromAttributes({ 'service.name': 'finglora' }),
      processors: [
        new BatchLogRecordProcessor({
          exporter: new OTLPLogExporter({
            url: `${host.replace(/\/+$/, '')}/i/v1/logs`,
            headers: {
              Authorization: `Bearer ${token}`,
              'Content-Type': 'application/json',
            },
          }),
        }),
      ],
    });
    cached = { provider, logger: provider.getLogger('finglora-posthog') };
  } catch {
    cached = null;
  }
  return cached;
}

type Level = 'info' | 'warn' | 'error';

const SEVERITY: Record<Level, SeverityNumber> = {
  info: SeverityNumber.INFO,
  warn: SeverityNumber.WARN,
  error: SeverityNumber.ERROR,
};

/**
 * Emits one log line to PostHog Logs. Returns immediately: delivery is flushed after the response
 * via `after()` and never awaited by the caller. Failures are swallowed. Do not pass secrets,
 * request bodies or user data in `attributes`.
 */
export function logToPostHog(
  level: Level,
  body: string,
  attributes: Record<string, string | number | boolean> = {}
): void {
  try {
    const instance = getPostHogLogger();
    if (!instance) return;
    instance.logger.emit({
      body,
      severityNumber: SEVERITY[level],
      severityText: level.toUpperCase(),
      attributes,
    });
    try {
      after(async () => {
        try {
          await instance.provider.forceFlush();
        } catch {
          // Log delivery must never break the app.
        }
      });
    } catch {
      // Outside a request scope: the batch processor flushes on its own schedule.
    }
  } catch {
    // Log delivery must never break the app.
  }
}
