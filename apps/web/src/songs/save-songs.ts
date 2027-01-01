// guardarCantos() of cantos.js: downloads the songs of a region, and the service worker keeps
// what passes through it.

import { loadData } from '@/lib/app-data';
import { sharedUrl } from '@/lib/site-paths';

// As in the current app: songs downloaded at the same time.
const AT_A_TIME = 6;

/** Of each row of dados/cantos.json, only the name of the file. */
type Songs = Record<string, [file: string, ...unknown[]][]>;

/** Never rejects for a song that fails; onProgress receives from 0 to 1. */
export async function saveSongs(scis: string[], onProgress: (part: number) => void): Promise<void> {
  // A missing list counts as no songs, as in the current app.
  const list = await loadData<Songs>('cantos').catch((): Songs => ({}));
  const urls = scis.flatMap((sci) =>
    (list[sci] ?? []).map(([file]) => sharedUrl(`cantos/${file}.mp3`)),
  );
  for (let i = 0; i < urls.length; i += AT_A_TIME) {
    await Promise.allSettled(
      urls.slice(i, i + AT_A_TIME).map((url) => fetch(url).then((one) => one.arrayBuffer())),
    );
    onProgress(Math.min(1, (i + AT_A_TIME) / urls.length));
  }
}
