import type { Metadata } from 'next';
import { APP_BASE } from '@/lib/site-paths';
import styles from './not-found.module.css';

// Without this file the export gets the default 404 of Next.js, whose <title> moves around in
// the HTML from one build to the next. Keep the title here, never as a <title> in the JSX.
export const metadata: Metadata = { title: 'Página não encontrada · Coaxo' };

export default function NotFound() {
  return (
    <div className={styles.screen}>
      <header className={styles.header}>
        <span className={styles.brand}>Coaxo</span>
      </header>
      <main className={styles.content}>
        <h1>Página não encontrada</h1>
        <a className={styles.button} href={APP_BASE}>
          Ir para o começo
        </a>
      </main>
    </div>
  );
}
