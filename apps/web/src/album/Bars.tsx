// barras() of album.js: bars of one color, with the number on touch.

import styles from './album.module.css';
import { type Bar, plural } from './collection';

export function Bars({ bars }: { bars: Bar[] }) {
  const most = Math.max(1, ...bars.map((bar) => bar.count));
  const spoken = bars.filter((bar) => bar.count).map((bar) => `${bar.title}: ${bar.count}`);
  return (
    <div className={`${styles.bars} barras`} role="img" aria-label={spoken.join('; ') || 'nenhum'}>
      {bars.map(({ title, axis, count }) => (
        <span
          key={title}
          className={`${styles.column} coluna`}
          data-dica={`${title}: ${plural(count, 'vez', 'vezes')}`}
          tabIndex={count ? 0 : -1}
        >
          <i style={{ height: `${count ? Math.max(6, (count / most) * 100).toFixed(1) : 0}%` }} />
          <small>{axis}</small>
        </span>
      ))}
    </div>
  );
}
