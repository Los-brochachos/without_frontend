import { describe, expect, it } from 'vitest';
import { LADO_VISOR, limitarDesplazamiento } from './recortador-foto';
import { validarImagen } from '../../../../core/services/imagen/imagen-service';

describe('Foto de perfil · encuadre', () => {
  it('la imagen nunca deja huecos dentro del recuadro', () => {
    expect(limitarDesplazamiento(500, LADO_VISOR * 2)).toBe(LADO_VISOR / 2);
    expect(limitarDesplazamiento(-500, LADO_VISOR * 2)).toBe(-LADO_VISOR / 2);
    expect(limitarDesplazamiento(10, LADO_VISOR * 2)).toBe(10);
    expect(Math.abs(limitarDesplazamiento(80, LADO_VISOR))).toBe(0);
  });

  it('el límite de tamaño es configurable (el perfil se recorta antes de subir)', () => {
    const grande = new File([new Uint8Array(6 * 1024 * 1024)], 'foto.jpg', { type: 'image/jpeg' });
    expect(validarImagen(grande)).toContain('5 MB');
    expect(validarImagen(grande, 20)).toBeNull();
  });
});
