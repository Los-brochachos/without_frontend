import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { HttpErrorResponse } from '@angular/common/http';
import { RouterLink } from '@angular/router';
import { Subject, catchError, of, switchMap, tap } from 'rxjs';
import { ChartConfiguration, TooltipItem } from 'chart.js';
import { AnaliticaService } from '../../../core/services/analitica/analitica-service';
import { AnaliticaPedidos } from '../../../core/models/AnaliticaModel';
import { PortalPreferencias } from '../../../core/services/portal-preferencias';
import { CLARO, OSCURO, Paleta, baseGrafico, descargarCsv, numero, soles, solesCorto, variacion } from './comun';
import { FiltroPeriodo, RangoFechas } from './filtro-periodo';
import { Grafico } from './grafico';
import { MapaCalor } from './mapa-calor';
import { ResumenAnalitica } from './resumen-analitica';

const NOMBRE_ESTADO: Record<string, string> = {
  RECIBIDO: 'Recibido', EN_PREPARACION: 'En preparación', DESPACHADO: 'Despachado', ENTREGADO: 'Entregado',
};
/**
 * ANALISTA / ADMIN · Pedidos · Analítica de pedidos. Ruta: /dashboard/pedidos/analitica.
 * Un solo GET trae todo el tablero; los gráficos se recalculan en el navegador al cambiar el tema.
 */
@Component({ selector: 'app-analitica-pedidos', imports: [RouterLink, Grafico, FiltroPeriodo, MapaCalor, ResumenAnalitica], templateUrl: './analitica-pedidos.html' })
export class AnaliticaPedidosPage {
  private readonly service = inject(AnaliticaService);
  private readonly preferencias = inject(PortalPreferencias);
  readonly consulta = new Subject<RangoFechas>();

  readonly Math = Math;
  readonly datos = signal<AnaliticaPedidos | null>(null);
  readonly cargando = signal(true);
  readonly error = signal('');
  /** Tablas accesibles abiertas (una por gráfico). */
  readonly tablas = signal<Record<string, boolean>>({});
  readonly p = computed<Paleta>(() => this.preferencias.oscuroActivo() ? OSCURO : CLARO);

  /** Pantalla de celular (< 640 px): calendario a pantalla completa, gráficos más bajos y ejes con menos marcas. */
  readonly esMovil = signal(typeof matchMedia !== 'undefined' && matchMedia('(max-width: 639px)').matches);
  constructor() {
    this.consulta.pipe(
      tap(() => { this.cargando.set(true); this.error.set(''); }),
      switchMap(({ desde, hasta }) => this.service.pedidos(desde, hasta).pipe(catchError((e: HttpErrorResponse) => {
        this.error.set(e.status === 400 ? (e.error?.message || 'El rango de fechas no es válido.')
          : e.status === 403 ? 'Tu rol no tiene acceso a la analítica.'
          : 'No se pudo cargar la analítica. Intenta actualizar.');
        return of(null);
      }))),
      takeUntilDestroyed(),
    ).subscribe(d => { if (d) this.datos.set(d); this.cargando.set(false); });
    if (typeof matchMedia !== 'undefined') {
      const consulta = matchMedia('(max-width: 639px)');
      const alCambiar = (e: MediaQueryListEvent) => this.esMovil.set(e.matches);
      consulta.addEventListener('change', alCambiar);
      inject(DestroyRef).onDestroy(() => consulta.removeEventListener('change', alCambiar));
    }
  }

  alternarTabla(clave: string) { this.tablas.update(t => ({ ...t, [clave]: !t[clave] })); }

  // ---------- Formatos ----------
  readonly soles = soles;
  readonly numero = numero;
  readonly nombreEstado = (e: string) => NOMBRE_ESTADO[e] ?? e;
  readonly duracion = (h: number) => h >= 48 ? `${this.numero(h / 24, 1)} días` : `${this.numero(h, 1)} h`;

  // ---------- Tarjetas de indicadores ----------
  readonly kpis = computed(() => {
    const d = this.datos();
    if (!d) return [];
    const i = d.indicadores;
    return [
      { titulo: 'Pedidos', icono: 'pi pi-shopping-cart', valor: this.numero(i.pedidos.actual), var: variacion(i.pedidos), ayuda: 'Registrados en el periodo' },
      { titulo: 'Ingresos', icono: 'pi pi-wallet', valor: this.soles(i.ingresos.actual), var: variacion(i.ingresos), ayuda: 'Pedidos no cancelados' },
      { titulo: 'Ticket promedio', icono: 'pi pi-receipt', valor: this.soles(i.ticketPromedio.actual), var: variacion(i.ticketPromedio), ayuda: 'Ingreso por pedido' },
      { titulo: 'Entregas a tiempo', icono: 'pi pi-stopwatch', valor: i.entregaATiempo.actual == null ? '—' : `${this.numero(i.entregaATiempo.actual, 1)} %`,
        var: variacion(i.entregaATiempo, { puntos: true }), ayuda: 'En o antes de la fecha estimada' },
      { titulo: 'Ciclo promedio', icono: 'pi pi-sync', valor: i.cicloDias.actual == null ? '—' : `${this.numero(i.cicloDias.actual, 1)} días`,
        var: variacion(i.cicloDias, { menorEsMejor: true }), ayuda: 'De recibido a entregado' },
      { titulo: 'Cancelación', icono: 'pi pi-times-circle', valor: i.tasaCancelacion.actual == null ? '—' : `${this.numero(i.tasaCancelacion.actual, 1)} %`,
        var: variacion(i.tasaCancelacion, { puntos: true, menorEsMejor: true }), ayuda: 'Pedidos cancelados' },
    ];
  });

