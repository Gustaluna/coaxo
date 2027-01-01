'use client';

// encher() of app.js: long lists come in as the person scrolls.

import { type HTMLAttributes, type ReactNode, useRef, useState } from 'react';
import { useNearViewport } from '@/frame/use-near-viewport';

const STEP = 60;
// Almost three screens ahead, so that the list never ends under the finger.
const AHEAD_PX = 2400;

/**
 * A <ul> that shows 60 items at a time. A new "items" array starts again from the first 60, so
 * whoever uses it keeps the same array while the list is the same.
 */
export function GrowingList<T>({
  items,
  itemKey,
  renderItem,
  ...rest
}: {
  items: T[];
  itemKey(item: T): string;
  renderItem(item: T): ReactNode;
} & HTMLAttributes<HTMLUListElement>): ReactNode {
  const [shown, setShown] = useState({ items, count: STEP, list: 0 });
  // Adjusted while rendering, so that a new list is never shown at the length of the old one.
  if (shown.items !== items) {
    setShown({ items, count: STEP, list: shown.list + 1 });
  }
  const { count, list } = shown;
  const end = useRef<HTMLLIElement>(null);
  useNearViewport(end, () => setShown((old) => ({ ...old, count: old.count + STEP })), AHEAD_PX);

  return (
    <ul {...rest}>
      {items.slice(0, count).map((item) => (
        // As the current app, which empties the <ul>: nothing of the old list is reused.
        <li key={`${list} ${itemKey(item)}`}>{renderItem(item)}</li>
      ))}
      {/* A new element at each step, to be watched again. */}
      {count < items.length && <li key={`end ${list} ${count}`} ref={end} className="fim" />}
    </ul>
  );
}
