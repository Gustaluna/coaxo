// The HTML of both apps without what only the style needs.

const decode = (html: string) =>
  html
    .replace(/&#(\d+);/g, (_, code) => String.fromCharCode(Number(code)))
    .replace(/&#x([\da-f]+);/gi, (_, code) => String.fromCharCode(Number.parseInt(code, 16)))
    .replace(/&quot;/g, '"');

/** Module classes have "_" in their names; the classes of the current app never do. */
export function bare(html: string): string {
  return decode(html)
    .replace(/\n\s*/g, '')
    .replace(/ type="button"/g, '')
    .replace(/ class="([^"]*)"/g, (_, names: string) => {
      const marks = names.split(/\s+/).filter((name) => name && !name.includes('_'));
      return marks.length ? ` class="${marks.join(' ')}"` : '';
    })
    .replace(/=""/g, '')
    .replace(/\/>/g, '>')
    .replace(/<\/(path|img|br)>/g, '');
}