  // ---------- Gráficos (Chart.js) ----------
  readonly hayPronostico = computed(() => (this.datos()?.pronostico.length ?? 0) > 0);

  readonly configTendencia = computed<ChartConfiguration>(() => {
    const d = this.datos()!; const p = this.p(); const base = baseGrafico(p, this.esMovil());
    const n = d.tendencia.length;
    const real = [...d.tendencia.map(t => t.pedidos), ...d.pronostico.map(() => null)];
    // La proyección arranca en el último punto real para que la línea punteada continúe sin salto.
    const proyeccion = [...d.tendencia.map((t, i) => i === n - 1 ? t.pedidos : null), ...d.pronostico.map(x => x.pedidos)];
    const minimo = [...d.tendencia.map((t, i) => i === n - 1 ? t.pedidos : null), ...d.pronostico.map(x => x.minimo)];
    const maximo = [...d.tendencia.map((t, i) => i === n - 1 ? t.pedidos : null), ...d.pronostico.map(x => x.maximo)];
    return {
      type: 'line',
      data: {
        labels: [...d.tendencia.map(t => t.etiqueta), ...d.pronostico.map(x => x.etiqueta)],
        datasets: [
          { label: 'Pedidos', data: real, borderColor: p.serie1, backgroundColor: p.serie1, borderWidth: 2, cubicInterpolationMode: 'monotone',
            pointRadius: n > 40 ? 0 : 3, pointHoverRadius: 5, pointBackgroundColor: p.serie1, pointBorderColor: p.superficie, pointBorderWidth: 2 },
          { label: 'Proyección', data: proyeccion, borderColor: p.serie1, backgroundColor: p.serie1, borderWidth: 2, borderDash: [6, 5],
            cubicInterpolationMode: 'monotone', pointRadius: 0, pointHoverRadius: 4 },
          { label: 'Rango bajo', data: minimo, borderWidth: 0, pointRadius: 0, pointHoverRadius: 0, fill: false },
          { label: 'Rango probable', data: maximo, borderWidth: 0, pointRadius: 0, pointHoverRadius: 0,
            backgroundColor: p.serie1 + '24', fill: '-1' },
        ],
      },
      options: {
        ...base,
        plugins: {
          ...base.plugins,
          tooltip: {
            ...base.plugins.tooltip,
            filter: (item: TooltipItem<'line'>) => item.datasetIndex < 2 && item.raw != null
              && !(item.datasetIndex === 1 && item.dataIndex === n - 1),
            callbacks: {
              afterBody: (items: TooltipItem<'line'>[]) => {
                const i = items[0]?.dataIndex ?? -1;
                if (i >= 0 && i < n) return `Cancelados: ${d.tendencia[i].cancelados} · Ingresos: ${this.soles(d.tendencia[i].ingresos)}`;
                const f = d.pronostico[i - n];
                return f ? `Rango probable: ${this.numero(f.minimo, 1)} – ${this.numero(f.maximo, 1)}` : '';
              },
            },
          },
        },
      },
    } as ChartConfiguration;
  });

  readonly configIngresos = computed<ChartConfiguration>(() => {
    const d = this.datos()!; const p = this.p(); const base = baseGrafico(p, this.esMovil());
    return {
      type: 'bar',
      data: {
        labels: d.tendencia.map(t => t.etiqueta),
        datasets: [{ label: 'Ingresos', data: d.tendencia.map(t => t.ingresos), backgroundColor: p.serie1, hoverBackgroundColor: p.serie1,
          borderRadius: 4, borderSkipped: 'start', maxBarThickness: 28, categoryPercentage: 0.8, barPercentage: 0.9 }],
      },
      options: {
        ...base,
        plugins: { ...base.plugins, tooltip: { ...base.plugins.tooltip, callbacks: { label: (c: TooltipItem<'bar'>) => ` Ingresos: ${this.soles(c.parsed.y)}` } } },
        scales: { ...base.scales, y: { ...base.scales.y, ticks: { ...base.scales.y.ticks, callback: (v: string | number) => solesCorto(Number(v)) } } },
      },
    } as ChartConfiguration;
  });

