import { sharedUrl } from '@/lib/site-paths';
import styles from './page.module.css';

export default function HomePage() {
  const buildId = process.env.NEXT_PUBLIC_BUILD_ID?.slice(0, 7) || 'local';

  return (
    <div className={styles.screen}>
      <header className={styles.header}>
        <span className={styles.brand}>Coaxo</span>
      </header>
      <main className={styles.content}>
        <h1>O novo Coaxo está em construção</h1>
        <p>
          Aqui vai entrar, aos poucos, tudo o que o Coaxo já faz. Por enquanto, continue usando o
          app atual.
        </p>
        {/* A plain <a>: <Link> would prefix the base path of the new app. */}
        <a className={styles.button} href={sharedUrl('')}>
          Abrir o Coaxo
        </a>
        <p className={styles.notice}>
          Seu álbum e seus registros continuam no app atual. Esta página não mexe neles.
        </p>
      </main>
      <footer className={styles.footer}>Versão de construção: {buildId}</footer>
    </div>
  );
}
