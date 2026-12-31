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
        <p>Aqui vai entrar, aos poucos, tudo o que o Coaxo já faz.</p>
      </main>
      <footer className={styles.footer}>Versão de construção: {buildId}</footer>
    </div>
  );
}
