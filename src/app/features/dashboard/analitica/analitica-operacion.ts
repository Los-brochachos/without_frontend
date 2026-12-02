import { Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { HttpErrorResponse } from '@angular/common/http';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Subject, catchError, of, switchMap, tap } from 'rxjs';
import { ChartConfiguration, TooltipItem } from 'chart.js';
import { AnaliticaService } from '../../../core/services/analitica/analitica-service';
import { FormatoTablero, SerieTablero, Tablero } from '../../../core/models/AnaliticaModel';
import { PortalPreferencias } from '../../../core/services/portal-preferencias';
import { CLARO, OSCURO, Paleta, baseGrafico, descargarCsv, numero, soles, solesCorto, variacion } from './comun';
import { FiltroPeriodo, RangoFechas } from './filtro-periodo';
import { Grafico } from './grafico';
import { MapaCalor } from './mapa-calor';
import { ResumenAnalitica } from './resumen-analitica';

type Modulo = 'atenciones' | 'fallas';
const TEXTOS = {
  atenciones: {
    grupo: 'Atenciones', titulo: 'Analítica de atenciones', listar: 'Listar atenciones', unidad: 'atención',
    descripcion: 'Puntualidad, duración, cancelaciones y carga de conductores y cisternas, según la fecha programada.',
    mapa: '¿Cuándo se programan las atenciones?', ayudaMapa: 'Por día de la semana y hora de inicio. Ayuda a equilibrar los turnos.',
  },
  fallas: {
    grupo: 'Fallas', titulo: 'Analítica de fallas', listar: 'Listar fallas', unidad: 'falla',
    descripcion: 'Frecuencia, tiempos de reparación y costo de mantenimiento de la flota, según la fecha de reporte.',
    mapa: '¿Cuándo se reportan las fallas?', ayudaMapa: 'Por día de la semana y hora. Ayuda a planificar al equipo técnico.',
  },
};
const ESTADOS: Record<string, string> = {
  PROGRAMADA: 'Programadas', EN_CURSO: 'En curso', FINALIZADA: 'Finalizadas', CANCELADA: 'Canceladas',
  PENDIENTE: 'Pendientes', EN_REPARACION: 'En reparación', RESUELTA: 'Resueltas',
};

/**
 * ANALISTA / ADMIN · Analítica de atenciones y de fallas (misma pantalla; la ruta indica el módulo en data.modulo).
 * Rutas: /dashboard/atenciones/analitica y /dashboard/fallas/analitica.
 */
@Component({ selector: 'app-analitica-operacion', imports: [RouterLink, Grafico, FiltroPeriodo, MapaCalor, ResumenAnalitica], templateUrl: './analitica-operacion.html' })
export class AnaliticaOperacion {
  private readonly service = inject(AnaliticaService);
  private readonly preferencias = inject(PortalPreferencias);
  readonly modulo = inject(ActivatedRoute).snapshot.data['modulo'] as Modulo;
  readonly textos = TEXTOS[this.modulo];
  readonly consulta = new Subject<RangoFechas>();
  readonly datos = signal<Tablero | null>(null);
  readonly cargando = signal(true);
  readonly error = signal('');
  readonly tablas = signal<Record<string, boolean>>({});
  readonly p = computed<Paleta>(() => this.preferencias.oscuroActivo() ? OSCURO : CLARO);
  private readonly movil = typeof matchMedia !== 'undefined' && matchMedia('(max-width: 639px)').matches;
  readonly alto = this.movil ? 200 : 250;

  constructor() {
    this.consulta.pipe(
      tap(() => { this.cargando.set(true); this.error.set(''); }),
      switchMap(({ desde, hasta }) => this.service.tablero(this.modulo, desde, hasta).pipe(catchError((e: HttpErrorResponse) => {
        this.error.set(e.status === 400 ? (e.error?.message || 'El rango de fechas no es válido.')
          : e.status === 403 ? 'Tu rol no tiene acceso a la analítica.'
          : 'No se pudo cargar la analítica. Intenta actualizar.');
        return of(null);
      }))),
      takeUntilDestroyed(),
    ).subscribe(d => { if (d) this.datos.set(d); this.cargando.set(false); });
  }

  alternarTabla(clave: string) { this.tablas.update(t => ({ ...t, [clave]: !t[clave] })); }

