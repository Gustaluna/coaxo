/** semAcento() of catalogo.js: lower case and without accents. */
export function withoutAccents(text: string): string {
  return text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
}

/** chaveNome() of app.js: what two names are compared by, also blind to "-", "_" and ".". */
export function toSearchKey(text: string): string {
  return withoutAccents(text).replace(/[-_.]/g, ' ').replace(/\s+/g, ' ').trim();
}

/** milhar() of app.js. */
export function formatCount(count: number): string {
  return count.toLocaleString('pt-BR');
}
