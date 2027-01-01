/** The number of each {key}, in the order the texts are given, starting at 1. */
export function numberReferences(texts: string[]): Map<string, number> {
  const numbers = new Map<string, number>();
  for (const text of texts) {
    for (const [, key = ''] of text.matchAll(/\{(\w+)\}/g)) {
      if (!numbers.has(key)) {
        numbers.set(key, numbers.size + 1);
      }
    }
  }
  return numbers;
}
