import { createElement, type ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { RichText } from '@/lib/RichText';

const renderKey = (key: string) => createElement('button', { type: 'button' }, key);

function render(text: string, withKeys = true): string {
  const props: { text: string; renderKey?: (key: string) => ReactNode } = { text };
  if (withKeys) {
    props.renderKey = renderKey;
  }
  // The class names of CSS Modules are not what these tests are about.
  return renderToStaticMarkup(createElement(RichText, props)).replace(/ class="[^"]*"/g, ' class');
}

const button = (key: string) => `<button type="button">${key}</button>`;

describe('RichText', () => {
  it('understands <i> and <b>, also nested', () => {
    expect(render('o <i>pere</i> do <b>bom <i>sapo</i></b>.')).toBe(
      'o <i>pere</i> do <b>bom <i>sapo</i></b>.',
    );
  });

  it('keeps the word, two keys in a row and the punctuation together', () => {
    expect(render('dessa data{feng}{hime}. Depois')).toBe(
      `dessa <span class>data${button('feng')}${button('hime')}.</span> Depois`,
    );
  });

  it('keeps a key with the punctuation after it, also next to a closed tag', () => {
    expect(render('a <b>parotoide</b>{jared}), e')).toBe(
      `a <b>parotoide</b><span class>${button('jared')}),</span> e`,
    );
  });

  it('shows any other tag as text', () => {
    expect(render('<script>x</script> <br> <i class="a">y')).toBe(
      '&lt;script&gt;x&lt;/script&gt; &lt;br&gt; &lt;i class=&quot;a&quot;&gt;y',
    );
  });

  it('shows a closing tag with no opening as text', () => {
    expect(render('a</b>b')).toBe('a&lt;/b&gt;b');
  });

  it('shows the key as text when nobody renders keys', () => {
    expect(render('data{feng}.', false)).toBe('<span class>data{feng}.</span>');
  });

  it('drops a key whose renderer returns nothing, as numero() does', () => {
    const html = renderToStaticMarkup(
      createElement(RichText, { text: 'data{x}.', renderKey: () => null }),
    );
    expect(html).toMatch(/>data\.<\/span>$/);
  });
});
