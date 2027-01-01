'use client';

// abrirPagina() of pagina.js: the page of a species.

import { useNavigation } from '@/frame/navigation';
import { groupOf } from '@/groups/group-of';
import type { Place } from '@/lib/place';
import { SpeciesMap } from '@/map/SpeciesMap';
import { PhotoStrip } from '@/photos/PhotoStrip';
import type { Situation } from '@/region/situations';
import { SongTypeButtons } from '@/songs/SongTypeButtons';
import controls from '@/styles/controls.module.css';
import type { Dossier } from '../dossier';
import { usePageExtras } from '../page-extras';
import { Block } from './Block';
import { knownKeys } from './citations';
import { Food } from './Food';
import { foodText, lifeText, sexText } from './facts';
import { joinList } from './format';
import { Life } from './Life';
import { Places } from './Places';
import { POISON_LEVELS, Poison } from './Poison';
import { References } from './References';
import { Sexes } from './Sexes';
import { Size } from './Size';
import { SongBlock } from './SongBlock';
import { Sources } from './Sources';
import { STATUS_KEYS, Status } from './Status';
import { sizes } from './sizes';
import styles from './species-page.module.css';

const SITUATIONS: Record<Situation, string> = {
  esperada: 'é esperada',
  rara: 'pode aparecer, mas não é comum',
  longe: 'não é esperada, embora viva no país',
  fora: 'fica fora da área conhecida',
};

export function SpeciesPage({
  dossier,
  situation,
  place,
}: {
  dossier: Dossier;
  situation: Situation | null;
  place: Place | null;
}) {
  const { open, back } = useNavigation();
  const { encounters } = usePageExtras();
  const { sci, pop, ap, en, fam, grupo, inat, poison, song, sources } = dossier;
  // The text at the top: about the species, or else about its family.
  const about = dossier.about || dossier.familyText;
  const size = sizes(dossier);
  const sex = sexText(dossier);
  const food = foodText(dossier);
  const life = lifeText(dossier);
  // "Referências completas" lists the sources in the order abrirPagina() uses them, not the one
  // on screen; the map model closes the list.
  const used = knownKeys(
    [
      'amphibiaweb',
      song?.[1],
      ...(about?.[1] ?? []),
      ...size.sources,
      ...sex.sources,
      ...food.sources,
      ...(poison?.sources ?? []),
      ...(life?.sources ?? []),
      ...STATUS_KEYS,
      'geomodelo',
    ],
    sources,
  );
  const group = groupOf(grupo);
  return (
    <>
      <button type="button" className={`${controls.back} voltar`} data-voltar="" onClick={back}>
        ‹ Voltar
      </button>
      <PhotoStrip species={{ sci, inat, pop }} group={grupo} />
      <header className={`${styles.title} titulo`}>
        {pop ? (
          <>
            <h1>{pop}</h1>
            <p className={`${styles.scientific} cientifico`}>
              <i>{sci}</i>
            </p>
          </>
        ) : (
          <h1>
            <i>{sci}</i>
          </h1>
        )}
        <p className={`${controls.soft} suave`}>
          <button
            type="button"
            className={`${styles.inSentence} na-frase`}
            data-grupos={group}
            onClick={() => open('grupos', { grupo: group })}
          >
            {grupo}
          </button>
          {` da família ${fam}.${ap ? ` Também chamada de ${joinList(ap.split(', '))}.` : ''}${!pop && en ? ` Em inglês: ${en}.` : ''}`}
        </p>
        {place && situation && (
          <p className={`${styles.here} aqui`} data-situacao={situation}>
            {`Em ${place.nome}, ${SITUATIONS[situation]}.`}
          </p>
        )}
        <SongTypeButtons sci={sci} />
        <button
          type="button"
          className={`${controls.textLink} ligado`}
          data-fig={sci}
          onClick={() => open('figurinha', { sci })}
        >
          {encounters
            ? `No seu álbum: ${encounters} ${encounters === 1 ? 'encontro' : 'encontros'}`
            : 'Ainda falta no seu álbum'}
        </button>
        {poison?.level === 3 && (
          <p className={`${styles.alert} alerta`}>{`${POISON_LEVELS[3]}. ${poison.text}`}</p>
        )}
        {about && (
          <>
            <p>{about[0]}</p>
            <Sources keys={about[1]} sources={sources} />
          </>
        )}
      </header>
      <SongBlock dossier={dossier} />
      <Block title="Onde ocorre">
        <SpeciesMap dossier={dossier} place={place}>
          <Places dossier={dossier} />
        </SpeciesMap>
      </Block>
      <Size size={size} dossier={dossier} />
      <Sexes paragraph={sex} dossier={dossier} />
      <Food paragraph={food} dossier={dossier} />
      <Poison dossier={dossier} />
      <Life paragraph={life} dossier={dossier} />
      <Status dossier={dossier} />
      <References dossier={dossier} keys={used} />
    </>
  );
}
