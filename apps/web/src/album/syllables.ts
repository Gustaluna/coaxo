// silabas() of vigia.js: soft hyphens for the long words of a narrow caption.

const LONG_WORD = /[a-zà-ú]{8,}/gi;
const BREAK =
  /([aeiouyà-ú])(?=(?:[bcdfgkpt][lr]|[cglnpstrhqw]h|[bcdfgjklmnpqrstvwxz])[aeiouyà-ú])/gi;

export function syllables(text: string, from = 13): string {
  return text.replace(LONG_WORD, (word) =>
    word.length < from
      ? word
      : word.replace(BREAK, (_match, vowel: string, i: number) =>
          i > 2 && i < word.length - 4 ? `${vowel}\u00ad` : vowel,
        ),
  );
}
