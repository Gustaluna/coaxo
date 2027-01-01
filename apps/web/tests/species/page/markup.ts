// The part of an HTML that a person reads or the tests of the current app use, so the markup of
// both apps can be compared: tags, texts and the attributes that matter, without style classes.

const CLASSES = [
  'voltar',
  'titulo',
  'cientifico',
  'suave',
  'na-frase',
  'aqui',
  'ligado',
  'alerta',
  'fonte',
  'bloco',
  'acoes',
  'quieto',
  'lista',
  'rotulos',
  'nivel',
  'link',
  'refs',
  'ouvir',
  'mapa',
  'legenda',
];
const DROPPED = ['type'];

const decode = (text: string) =>
  text
    .replace(/&#x([\da-f]+);/gi, (_, code) => String.fromCodePoint(Number.parseInt(code, 16)))
    .replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code)))
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&');

function tag(source: string): string {
  const [, name = '', rest = ''] = /^<(\/?[\w-]+)([\s\S]*?)\/?>$/.exec(source) ?? [];
  const attributes: string[] = [];
  for (const [, key = '', double, single] of rest.matchAll(/([\w-]+)(?:="([^"]*)"|='([^']*)')?/g)) {
    let value = decode(double ?? single ?? '');
    if (key === 'class') {
      value = value
        .split(/\s+/)
        .filter((one) => CLASSES.includes(one))
        .sort()
        .join(' ');
      if (!value) {
        continue;
      }
    }
    if (!DROPPED.includes(key)) {
      attributes.push(`${key}=${value}`);
    }
  }
  return [name, ...attributes.sort()].join(' ');
}

/** One line per tag and per text. Photos belong to another part and are left out. */
export function markup(html: string): string[] {
  const lines: string[] = [];
  const pieces = html
    .replace(/<div class="fotos"[\s\S]*?<\/figure><\/div>/, '')
    .split(/(<(?:"[^"]*"|'[^']*'|[^'">])*>)/);
  let text = '';
  const flush = () => {
    const words = decode(text).replace(/[ \t\n]+/g, ' ');
    if (words.trim()) {
      lines.push(`"${words}"`);
    }
    text = '';
  };
  for (const piece of pieces) {
    if (piece.startsWith('<!--')) {
      continue;
    }
    if (piece.startsWith('<')) {
      flush();
      lines.push(tag(piece));
    } else {
      text += piece;
    }
  }
  flush();
  return lines;
}
