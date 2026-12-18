import { after } from 'next/server';
import { PostHog } from 'posthog-node';

type ServerEvent = {
  event: string;
  // Omit for a personless event.
  distinctId?: string;
  properties?: Record<string, unknown>;
};

/**
 * Sends one server-side PostHog event. Route handlers are short-lived, so the send is awaited
 * with a short timeout. Analytics must never fail or stall the caller: every error is swallowed.
 */
export async function captureServerEvent({ event, distinctId, properties }: ServerEvent): Promise<void> {
  const token = process.env.NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN?.trim();
  if (!token) {
    if (process.env.NODE_ENV !== 'production') {
      console.warn(
        'NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN variable required by PostHog is missing or un-configured, this causes events to be silently missed. This error stops appearing once NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN is configured'
      );
    }
    return;
  }

  try {
    const client = new PostHog(token, {
      host: process.env.NEXT_PUBLIC_POSTHOG_HOST,
      flushAt: 1,
      flushInterval: 0,
      requestTimeout: 2000,
      fetchRetryCount: 0,
    });
    await client.captureImmediate({
      distinctId: distinctId ?? crypto.randomUUID(),
      event,
      properties: distinctId ? properties : { ...properties, $process_person_profile: false },
    });
    await client.shutdown(2000);
  } catch {
    // Analytics must never break the request.
  }
}

export type AiGenerationEvent = {
  // Omit for guests: the generation is sent personless.
  distinctId?: string;
  traceId: string;
  sessionId?: string | null;
  spanName: string;
  model: string;
  provider: string;
  input: unknown;
  output?: unknown;
  inputTokens?: number;
  outputTokens?: number;
  latencySeconds: number;
  httpStatus?: number;
  error?: string;
  temperature?: number;
  maxTokens?: number;
};

/**
 * Records one LLM call as a `$ai_generation` event. The send is scheduled after the response
 * (via `after`) so a slow or unavailable PostHog never delays or fails the LLM call or the request.
 */
export function captureAiGeneration(generation: AiGenerationEvent): void {
  const token = process.env.NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN?.trim();
  if (!token) {
    if (process.env.NODE_ENV !== 'production') {
      console.warn(
        'NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN variable required by PostHog is missing or un-configured, this causes events to be silently missed. This error stops appearing once NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN is configured'
      );
    }
    return;
  }

  const send = async () => {
    try {
      const client = new PostHog(token, {
        host: process.env.NEXT_PUBLIC_POSTHOG_HOST,
        flushAt: 1,
        flushInterval: 0,
        requestTimeout: 2000,
        fetchRetryCount: 0,
        privacyMode: false,
      });
      await client.captureAiImmediate({
        distinctId: generation.distinctId ?? crypto.randomUUID(),
        event: '$ai_generation',
        properties: {
          $ai_trace_id: generation.traceId,
          $ai_session_id: generation.sessionId ?? null,
          $ai_span_name: generation.spanName,
          $ai_model: generation.model,
          $ai_provider: generation.provider,
          $ai_input: generation.input,
          $ai_output_choices: generation.output,
          $ai_input_tokens: generation.inputTokens,
          $ai_output_tokens: generation.outputTokens,
          $ai_latency: generation.latencySeconds,
          $ai_http_status: generation.httpStatus,
          $ai_is_error: Boolean(generation.error),
          $ai_error: generation.error,
          $ai_temperature: generation.temperature,
          $ai_max_tokens: generation.maxTokens,
          $ai_base_url: 'https://aiplatform.googleapis.com/v1',
          ...(generation.distinctId ? {} : { $process_person_profile: false }),
        },
      });
      await client.shutdown(2000);
    } catch {
      // Analytics must never break the request.
    }
  };

  try {
    after(send);
  } catch {
    // Outside a request scope: send in the background without blocking the caller.
    void send();
  }
}
