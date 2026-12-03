import { Component, computed, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ChartConfiguration, TooltipItem } from 'chart.js';
import { tieneRol } from '../../../core/auth/access';
import { PortalPreferencias } from '../../../core/services/portal-preferencias';
import { CLARO, OSCURO, Paleta, baseGrafico, numero } from '../analitica/comun';
import { Grafico } from '../analitica/grafico';

export interface SeccionResumen { key: string; title: string; menu: string; icono: string; count: number; rows: unknown[]; loading: boolean; error: string }

type Fila = Record<string, unknown>;
/** Módulos con actividad en el tiempo: campo de fecha y tablero completo (solo ADMIN, ANALISTA y SUPERADMIN). */
const MODULOS: Record<string, { fecha: string; analitica?: string }> = {
  pedidos: { fecha: 'fechaRegistro', analitica: '/dashboard/pedidos/analitica' },
  atenciones: { fecha: 'fechaInicioProgramada', analitica: '/dashboard/atenciones/analitica' },
  fallas: { fecha: 'fechaHora', analitica: '/dashboard/fallas/analitica' },
  alertas: { fecha: 'fechaHora' },
  historial: { fecha: 'fecha' },
};
export const MESES_RESUMEN = 6;

/** Registros por mes (los últimos `MESES_RESUMEN`, incluido el actual). Los meses vacíos van con 0. */
export function porMes(filas: Fila[], campo: string, hoy = new Date()): { etiqueta: string; total: number }[] {
  return Array.from({ length: MESES_RESUMEN }, (_, i) => {
    const mes = new Date(hoy.getFullYear(), hoy.getMonth() - (MESES_RESUMEN - 1 - i), 1);
    const clave = `${mes.getFullYear()}-${String(mes.getMonth() + 1).padStart(2, '0')}`;
    return {
      etiqueta: mes.toLocaleDateString('es-PE', { month: 'short' }).replace('.', '') + ' ' + mes.getFullYear(),
      total: filas.filter(f => String(f[campo] ?? '').startsWith(clave)).length,
    };
  });
}

/** Cantidad por estado, de mayor a menor. */
export function porEstado(filas: Fila[]): { nombre: string; total: number; porcentaje: number }[] {
  const conteo = new Map<string, number>();
  filas.forEach(f => { if (typeof f['estado'] === 'string') conteo.set(f['estado'], (conteo.get(f['estado']) ?? 0) + 1); });
  const total = [...conteo.values()].reduce((s, n) => s + n, 0) || 1;
  return [...conteo].map(([e, n]) => ({ nombre: e.charAt(0) + e.slice(1).toLowerCase().replaceAll('_', ' ').replace('preparacion', 'preparación').replace('reparacion', 'reparación'), total: n, porcentaje: 100 * n / total }))
    .sort((a, b) => b.total - a.total);
}

/** Cuadrantes de gráficos del Resumen: gráficos calculados con las mismas listas que cuentan las tarjetas. */
@Component({ selector: 'app-analitica-general', imports: [RouterLink, Grafico], host: { class: 'contents' }, templateUrl: './analitica-general.html' })
export class AnaliticaGeneral {
  private readonly preferencias = inject(PortalPreferencias);
  readonly secciones = input.required<SeccionResumen[]>();
  readonly pocos = input(false);
  readonly rol = input<string | undefined>();
  readonly p = computed<Paleta>(() => this.preferencias.oscuroActivo() ? OSCURO : CLARO);
  private readonly movil = typeof matchMedia !== 'undefined' && matchMedia('(max-width: 639px)').matches;
  readonly cargando = computed(() => this.secciones().some(s => s.loading));

  readonly modulos = computed(() => this.secciones().filter(s => MODULOS[s.key] && !s.loading && !s.error));
  private readonly elegido = signal('');
  readonly modulo = computed(() => this.modulos().find(s => s.key === this.elegido()) ?? this.modulos()[0] ?? null);
  elegir(key: string) { this.elegido.set(key); }
  readonly enlace = computed(() => tieneRol(this.rol(), 'ADMIN', 'ANALISTA') ? MODULOS[this.modulo()?.key ?? '']?.analitica ?? null : null);

  readonly barras = computed(() => {
    const lista = this.secciones().filter(s => !s.loading && !s.error && s.key !== 'areaCliente').sort((a, b) => b.count - a.count);
    const max = Math.max(1, ...lista.map(s => s.count));
    return lista.map(s => ({ key: s.key, nombre: s.menu, total: s.count, ancho: s.count ? Math.max(1.5, 100 * s.count / max) : 0 }));
  });

  readonly meses = computed(() => { const m = this.modulo(); return m ? porMes(m.rows as Fila[], MODULOS[m.key].fecha) : []; });
  readonly estados = computed(() => porEstado((this.modulo()?.rows ?? []) as Fila[]));
  readonly descripcion = computed(() => `${this.modulo()?.menu} por mes: ` + this.meses().map(m => `${m.etiqueta} ${m.total}`).join(', '));
  readonly numero = numero;

  readonly config = computed<ChartConfiguration>(() => {
    const p = this.p();
    const base = baseGrafico(p, this.movil);
    return {
      type: 'line',
      data: {
        labels: this.meses().map(m => m.etiqueta),
        datasets: [{ label: this.modulo()?.menu ?? '', data: this.meses().map(m => m.total), borderColor: p.serie1, backgroundColor: p.serie1 + '1f', fill: true,
          borderWidth: 2, cubicInterpolationMode: 'monotone', pointRadius: 3, pointHoverRadius: 5, pointBackgroundColor: p.serie1, pointBorderColor: p.superficie, pointBorderWidth: 2 }],
      },
      options: { ...base, plugins: { ...base.plugins, tooltip: { ...base.plugins.tooltip, displayColors: false,
        callbacks: { label: (c: TooltipItem<'line'>) => `${c.parsed.y} registro${c.parsed.y === 1 ? '' : 's'}` } } } },
    } as ChartConfiguration;
  });
}
