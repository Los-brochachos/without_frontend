import { Component, DestroyRef, OnInit, computed, inject, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DatePickerModule } from 'primeng/datepicker';
import { fecha, iso } from './comun';

type Rango = '7' | '30' | '90' | '365' | 'personalizado';
/** Periodo del filtro personalizado: un día, una semana (lunes a domingo), un mes, un año o un rango libre. */
type Periodo = 'DIA' | 'SEMANA' | 'MES' | 'ANIO' | 'RANGO';

const dosDigitos = (n: number) => String(n).padStart(2, '0');
const textoFecha = (f: Date) => `${dosDigitos(f.getDate())}/${dosDigitos(f.getMonth() + 1)}/${f.getFullYear()}`;
/** Lunes de la semana de la fecha (semana de lunes a domingo, como en el backend). */
function lunesDe(f: Date): Date {
  const d = new Date(f.getFullYear(), f.getMonth(), f.getDate());
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return d;
}

export interface RangoFechas { desde: string; hasta: string }

/** Filtro de fechas de los tableros: rangos rápidos o personalizado (día, semana, mes, año o rango). Emite al iniciar. */
@Component({ selector: 'app-filtro-periodo', imports: [FormsModule, DatePickerModule], templateUrl: './filtro-periodo.html' })
export class FiltroPeriodo implements OnInit {
  /** Periodo que respondió el backend (para mostrar las fechas y su comparación). */
  readonly periodoDatos = input<{ desde: string; hasta: string; desdeAnterior: string; hastaAnterior: string } | null>(null);
  readonly cambio = output<RangoFechas>();
  readonly fecha = fecha;
  readonly error = signal('');
  readonly esMovil = signal(typeof matchMedia !== 'undefined' && matchMedia('(max-width: 639px)').matches);
  readonly rangos: { valor: Rango; texto: string }[] = [
    { valor: '7', texto: '7 días' }, { valor: '30', texto: '30 días' }, { valor: '90', texto: '90 días' },
    { valor: '365', texto: '12 meses' }, { valor: 'personalizado', texto: 'Personalizado' },
  ];
  readonly rango = signal<Rango>('90');
  readonly desde = signal('');
  readonly hasta = signal(iso(new Date()));
  readonly hoy = iso(new Date());

  constructor() {
    if (typeof matchMedia !== 'undefined') {
      const consulta = matchMedia('(max-width: 639px)');
      const alCambiar = (e: MediaQueryListEvent) => this.esMovil.set(e.matches);
      consulta.addEventListener('change', alCambiar);
      inject(DestroyRef).onDestroy(() => consulta.removeEventListener('change', alCambiar));
    }
  }

  ngOnInit() { this.elegirRango('90'); }

  // ---------- Filtro personalizado por periodo ----------
  readonly periodos: { valor: Periodo; texto: string }[] = [
    { valor: 'DIA', texto: 'Día' }, { valor: 'SEMANA', texto: 'Semana' }, { valor: 'MES', texto: 'Mes' },
    { valor: 'ANIO', texto: 'Año' }, { valor: 'RANGO', texto: 'Rango de fechas' },
  ];
  readonly periodo = signal<Periodo>('MES');
  /** Título del campo de fecha según el periodo (DÍA, SEMANA, MES, AÑO). */
  readonly tituloCampo = computed(() => ({ DIA: 'Día', SEMANA: 'Semana', MES: 'Mes', ANIO: 'Año', RANGO: 'Rango' })[this.periodo()]);
  readonly hoyFecha = new Date();
  readonly dia = signal<Date>(new Date());
  readonly mes = signal<Date>(new Date(new Date().getFullYear(), new Date().getMonth(), 1));
  readonly anio = signal<number>(new Date().getFullYear());
  /** Semanas de lunes a domingo, de la actual hacia atrás (2 años). El valor es el lunes en yyyy-MM-dd. */
  readonly semanas = (() => {
    const lista: { valor: string; texto: string }[] = [];
    const lunes = lunesDe(new Date());
    for (let i = 0; i < 104; i++) {
      const inicio = new Date(lunes.getFullYear(), lunes.getMonth(), lunes.getDate() - 7 * i);
      const fin = new Date(inicio.getFullYear(), inicio.getMonth(), inicio.getDate() + 6);
      lista.push({ valor: iso(inicio), texto: `${textoFecha(inicio)} - ${textoFecha(fin)}${i === 0 ? ' (actual)' : ''}` });
    }
    return lista;
  })();
  readonly semana = signal<string>(this.semanas[0].valor);
  readonly anios = Array.from({ length: 6 }, (_, i) => new Date().getFullYear() - i);

  elegirPeriodo(p: Periodo) {
    this.periodo.set(p);
    if (p !== 'RANGO') this.aplicarPeriodo();
  }

  /** Convierte el periodo elegido en desde/hasta y consulta (el backend compara con el periodo anterior de igual duración). */
  aplicarPeriodo() {
    let desde: Date; let hasta: Date;
    switch (this.periodo()) {
      case 'DIA': desde = hasta = this.dia(); break;
      case 'SEMANA': {
        const [a, m, d] = this.semana().split('-').map(Number);
        desde = new Date(a, m - 1, d); hasta = new Date(a, m - 1, d + 6); break;
      }
      case 'MES': desde = new Date(this.mes().getFullYear(), this.mes().getMonth(), 1); hasta = new Date(desde.getFullYear(), desde.getMonth() + 1, 0); break;
      case 'ANIO': desde = new Date(this.anio(), 0, 1); hasta = new Date(this.anio(), 11, 31); break;
      default: this.actualizar(); return;
    }
    this.desde.set(iso(desde)); this.hasta.set(iso(hasta));
    this.actualizar();
  }

  // ---------- Filtros ----------
  elegirRango(r: Rango) {
    this.rango.set(r);
    if (r === 'personalizado') { this.aplicarPeriodo(); return; }
    const hasta = new Date();
    const desde = new Date(hasta.getFullYear(), hasta.getMonth(), hasta.getDate() - (Number(r) - 1));
    this.desde.set(iso(desde)); this.hasta.set(iso(hasta));
    this.actualizar();
  }
  actualizar() {
    this.error.set('');
    if (this.desde() && this.hasta() && this.desde() > this.hasta()) { this.error.set('La fecha inicial no puede ser posterior a la final.'); return; }
    this.cambio.emit({ desde: this.desde(), hasta: this.hasta() });
  }
}
