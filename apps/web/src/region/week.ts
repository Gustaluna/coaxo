// semanaDoAno() of lugar.js: the model of the place splits the year in 48 weeks, 4 a month.

export function weekOfYear(date: Date = new Date()): number {
  return date.getMonth() * 4 + Math.min(4, Math.ceil(date.getDate() / 7));
}
