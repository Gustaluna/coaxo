// num(), faixa() and juntar() of pagina.js.

/** Keeps a number and its unit on the same line. */
export const MM = '\u00a0mm';

export function formatNumber(value: number): string {
  return Number(value).toLocaleString('pt-BR', { maximumFractionDigits: 1 });
}

/** "3", or "3 a 5" when the two ends differ. */
export function formatRange([from, to]: [number, number], unit = ''): string {
  const range = from === to ? formatNumber(from) : `${formatNumber(from)} a ${formatNumber(to)}`;
  return range + unit;
}

/** "a, b e c". */
export function joinList(items: string[]): string {
  return items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} e ${items.at(-1)}`;
}
