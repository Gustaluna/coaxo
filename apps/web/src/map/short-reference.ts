/** curta() of pagina.js: a citation up to its year, or up to the first comma or colon. */
export function shortReference(citation: string): string {
  return /^(.*?\d{4})\./.exec(citation)?.[1] ?? (citation.split(/[,:]/)[0] as string);
}
