import type { Group } from './group-of';
import * as texts from './group-texts';

export type Tab = Group | 'geral';

/**
 * Every text of a part that cites a source, in the order grupos.js builds them, which is not the
 * order on screen: in a group page the story blocks come before the parts of the model.
 */
export function citedTexts(tab: Tab): string[] {
  if (tab !== 'geral') {
    return [
      texts.GROUP_LEADS[tab],
      ...texts.STORIES[tab].flatMap((story) => story.paragraphs),
      ...texts.PARTS[tab].map((part) => part.text),
    ];
  }
  return [
    texts.RECOGNIZE,
    ...texts.NAMES_POINTS,
    texts.ORIGIN_INTRO,
    ...texts.TIMELINE.map(([, what]) => what),
    texts.ORIGIN_NOTE,
    ...texts.COUNTS.map(([, what]) => what),
    ...texts.EXTREMES.map((extreme) => extreme.text),
    ...texts.REPRODUCTION,
    texts.CALLS,
    texts.THREAT_END,
    texts.THREAT_CAUSES,
    ...texts.MYTHS.map(([, answer]) => answer),
    texts.MYTHS_NOTE,
  ];
}
