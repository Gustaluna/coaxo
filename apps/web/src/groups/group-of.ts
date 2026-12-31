export type Group = 'sapo' | 'ra' | 'perereca';

/** grupoDe() of grupos.js: from the popular group of a species ("Sapo", "Perereca-..."). */
export function groupOf(name: string): Group {
  if (/^Sap/.test(name)) {
    return 'sapo';
  }
  return /^Perereca/.test(name) ? 'perereca' : 'ra';
}
