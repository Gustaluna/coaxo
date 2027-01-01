// "Saber mais": the sites about the species and every source the page used.

import controls from '@/styles/controls.module.css';
import type { Dossier, Source } from '../dossier';
import { Block } from './Block';

function SiteLink({ href, name }: { href: string; name: string }) {
  return (
    <a className={`${controls.linkButton} link`} target="_blank" rel="noopener" href={href}>
      {name}
    </a>
  );
}

/** keys: in the order the page used them, already without repeats and only with a source. */
export function References({ dossier, keys }: { dossier: Dossier; keys: string[] }) {
  const { sci, amphibiaWeb, inat, gbif, sources } = dossier;
  const inatPath = inat ? `taxa/${+inat}` : `search?q=${encodeURIComponent(sci)}`;
  return (
    <Block title="Saber mais">
      <div className={`${controls.actions} acoes`}>
        {amphibiaWeb ? (
          <SiteLink href={`https://amphibiaweb.org/species/${+amphibiaWeb}`} name="AmphibiaWeb" />
        ) : null}
        <SiteLink href={`https://www.inaturalist.org/${inatPath}`} name="iNaturalist" />
        {gbif ? <SiteLink href={`https://www.gbif.org/species/${+gbif}`} name="GBIF" /> : null}
      </div>
      <details>
        <summary className={controls.summary}>Referências completas</summary>
        <ul className={`${controls.references} refs`}>
          {keys.map((key) => {
            const [citation, link] = sources[key] as Source;
            return (
              <li key={key}>
                {`${citation}. `}
                <a target="_blank" rel="noopener" href={link}>
                  Abrir
                </a>
              </li>
            );
          })}
        </ul>
      </details>
    </Block>
  );
}
