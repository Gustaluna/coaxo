import { createElement, Fragment, type ReactNode } from 'react';
import styles from './RichText.module.css';

type Tag = 'i' | 'b';
type Node = string | { tag: Tag; children: Node[] };

/** Builds the tree of <i> and <b>. Every other tag stays in the text. */
function parse(text: string): Node[] {
  const root: Node[] = [];
  const open: { tag: Tag; children: Node[] }[] = [];
  const add = (node: Node) => (open.at(-1)?.children ?? root).push(node);
  for (const piece of text.split(/(<\/?[ib]>)/)) {
    const match = /^<(\/?)([ib])>$/.exec(piece);
    const tag = match?.[2] as Tag | undefined;
    if (tag && !match?.[1]) {
      const element = { tag, children: [] };
      add(element);
      open.push(element);
    } else if (tag && open.at(-1)?.tag === tag) {
      open.pop();
    } else if (piece) {
      add(piece);
    }
  }
  return root;
}

// The same pattern as cita() in grupos.js: the word, the keys and the punctuation after them
// stay in one span that does not break across lines.
const CITED = /([^\s<>{}]*)((?:\{\w+\})+)([.,;:)]*)/g;

function renderText(text: string, renderKey?: (key: string) => ReactNode): ReactNode[] {
  const parts: ReactNode[] = [];
  let end = 0;
  for (const match of text.matchAll(CITED)) {
    const [whole, word, braces = '', punctuation] = match;
    const keys = [...braces.matchAll(/\{(\w+)\}/g)];
    parts.push(
      text.slice(end, match.index),
      <span key={match.index} className={`${styles.nowrap} junto`}>
        {word}
        {keys.map(([brace, key = ''], i) => (
          // The same key may be cited twice in a row, so the position is part of the identity.
          // biome-ignore lint/suspicious/noArrayIndexKey: the list is fixed by the text
          <Fragment key={i}>{renderKey ? renderKey(key) : brace}</Fragment>
        ))}
        {punctuation}
      </span>,
    );
    end = match.index + whole.length;
  }
  parts.push(text.slice(end));
  return parts;
}

function renderNodes(nodes: Node[], renderKey?: (key: string) => ReactNode): ReactNode[] {
  return nodes.map((node, i) => {
    const content =
      typeof node === 'string'
        ? renderText(node, renderKey)
        : createElement(node.tag, null, ...renderNodes(node.children, renderKey));
    // biome-ignore lint/suspicious/noArrayIndexKey: the list is fixed by the text
    return <Fragment key={i}>{content}</Fragment>;
  });
}

/**
 * Shows a text copied from the current app: <i>, <b> and {key}, each key drawn by renderKey.
 * Anything else is shown as written.
 */
export function RichText({
  text,
  renderKey,
}: {
  text: string;
  renderKey?: (key: string) => ReactNode;
}): ReactNode {
  return renderNodes(parse(text), renderKey);
}
