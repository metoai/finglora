export function trackEvent(
  event: string,
  properties?: Record<string, string | number | boolean>
): void {
  if (typeof window === 'undefined') return;
  void import('posthog-js')
    .then(({ default: posthog }) => {
      if (posthog.__loaded) {
        posthog.capture(event, properties);
      }
    })
    .catch(() => {
      // Ignore analytics errors so user flows never degrade
    });
}
