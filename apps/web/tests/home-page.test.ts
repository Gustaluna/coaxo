import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { metadata } from '@/app/layout';
import HomePage from '@/app/page';

function render(): string {
  return renderToStaticMarkup(createElement(HomePage));
}

describe('home page', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('shows the texts of the spec', () => {
    const html = render();
    expect(html).toContain('>Coaxo<');
    expect(html).toContain('>O novo Coaxo está em construção</h1>');
    expect(html).toContain(
      'Aqui vai entrar, aos poucos, tudo o que o Coaxo já faz. Por enquanto, continue usando o app atual.',
    );
    expect(html).toContain(
      'Seu álbum e seus registros continuam no app atual. Esta página não mexe neles.',
    );
  });

  it('links to the current app with a plain anchor, outside the base path', () => {
    expect(render()).toMatch(/<a [^>]*href="\/coaxo\/"[^>]*>Abrir o Coaxo<\/a>/);
  });

  it('shows the first 7 characters of the build commit', () => {
    vi.stubEnv('NEXT_PUBLIC_BUILD_ID', '0123456789abcdef');
    expect(render()).toContain('Versão de construção: 0123456<');
  });

  it('says "local" when there is no build id', () => {
    vi.stubEnv('NEXT_PUBLIC_BUILD_ID', '');
    expect(render()).toContain('Versão de construção: local<');
  });

  it('keeps the page out of search engines and uses the legacy icon', () => {
    expect(metadata.robots).toEqual({ index: false, follow: false });
    expect(metadata.icons).toEqual({ icon: '/coaxo/icones/icone.svg' });
  });
});
