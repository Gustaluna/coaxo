/** A copy without the keys: numbers that the caller must not choose. */
export function without<T extends object>(value: T, ...keys: string[]): T {
  const copy = { ...value } as Record<string, unknown>;
  for (const key of keys) {
    delete copy[key];
  }
  return copy as T;
}
