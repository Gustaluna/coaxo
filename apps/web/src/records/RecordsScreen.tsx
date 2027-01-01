'use client';

// listar() of registro.js.

import { type ReactElement, type ReactNode, useEffect, useRef, useState } from 'react';
import { useNavigation } from '@/frame/navigation';
import { Screen } from '@/frame/Screen';
import { Eyes } from '@/home/Eyes';
import { type AppSpecies, loadAppSpecies } from '@/lib/app-species';
import { Portrait } from '@/species/Portrait';
import portraitStyles from '@/species/portrait.module.css';
import { useNearInOrder } from '@/species/use-near-in-order';
import { listRecords, readPhoto } from '@/storage/read.ts';
import type { StoredRecord } from '@/storage/types.ts';
import controls from '@/styles/controls.module.css';
import { listedSpecies, listSubtitle, namelessText, placeText } from './record-text';
import styles from './records.module.css';

const EMPTY = 'Suas gravações e fotos aparecem aqui, guardadas só neste aparelho.';

const MINI = `${portraitStyles.mini} mini ${styles.face}`;

/** The photo of a record in the list, read when near the screen; the eyes until then. */
function PhotoFace({ id }: { id: number | string }) {
  const box = useRef<HTMLSpanElement>(null);
  const [url, setUrl] = useState<string | null>(null);
  const alive = useRef(true);
  const address = useRef<string | null>(null);

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      if (address.current) {
        URL.revokeObjectURL(address.current);
        address.current = null;
      }
    };
  }, []);

  useNearInOrder(box, () => {
    readPhoto(Number(id)).then(
      (photo) => {
        if (photo && alive.current) {
          address.current = URL.createObjectURL(photo.corte);
          setUrl(address.current);
        }
      },
      () => undefined,
    );
  });

  return (
    <span ref={box} className={MINI} data-foto-de={id}>
      {/* biome-ignore lint/performance/noImgElement: a file of the device */}
      {url ? <img alt="" src={url} /> : <Eyes />}
    </span>
  );
}

function Face({ record, species }: { record: StoredRecord; species: Map<string, AppSpecies> }) {
  const photo = record.fotos?.[0];
  if (photo) {
    return <PhotoFace id={photo.id} />;
  }
  const sci = record.achados?.[0]?.sci || record.resumo;
  if (sci) {
    const known = species.get(sci);
    return <Portrait sci={sci} group={known?.grupo} inat={known?.inat} />;
  }
  return (
    <span className={MINI}>
      <Eyes />
    </span>
  );
}

function Names({ record, species }: { record: StoredRecord; species: Map<string, AppSpecies> }) {
  const names = listedSpecies(record);
  if (!names.length) {
    return namelessText(record);
  }
  // Neighbouring words stay in one text node, as in the current app: the kerning depends on it.
  const parts: (string | ReactElement)[] = [];
  const write = (text: string) => {
    const last = parts.length - 1;
    const before = parts[last];
    if (typeof before === 'string') {
      parts[last] = before + text;
    } else {
      parts.push(text);
    }
  };
  for (const [i, sci] of names.slice(0, 3).entries()) {
    const popular = species.get(sci)?.pop;
    if (i > 0) {
      write(', ');
    }
    if (popular) {
      write(popular);
    } else {
      parts.push(<i key={sci}>{sci}</i>);
    }
  }
  if (names.length > 3) {
    write(` e mais ${names.length - 3}`);
  }
  return parts;
}

export function RecordList({
  records,
  species,
  visit = 0,
  shown = true,
  onOpen,
}: {
  records: StoredRecord[];
  species: Map<string, AppSpecies>;
  /** The faces are remade at each visit, and give their files back on leaving. */
  visit?: number;
  shown?: boolean;
  onOpen(id: number): void;
}): ReactNode {
  return (
    <ul className={`${controls.list} lista`} id="gravacoes">
      {!records.length && <li className={`${controls.empty} vazio`}>{EMPTY}</li>}
      {records.map((record) => {
        const place = placeText(record);
        return (
          <li key={record.id}>
            <button
              type="button"
              className={`${controls.card} ${styles.card} cartao`}
              data-gravacao={record.id}
              onClick={() => onOpen(record.id)}
            >
              {shown ? (
                <Face key={visit} record={record} species={species} />
              ) : (
                <span className={MINI} />
              )}
              <span className={`${controls.name} nome`}>
                <Names record={record} species={species} />
              </span>
              <span className={`${controls.subtitle} sub`}>
                {listSubtitle(record)}
                {place && (
                  <>
                    <br />
                    {place}
                  </>
                )}
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

type Loaded = { records: StoredRecord[]; species: Map<string, AppSpecies> };

async function load(): Promise<Loaded> {
  const [records, species] = await Promise.all([
    // A database that does not open shows as an empty one.
    listRecords().catch((): StoredRecord[] => []),
    loadAppSpecies().catch((): AppSpecies[] => []),
  ]);
  return { records, species: new Map(species.map((one) => [one.sci, one])) };
}

export function RecordsScreen() {
  const { current, visit, open } = useNavigation();
  const shown = current.tela === 'gravacoes';
  const [loaded, setLoaded] = useState<Loaded | null>(null);

  // Read again at each entry to the screen.
  // biome-ignore lint/correctness/useExhaustiveDependencies: visit is the entry
  useEffect(() => {
    if (!shown) {
      return;
    }
    let alive = true;
    load().then((next) => {
      if (alive) {
        setLoaded(next);
      }
    });
    return () => {
      alive = false;
    };
  }, [shown, visit]);

  return (
    <Screen name="gravacoes">
      <h1>Registros</h1>
      {loaded ? (
        <RecordList
          {...loaded}
          visit={visit}
          shown={shown}
          onOpen={(id) => open('gravacao', { id })}
        />
      ) : (
        <ul className={`${controls.list} lista`} id="gravacoes" />
      )}
    </Screen>
  );
}
