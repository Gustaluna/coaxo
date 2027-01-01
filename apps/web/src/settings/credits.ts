// The two long lists of credits: quemGravou() and quemFotografou() of app.js.

import { loadData } from '@/lib/app-data';
import { photoCredit, photoPage } from '@/lib/photo-credits';
import { sharedUrl } from '@/lib/site-paths';

/** One line of a list; sci is the name written in italics before the text. */
export type Credit = { url: string; sci?: string; text: string };

/** dados/miniaturas.json: the photo of each species, with its id, author and license. */
type Thumbnails = Record<
  string,
  [unknown, unknown, unknown, id: number, author: string, license: string]
>;

/** Each line of the file is "name - author - license - address", after two lines of heading. */
export function parseSongCredits(file: string): Credit[] {
  return file
    .split('\n')
    .slice(2)
    .filter(Boolean)
    .map((line) => {
      const parts = line.split(' - ');
      const url = parts.pop() as string;
      return { url, text: parts.join(', ') };
    });
}

/** Who recorded the songs used in the training. Fails without the file. */
export async function loadSongCredits(): Promise<Credit[]> {
  const response = await fetch(sharedUrl('modelo/CREDITOS-cantos.txt'));
  const file = response.ok ? await response.text() : '';
  if (!file) {
    throw new Error('CREDITOS-cantos.txt');
  }
  return parseSongCredits(file);
}

/** Who took the photos of the species, in the order of the scientific names. */
export async function loadPhotoCredits(): Promise<Credit[]> {
  const thumbnails = await loadData<Thumbnails>('miniaturas');
  return Object.entries(thumbnails)
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([sci, [, , , id, autor, lic]]) => ({
      url: photoPage(id),
      sci,
      text: photoCredit({ autor, lic }),
    }));
}
