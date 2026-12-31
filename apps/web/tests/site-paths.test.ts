import { describe, expect, it } from 'vitest';
import { APP_BASE, SHARED_BASE, sharedUrl } from '@/lib/site-paths';

describe('site paths', () => {
  it('knows where the new app and the shared files live', () => {
    expect(APP_BASE).toBe('/coaxo/novo/');
    expect(SHARED_BASE).toBe('/coaxo/');
  });

  it('builds the public URL of a legacy file', () => {
    expect(sharedUrl('modelo/ouvido.onnx?v=3')).toBe('/coaxo/modelo/ouvido.onnx?v=3');
    expect(sharedUrl('')).toBe('/coaxo/');
  });

  it('rejects a path with a leading slash', () => {
    expect(() => sharedUrl('/fontes/alegreya.woff2')).toThrow('leading slash');
  });

  it('rejects a path that contains ".."', () => {
    expect(() => sharedUrl('fontes/../sw.js')).toThrow('..');
  });
});
