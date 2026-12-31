/**
 * The keys of the history state that belong to Next.js ("__NA" and the route tree). The first
 * replaceState must keep them, or every "back" reloads the whole page.
 */
export function keepRouterKeys(state: unknown): Record<string, unknown> {
  const entries = Object.entries((state ?? {}) as Record<string, unknown>);
  return Object.fromEntries(entries.filter(([key]) => key.startsWith('__')));
}
