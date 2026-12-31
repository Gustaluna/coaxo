import type { Song } from './song-data';

/** credito() of cantos.js. First version, made by P1. */
export function SongCredit({ song }: { song: Song }) {
  return <>Gravado por {song.author}</>;
}
