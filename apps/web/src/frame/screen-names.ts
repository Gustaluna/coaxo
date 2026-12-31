// The values are data that already exists (history state, ids): they are not translated.
export type ScreenName =
  | 'ouvir'
  | 'foto'
  | 'perto'
  | 'album'
  | 'figurinha'
  | 'gravacoes'
  | 'gravacao'
  | 'especie'
  | 'grupos';

export type ScreenState = {
  tela: ScreenName;
  n: number;
  aba?: ScreenName;
  rolagem?: number;
  [param: string]: unknown;
};