  readonly formatear = (v: number | null, f: FormatoTablero): string => {
    if (v == null) return '—';
    switch (f) {
      case 'SOLES': return soles(v);
      case 'PORCENTAJE': return `${numero(v, 1)} %`;
      case 'MINUTOS': return `${numero(v)} min`;
      case 'HORAS': return v >= 48 ? `${numero(v / 24, 1)} días` : `${numero(v, 1)} h`;
      case 'DIAS': return `${numero(v, 1)} días`;
      default: return numero(v);
    }
  };

  readonly kpis = computed(() => (this.datos()?.indicadores ?? []).map(k => {
    const v = variacion({ actual: k.actual, anterior: k.anterior }, { puntos: k.formato === 'PORCENTAJE', menorEsMejor: k.mejora === 'BAJA' });
    // NEUTRO: subir o bajar no es bueno ni malo por sí mismo.
    return { titulo: k.titulo, icono: k.icono, ayuda: k.ayuda, valor: this.formatear(k.actual, k.formato),
      var: v && k.mejora === 'NEUTRO' ? { ...v, mejora: null, lectura: 'variación' } : v };
  }));

  readonly graficos = computed(() => (this.datos()?.series ?? []).map(s => ({ serie: s, config: this.config(s) })));

  /** Barras por estado (una sola tonalidad: el nombre escrito identifica a cada uno). */
  readonly estados = computed(() => {
    const lista = this.datos()?.porEstado ?? [];
    const total = lista.reduce((s, e) => s + e.total, 0) || 1;
    return lista.map(e => ({ nombre: ESTADOS[e.clave] ?? e.clave, total: e.total, porcentaje: 100 * e.total / total }));
  });

  readonly rankings = computed(() => (this.datos()?.rankings ?? []).map(r => {
    const max = Math.max(...r.filas.map(f => f.valor), 1);
    return { ...r, filas: r.filas.map(f => ({ ...f, ancho: f.valor > 0 ? Math.max(2, 100 * f.valor / max) : 0 })) };
  }));

  private config(s: SerieTablero): ChartConfiguration {
    const p = this.p();
    const base = baseGrafico(p, this.movil);
    const linea = s.tipo === 'linea';
    const n = s.puntos.length;
    return {
      type: linea ? 'line' : 'bar',
      data: {
        labels: s.puntos.map(x => x.etiqueta),
        datasets: [{
          label: s.titulo, data: s.puntos.map(x => x.valor), borderColor: p.serie1, backgroundColor: p.serie1, hoverBackgroundColor: p.serie1,
          ...(linea ? { borderWidth: 2, cubicInterpolationMode: 'monotone', pointRadius: n > 40 ? 0 : 3, pointHoverRadius: 5, pointBorderColor: p.superficie, pointBorderWidth: 2 }
            : { borderWidth: 0, borderRadius: 4, borderSkipped: 'start', maxBarThickness: 28 }),
        }],
      },
      options: {
        ...base,
        plugins: { ...base.plugins, tooltip: { ...base.plugins.tooltip, callbacks: { label: (c: TooltipItem<'line' | 'bar'>) => ` ${this.formatear(c.parsed.y, s.formato)}` } } },
        scales: { ...base.scales, y: { ...base.scales.y, ticks: { ...base.scales.y.ticks,
          callback: (v: string | number) => s.formato === 'SOLES' ? solesCorto(Number(v)) : numero(Number(v)) } } },
      },
    } as ChartConfiguration;
  }

  exportarCsv() {
    const d = this.datos();
    if (!d) return;
    descargarCsv(`analitica-${this.modulo}_${d.periodo.desde}_${d.periodo.hasta}.csv`, [
      [this.textos.titulo, `${d.periodo.desde} a ${d.periodo.hasta}`], [],
      ['Indicador', 'Actual', 'Periodo anterior'], ...d.indicadores.map(k => [k.titulo, this.formatear(k.actual, k.formato), this.formatear(k.anterior, k.formato)]), [],
      ['Periodo', ...d.series.map(s => s.titulo)], ...d.series[0].puntos.map((x, i) => [x.etiqueta, ...d.series.map(s => s.puntos[i].valor)]), [],
      ['Estado', 'Total'], ...this.estados().map(e => [e.nombre, e.total]),
      ...d.rankings.flatMap(r => [[], [r.titulo, 'Valor', 'Detalle'], ...r.filas.map(f => [f.nombre, f.valor, f.detalle])]),
    ]);
  }
}