  readonly configProductos = computed<ChartConfiguration>(() => {
    const d = this.datos()!; const p = this.p(); const base = baseGrafico(p, this.esMovil());
    return {
      type: 'bar',
      data: {
        labels: d.topProductos.map(x => { const max = this.esMovil() ? 14 : 26; return x.nombre.length > max ? x.nombre.slice(0, max - 1) + '…' : x.nombre; }),
        datasets: [{ label: 'Ingresos', data: d.topProductos.map(x => x.ingresos), backgroundColor: p.serie1, hoverBackgroundColor: p.serie1,
          borderRadius: 4, borderSkipped: 'start', maxBarThickness: 22 }],
      },
      options: {
        ...base, indexAxis: 'y',
        interaction: { mode: 'nearest', intersect: true, axis: 'y' },
        plugins: { ...base.plugins, tooltip: { ...base.plugins.tooltip, callbacks: {
          title: (items: TooltipItem<'bar'>[]) => d.topProductos[items[0].dataIndex]?.nombre ?? '',
          label: (c: TooltipItem<'bar'>) => {
            const x = d.topProductos[c.dataIndex];
            return [` Ingresos: ${this.soles(x.ingresos)}`, ` Cantidad: ${this.numero(x.cantidad)} ${x.unidadMedida}`];
          },
        } } },
        scales: {
          x: { ...base.scales.y, ticks: { ...base.scales.y.ticks, maxTicksLimit: this.esMovil() ? 3 : 6, callback: (v: string | number) => solesCorto(Number(v)) } },
          y: { grid: { display: false }, border: { color: p.eje }, ticks: { color: p.tinta2, font: { size: 11 } } },
        },
      },
    } as ChartConfiguration;
  });

  // ---------- Bloques en HTML (embudo, prioridad, tiempos, mapa de calor, clientes) ----------
  readonly embudo = computed(() => {
    const d = this.datos(); if (!d || !d.embudo.length) return [];
    const total = d.embudo[0].pedidos || 1;
    return d.embudo.map((e, i) => ({
      nombre: this.nombreEstado(e.estado), pedidos: e.pedidos, ancho: Math.max(2, 100 * e.pedidos / total),
      porcentaje: 100 * e.pedidos / total, color: this.p().embudo[i] ?? this.p().serie1,
      paso: i === 0 ? null : (d.embudo[i - 1].pedidos ? 100 * e.pedidos / d.embudo[i - 1].pedidos : null),
    }));
  });

  readonly prioridades = computed(() => {
    const d = this.datos(); if (!d) return [];
    const total = d.porPrioridad.reduce((s, x) => s + x.total, 0) || 1;
    const colores: Record<string, string> = { ALTA: this.p().serie1, MEDIA: this.p().serie2, BAJA: this.p().serie3 };
    return d.porPrioridad.map(x => ({ clave: x.clave, nombre: x.clave.charAt(0) + x.clave.slice(1).toLowerCase(), total: x.total,
      porcentaje: 100 * x.total / total, color: colores[x.clave] }));
  });

  readonly tiempos = computed(() => {
    const d = this.datos(); if (!d) return [];
    const max = Math.max(...d.tiemposEtapa.map(t => t.horasPromedio), 0.01);
    const lenta = d.tiemposEtapa.length > 1 ? d.tiemposEtapa.reduce((a, b) => b.horasPromedio > a.horasPromedio ? b : a) : null;
    return d.tiemposEtapa.map(t => ({ ...t, etiqueta: `${this.nombreEstado(t.desde)} → ${this.nombreEstado(t.hasta)}`,
      ancho: Math.max(3, 100 * t.horasPromedio / max), cuello: t === lenta }));
  });

  readonly clientes = computed(() => {
    const d = this.datos(); if (!d) return [];
    const max = Math.max(...d.topClientes.map(c => c.ingresos), 1);
    return d.topClientes.map(c => ({ ...c, ancho: Math.max(2, 100 * c.ingresos / max) }));
  });

  // ---------- Exportar ----------
  /** CSV (separado por «;» para Excel en español) con la tendencia y los rankings del periodo. */
  exportarCsv() {
    const d = this.datos(); if (!d) return;
    const filas: (string | number)[][] = [
      ['Analítica de pedidos', `${d.periodo.desde} a ${d.periodo.hasta}`], [],
      ['Periodo', 'Pedidos', 'Ingresos (S/)', 'Cancelados'], ...d.tendencia.map(t => [t.etiqueta, t.pedidos, t.ingresos, t.cancelados]), [],
      ['Proyección', 'Pedidos estimados', 'Mínimo', 'Máximo'], ...d.pronostico.map(x => [x.etiqueta, x.pedidos, x.minimo, x.maximo]), [],
      ['Producto', 'Cantidad', 'Unidad', 'Ingresos (S/)'], ...d.topProductos.map(x => [x.nombre, x.cantidad, x.unidadMedida, x.ingresos]), [],
      ['Cliente', 'Pedidos', 'Ingresos (S/)'], ...d.topClientes.map(c => [c.razonSocial, c.pedidos, c.ingresos]),
    ];
    descargarCsv(`analitica-pedidos_${d.periodo.desde}_${d.periodo.hasta}.csv`, filas);
  }
}
