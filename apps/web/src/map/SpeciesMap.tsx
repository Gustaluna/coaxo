'use client';

// The map of abrirPagina() in pagina.js: what goes in "Onde ocorre", after its title.

import './map.tokens.css';
import { Fragment, type ReactNode, useEffect, useRef, useState } from 'react';
import type { Place } from '@/lib/place';
import type { Dossier } from '@/species/dossier';
import controls from '@/styles/controls.module.css';
import { cancelMap, drawMap, type MapResult } from './draw-map';
import styles from './map.module.css';
import { shortReference } from './short-reference';

type Props = { dossier: Dossier; place: Place | null; children: ReactNode };

export function SpeciesMap(props: Props): ReactNode {
  // Another species starts over: its own canvas, near view and empty legend.
  return <MapOf key={props.dossier.sci} {...props} />;
}

type Drawn = { result: MapResult; gbif: boolean };

function MapOf({ dossier, place, children }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [world, setWorld] = useState(false);
  const [drawn, setDrawn] = useState<Drawn | null>(null);

  useEffect(() => {
    const element = canvas.current;
    if (!element) {
      return;
    }
    let alive = true;
    const request = requestAnimationFrame(() => {
      drawMap(element, {
        sci: dossier.sci,
        countries: dossier.countries,
        introduced: dossier.introduced,
        states: dossier.facts.uf || [],
        gbif: dossier.gbif,
        place,
        world,
        onPaint: () => setDrawn((old) => old && { ...old, gbif: true }),
      }).then(
        (result) => {
          if (result && alive) {
            setDrawn({ result, gbif: false });
          }
        },
        (error: unknown) => console.error(error),
      );
    });
    return () => {
      alive = false;
      cancelAnimationFrame(request);
      cancelMap(element);
    };
  }, [dossier, place, world]);

  return (
    <>
      <div className={`${styles.map} mapa`}>
        <canvas
          ref={canvas}
          data-mapa=""
          data-sci={dossier.sci}
          role="img"
          aria-label="Mapa de onde a espécie ocorre"
        />
        <button
          type="button"
          className={`${controls.quiet} ${styles.world}`}
          data-mundo=""
          onClick={() => setWorld((old) => !old)}
        >
          {world ? 'Ver de perto' : 'Ver o mundo'}
        </button>
      </div>
      <ul className={`${styles.legend} legenda`} data-legenda="">
        {drawn && <Legend dossier={dossier} drawn={drawn} />}
      </ul>
      {children}
      <p className={`${controls.source} fonte`} data-fontemapa="">
        {drawn && <MapSource dossier={dossier} drawn={drawn} />}
      </p>
    </>
  );
}

function Legend({ dossier, drawn }: { dossier: Dossier; drawn: Drawn }) {
  const { result, gbif } = drawn;
  const entries = [
    dossier.countries.length > 0 && [
      styles.country,
      dossier.facts.uf?.length ? 'estados e países' : 'países',
    ],
    dossier.introduced.length > 0 && [styles.introduced, 'levada por pessoas'],
    result.area && [styles.area, 'área provável'],
    result.records > 0 && [styles.record, 'levantamentos na Mata Atlântica'],
    result.seesPlace && [styles.you, 'você'],
    gbif && [styles.gbif, 'registros do GBIF'],
  ];
  return entries.map(
    (entry) =>
      entry && (
        <li key={entry[1]}>
          <i className={entry[0]} />
          {entry[1]}
        </li>
      ),
  );
}

function MapSource({ dossier, drawn }: { dossier: Dossier; drawn: Drawn }) {
  const { result, gbif } = drawn;
  const keys = [
    'amphibiaweb',
    dossier.facts.uf?.length ? 'fauna' : '',
    result.area ? 'geomodelo' : '',
    result.records ? 'atlantic' : '',
  ].filter(Boolean);
  return (
    <>
      {'Fonte: '}
      {keys.map((key, i) => {
        const [citation, link] = dossier.sources[key] as [string, string];
        return (
          <Fragment key={key}>
            {i > 0 && '; '}
            <a target="_blank" rel="noopener" href={link}>
              {shortReference(citation)}
            </a>
          </Fragment>
        );
      })}
      .
      {gbif && (
        <>
          {' Registros: '}
          <a
            target="_blank"
            rel="noopener"
            href={`https://www.gbif.org/species/${Number(dossier.gbif)}`}
          >
            GBIF
          </a>
          .
        </>
      )}
    </>
  );
}
