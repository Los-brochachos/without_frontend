import { describe, expect, it } from 'vitest';
import { MESES_RESUMEN, porEstado, porMes } from './analitica-general';

describe('Resumen · Analítica general', () => {
  it('agrupa por mes, cruza el cambio de año y deja en 0 los meses vacíos', () => {
    const meses = porMes([{ f: '2026-11-30' }, { f: '2026-12-01T08:00:00' }, { f: '2027-02-03' }, { f: '2026-01-01' }, { f: null }], 'f', new Date(2027, 1, 15));
    expect(meses).toHaveLength(MESES_RESUMEN);
    expect(meses.map(m => m.total)).toEqual([0, 0, 1, 1, 0, 1]);
  });

  it('cuenta por estado de mayor a menor', () => {
    expect(porEstado([{ estado: 'EN_CURSO' }, { estado: 'FINALIZADA' }, { estado: 'FINALIZADA' }, {}]).map(e => [e.nombre, e.total]))
      .toEqual([['Finalizada', 2], ['En curso', 1]]);
  });
});
