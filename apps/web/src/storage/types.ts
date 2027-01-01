// What the database "coaxo" holds. Field names and values are those of the current app, which
// shares the database: nothing here is translated.

import type { Place } from '@/lib/place';

export type Finding = {
  sci: string;
  melhor: number;
  vezes: number;
  momentos: [number, number][];
  situacao: string;
  treinada: boolean;
  uma?: boolean;
  rivais?: string[];
};

export type PhotoLook = {
  versao?: number;
  anuro: number;
  outros: Record<string, number>;
  especies: [sci: string, p: number][];
};

/** A text id ("solta...") is a photo that did not fit on the device. */
export type RecordPhoto = { id: number | string; olhar?: PhotoLook; sim?: boolean };

export type RecordData = {
  quando: number;
  origem: string;
  titulo?: string;
  taxa?: number;
  duracao: number;
  lugar: Place | null;
  achados: Finding[];
  duvida?: string[];
  anuro?: boolean;
  barulho?: string | null;
  fotos?: RecordPhoto[];
  resumo?: string;
  parece?: string;
};

export type StoredRecord = RecordData & { id: number };

export type Photo = {
  corte: Blob;
  inteira: Blob;
  quadro: { x: number; y: number; z: number };
  de?: { id: number; autor: string; lic: string };
};

export type EncounterData = {
  sci: string;
  quando: number;
  lugar: Place | null;
  como: 'canto' | 'foto' | 'canto e foto' | 'visto';
  situacao?: string | null;
  certeza?: { pct: number; texto: string };
  gravacao?: number | string;
  foto?: number;
};

export type Encounter = EncounterData & { id: number };

export type LessonData = {
  sci: string;
  quando: number;
  origem: string;
  credito?: string;
  lugar?: Place | null;
  certeza?: unknown;
  soa?: unknown;
  x: Float32Array;
};

export type Lesson = LessonData & { id: number };

export type TaughtSpecies = { sci: string; estado: string } & Record<string, unknown>;

export type StoreName = 'fichas' | 'sons' | 'fotos' | 'encontros' | 'licoes' | 'ensinadas';
