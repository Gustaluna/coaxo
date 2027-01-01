// folhaDeCreditos() of app.js: a sheet with thousands of credits, which come in on scroll.

import { type ReactNode, useLayoutEffect, useState } from 'react';
import { GrowingList } from '@/lib/GrowingList';
import controls from '@/styles/controls.module.css';
import type { Credit } from './credits';
import styles from './settings.module.css';

const NONE: Credit[] = [];

export function CreditsSheet({
  title,
  intro,
  credits,
}: {
  title: string;
  intro: string;
  credits: Credit[];
}): ReactNode {
  // As the current app, the sheet opens with the list empty and fills it after: with the rows
  // already there, the browser would focus the list, which scrolls, instead of "Fechar".
  const [filled, setFilled] = useState(false);
  // Before the paint: the sheet is never seen with the empty list.
  useLayoutEffect(() => setFilled(true), []);
  return (
    <>
      <h2>{title}</h2>
      <p className={`${controls.soft} suave`}>{intro}</p>
      {/* "creditos" is also what the list is watched by: it is the one that scrolls. */}
      <GrowingList
        className={`${styles.credits} creditos`}
        items={filled ? credits : NONE}
        itemKey={(credit) => `${credit.url} ${credit.sci ?? ''} ${credit.text}`}
        renderItem={({ url, sci, text }) => (
          <a href={url} target="_blank" rel="noopener">
            {sci === undefined ? (
              text
            ) : (
              <>
                <i>{sci}</i>
                {/* One piece of text, as in the current app: split in two, letters move. */}
                {`: ${text}`}
              </>
            )}
          </a>
        )}
      />
      <button type="button" className={`${controls.quiet} quieto`} data-fechar="">
        Fechar
      </button>
    </>
  );
}
