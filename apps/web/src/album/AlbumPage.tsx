'use client';

// The HTML of abrir() of album.js. Who loads the data and decides what to show is AlbumScreen.

import controls from '@/styles/controls.module.css';
import styles from './album.module.css';
import { type AlbumModel, type Family, plural, type Scope, type Show } from './collection';
import { StickerCard } from './StickerCard';

export type AlbumActions = {
  openSticker(sci: string): void;
  choosePlace(): void;
  chooseScope(scope: Scope): void;
  chooseShow(show: Show): void;
  openFamilies(): void;
  exportAlbum(): void;
  /** Watches the sticky name of a family. */
  watchHeader(header: HTMLElement | null): void;
};

const SCOPES: [Scope, string][] = [
  ['aqui', 'Da região'],
  ['pais', 'Do país'],
  ['minhas', 'As minhas'],
];
const FILTERS: [Show, string][] = [
  ['todas', 'Todas'],
  ['coladas', 'Coladas'],
  ['faltam', 'Faltam'],
];

const NO_PADDING = { paddingInline: 0 };

function emptyText(model: AlbumModel): string {
  if (model.show === 'faltam') {
    return 'Não falta nenhuma. O álbum está completo!';
  }
  return model.scope === 'minhas' || model.show === 'coladas'
    ? 'Grave um canto ou tire uma foto. Quando o app reconhecer a espécie, toque em “Colar no álbum”.'
    : 'Preparando a lista da sua região…';
}

function FamilySection({
  family,
  jumps,
  actions,
}: {
  family: Family;
  /** With more than two families, the name takes to any other. */
  jumps: boolean;
  actions: AlbumActions;
}) {
  const { name, have, total } = family;
  const title = (
    <>
      <h2>{name}</h2>
      <span className={`${styles.amount} tanto`}>
        {have} de {total}
      </span>
    </>
  );
  return (
    <section className={`${styles.familySheet} folha-album`} data-familia={name}>
      <header ref={actions.watchHeader}>
        {jumps ? (
          <button
            type="button"
            data-familias=""
            aria-label={`${name}, ${have} de ${total}. Ir para outra família`}
            onClick={actions.openFamilies}
          >
            {title}
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="m7 10 5 5 5-5" />
            </svg>
          </button>
        ) : (
          title
        )}
      </header>
      {family.text && <p className={`${controls.soft} suave`}>{family.text}</p>}
      {family.genera.map(([genus, stickers]) => (
        <Genus key={genus} genus={genus}>
          {stickers.map((sticker) => (
            <StickerCard
              key={sticker.sci}
              sticker={sticker}
              inGenus
              onClick={() => actions.openSticker(sticker.sci)}
            />
          ))}
        </Genus>
      ))}
    </section>
  );
}

function Genus({ genus, children }: { genus: string; children: React.ReactNode }) {
  return (
    <>
      <h3>
        <i>{genus}</i>
      </h3>
      <div className={`${styles.stickers} figurinhas`}>{children}</div>
    </>
  );
}

