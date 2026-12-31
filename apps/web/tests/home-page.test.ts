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
    expect(html).toContain('>Aqui vai entrar, aos poucos, tudo o que o Coaxo já faz.</p>');
  });

  it('has no link or button: there is nowhere else to go yet', () => {
    expect(render()).not.toMatch(/<(a|button)[ >]/);
  });

  it('shows the first 7 characters of the build commit', () => {
    vi.stubEnv('NEXT_PUBLIC_BUILD_ID', '0123456789abcdef');
    expect(render()).toContain('Versão de construção: 0123456<');
  });

  it('says "local" when there is no build id', () => {
    vi.stubEnv('NEXT_PUBLIC_BUILD_ID', '');
    expect(render()).toContain('Versão de construção: local<');
  });

  it('does not hide the page from search engines and uses the shared icon', () => {
    expect(metadata.robots).toBeUndefined();
    expect(metadata.icons).toEqual({ icon: '/coaxo/icones/icone.svg' });
  });
});
