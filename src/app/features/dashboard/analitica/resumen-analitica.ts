import { Component, input, signal } from '@angular/core';
import { variacion } from './comun';

export interface TarjetaKpi { titulo: string; icono: string; valor: string; var: ReturnType<typeof variacion>; ayuda: string }

/** Tarjetas de indicadores y hallazgos automáticos (en celular, 3 hallazgos y «Ver más»). */
@Component({ selector: 'app-resumen-analitica', host: { class: 'flex min-w-0 flex-col gap-6' }, templateUrl: './resumen-analitica.html' })
export class ResumenAnalitica {
  readonly kpis = input.required<TarjetaKpi[]>();
  readonly hallazgos = input.required<{ tipo: string; titulo: string; detalle: string }[]>();
  readonly todosHallazgos = signal(false);

  iconoHallazgo(tipo: string) { return tipo === 'positivo' ? 'pi pi-check-circle' : tipo === 'alerta' ? 'pi pi-exclamation-triangle' : 'pi pi-info-circle'; }
  claseHallazgo(tipo: string) {
    return tipo === 'positivo' ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
      : tipo === 'alerta' ? 'border-amber-200 bg-amber-50 text-amber-900' : 'border-sky-200 bg-sky-50 text-sky-900';
  }
}