/** `shown` is how many families are on the screen: they come one at a time. */
export function AlbumPage({
  model,
  shown,
  actions,
}: {
  model: AlbumModel;
  shown: number;
  actions: AlbumActions;
}) {
  const { species, phase, score, medals, families, outside } = model;
  return (
    <>
      <h1>Álbum</h1>
      <div className={`${styles.phase} fase`}>
        <div
          className={`${styles.egg} ovo`}
          style={{ '--parte': phase.part.toFixed(3) } as React.CSSProperties}
        >
          <b>{species}</b>
        </div>
        <div>
          <p className={`${controls.name} nome`}>{phase.name}</p>
          <p className={`${controls.soft} suave`}>
            {(species
              ? `${plural(species, 'espécie', 'espécies')}, ${plural(model.encounters, 'encontro', 'encontros')}.`
              : 'Nenhuma figurinha ainda.') + phase.next}
          </p>
        </div>
      </div>
      {model.noPlace ? (
        <div className={`${controls.empty} vazio`} style={NO_PADDING}>
          Escolha o seu lugar para ver quais figurinhas dá para colar por aí.
          <button
            type="button"
            className={`${controls.solid} cheio`}
            data-abrir-lugar=""
            onClick={actions.choosePlace}
          >
            Escolher lugar
          </button>
        </div>
      ) : (
        // biome-ignore lint/a11y/useSemanticElements: the same elements as album.js
        <div className={`${controls.tabs} troca`} role="group" aria-label="Que figurinhas mostrar">
          {SCOPES.map(([scope, label]) => (
            <button
              key={scope}
              type="button"
              data-escopo={scope}
              aria-pressed={scope === model.scope}
              onClick={() => actions.chooseScope(scope)}
            >
              {label}
            </button>
          ))}
        </div>
      )}
      {score && (
        <>
          <div className={`${styles.score} placar`}>
            <p>
              <b>{score.have.toLocaleString('pt-BR')}</b>
              {` de ${score.total.toLocaleString('pt-BR')} ${score.where}`}
            </p>
            <div className={`${styles.bar} barra`}>
              <span
                style={{
                  width: `${(score.total ? (score.have / score.total) * 100 : 0).toFixed(1)}%`,
                }}
              />
            </div>
          </div>
          {/* biome-ignore lint/a11y/useSemanticElements: the same elements as album.js */}
          <div className={`${controls.chips} fichas`} role="group" aria-label="Filtrar">
            {FILTERS.map(([show, label]) => (
              <button
                key={show}
                type="button"
                data-mostrar={show}
                aria-pressed={show === model.show}
                onClick={() => actions.chooseShow(show)}
              >
                {label}
              </button>
            ))}
          </div>
        </>
      )}
      <details className={`${styles.medals} medalhas`}>
        <summary className={controls.summary}>
          {`Conquistas: ${medals.filter((m) => m.earned).length} de ${medals.length}`}
        </summary>
        <ul>
          {medals.map((medal) => (
            <li key={medal.name} className={medal.earned ? `${styles.earned} ganha` : undefined}>
              <span className={`${styles.medal} medalha`}>
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d={medal.path} />
                </svg>
              </span>
              <span>
                <b>{medal.name}</b>
                <span className={`${controls.subtitle} sub`}>{medal.rule}</span>
              </span>
            </li>
          ))}
        </ul>
      </details>
      {!families.length && !outside.length && (
        <p className={`${controls.empty} vazio`} style={NO_PADDING}>
          {emptyText(model)}
        </p>
      )}
      {outside.length > 0 && (
        <section className={`${styles.familySheet} folha-album`}>
          <header>
            <h2>De outros lugares</h2>
            <span className={`${styles.amount} tanto`}>{outside.length}</span>
          </header>
          <p className={`${controls.soft} suave`}>
            {`Você encontrou, mas não ${outside.length === 1 ? 'é esperada' : 'são esperadas'} por aqui.`}
          </p>
          <div className={`${styles.stickers} figurinhas`}>
            {outside.map((sticker) => (
              <StickerCard
                key={sticker.sci}
                sticker={sticker}
                onClick={() => actions.openSticker(sticker.sci)}
              />
            ))}
          </div>
        </section>
      )}
      {families.slice(0, shown).map((family) => (
        <FamilySection
          key={family.name}
          family={family}
          jumps={families.length > 2}
          actions={actions}
        />
      ))}
      {/* Only after the last family: before that it would run from under the finger. */}
      {shown >= families.length && (
        <div className={`${styles.keepCopy} guardar-copia`}>
          <p className={`${controls.soft} suave`}>
            Seu álbum fica só neste aparelho.
            <br />
            Guarde uma cópia dele num arquivo.
          </p>
          <button
            type="button"
            className={`${controls.quiet} quieto`}
            data-exportar=""
            onClick={actions.exportAlbum}
          >
            Exportar meu álbum
          </button>
        </div>
      )}
    </>
  );
}
