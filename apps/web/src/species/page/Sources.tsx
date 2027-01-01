// fontes() of pagina.js: "Fonte: ..." beside a piece of information.

import { Fragment } from 'react';
import { shortReference } from '@/map/short-reference';
import controls from '@/styles/controls.module.css';
import type { Source } from '../dossier';
import { knownKeys } from './citations';

export function Sources({
  keys,
  sources,
}: {
  keys: (string | undefined)[];
  sources: Record<string, Source>;
}) {
  const known = knownKeys(keys, sources);
  if (!known.length) {
    return null;
  }
  return (
    <p className={`${controls.source} fonte`}>
      {/* One text node, as in the current app: two would be drawn a subpixel apart. */}
      {'Fonte: '}
      {known.map((key, i) => {
        const [citation, link] = sources[key] as Source;
        return (
          <Fragment key={key}>
            {i > 0 && '; '}
            <a target="_blank" rel="noopener" href={link}>
              {shortReference(citation)}
            </a>
          </Fragment>
        );
      })}
    </p>
  );
}
