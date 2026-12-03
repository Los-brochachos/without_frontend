import { describe, expect, it } from 'vitest';
import { calcularPendientes } from './requiere-atencion';

describe('Resumen · Requiere atención', () => {
  const s = (key: string, rows: unknown[], extra = {}) => ({ key, title: '', menu: '', icono: '', count: rows.length, rows, loading: false, error: '', ...extra });
  const ahora = new Date(2026, 11, 2, 12);

  it('calcula los pendientes, pone primero los urgentes y al final los que están en 0', () => {
    const p = calcularPendientes([
      s('pedidos', [{ estado: 'RECIBIDO', prioridad: 'MEDIA', fechaEntregaEstimada: '2026-12-02' }, { estado: 'ENTREGADO', fechaEntregaEstimada: '2026-01-01' }]),
      s('atenciones', [{ estado: 'PROGRAMADA', fechaFinProgramada: '2026-12-02T11:00:00' }, { estado: 'PROGRAMADA', fechaFinProgramada: '2026-12-02T13:00:00' }]),
      s('fallas', [{ estado: 'PENDIENTE' }, { estado: 'RESUELTA' }]),
      s('conductores', [{ fechaVencimientoLicencia: '2026-12-01' }, { fechaVencimientoLicencia: '2026-12-31' }, { fechaVencimientoLicencia: '2027-06-01' }]),
    ], ahora);
    expect(Object.fromEntries(p.map(x => [x.clave, x.total]))).toEqual({ vencidas: 1, fallas: 1, licencias: 2, programar: 1, atrasados: 0 });
    expect(p.at(-1)!.clave).toBe('atrasados');
    expect(p[0].urgente).toBe(true);
    expect(p.find(x => x.clave === 'programar')!.urgente).toBe(false);
  });

  it('solo usa los módulos del rol que cargaron bien', () => {
    expect(calcularPendientes([s('fallas', [], { error: 'x' }), s('alertas', [], { loading: true })], ahora)).toEqual([]);
  });
});
