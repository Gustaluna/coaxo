// cantosDe() of fotos.js. First version: none.

export type InternetSong = { url: string; lic: string; autor: string; onde: string; link: string };

export function loadInternetSongs(_species: {
  sci: string;
  inat?: number;
}): Promise<InternetSong[]> {
  return Promise.resolve([]);
}
