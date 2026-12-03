import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ESPERA_RECARGA_MS, recargarSiVersionVieja } from './version-vieja';

describe('Recarga tras un despliegue', () => {
  beforeEach(() => sessionStorage.clear());
  const error = new TypeError('Failed to fetch dynamically imported module: https://x/chunk-A.js');

  it('abre la versión nueva una vez y no entra en bucle', () => {
    const ir = vi.fn();
    expect(recargarSiVersionVieja(error, '/a', ir, 100_000)).toBe(true);
    expect(recargarSiVersionVieja(error, '/a', ir, 101_000)).toBe(false);
    expect(recargarSiVersionVieja(error, '/a', ir, 100_000 + ESPERA_RECARGA_MS)).toBe(true);
    expect(ir).toHaveBeenCalledTimes(2);
  });

  it('ignora cualquier otro error', () => {
    const ir = vi.fn();
    expect(recargarSiVersionVieja(new Error('HTTP 500'), '/a', ir)).toBe(false);
    expect(recargarSiVersionVieja(undefined, '/a', ir)).toBe(false);
    expect(ir).not.toHaveBeenCalled();
  });
});
