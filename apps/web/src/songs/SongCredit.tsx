import { LICENSES } from '@/lib/photo-credits';
import type { Song } from './song-data';

/** credito() of cantos.js: who recorded the song, where, and under which license. */
export function SongCredit({ song, lead = '' }: { song: Song; lead?: string }) {
  return (
    <>
      {/* One text node, as in the current app: two shift the line by a fraction of a pixel. */}
      {`${lead}Gravado por ${song.author}${song.place ? ` em ${song.place}` : ''}, `}
      <a target="_blank" rel="noopener" href={song.link}>
        {LICENSES[song.license] || song.license}
      </a>
      . Trecho cortado e limpo.
    </>
  );
}
