import { Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { SeccionResumen } from './analitica-general';

type Fila = Record<string, unknown>;
export interface Pendiente { clave: string; titulo: string; detalle: string; total: number; urgente: boolean; icono: string; ruta: string; query: Record<string, string> }

const plural = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`;
const isoLocal = (f: Date) => `${f.getFullYear()}-${String(f.getMonth() + 1).padStart(2, '0')}-${String(f.getDate()).padStart(2, '0')}`;

/** Pendientes accionables según los módulos que ve el rol. Los urgentes van primero; los que están en 0 quedan al final. */
export function calcularPendientes(secciones: SeccionResumen[], ahora = new Date()): Pendiente[] {
  const filas = (key: string) => (secciones.find(s => s.key === key && !s.loading && !s.error)?.rows ?? null) as Fila[] | null;
  const hoy = isoLocal(ahora);
  const lista: Pendiente[] = [];
  const agregar = (p: Pendiente) => lista.push(p);

  const pedidos = filas('pedidos');
  if (pedidos) {
    const recibidos = pedidos.filter(p => p['estado'] === 'RECIBIDO');
    const alta = recibidos.filter(p => p['prioridad'] === 'ALTA').length;
    agregar({ clave: 'programar', titulo: 'Pedidos por programar', detalle: alta ? plural(alta, 'es de prioridad alta', 'son de prioridad alta') : 'Ninguno de prioridad alta',
      total: recibidos.length, urgente: alta > 0, icono: 'pi pi-inbox', ruta: '/dashboard/pedidos', query: { estado: 'RECIBIDO' } });
    const atrasados = pedidos.filter(p => !['ENTREGADO', 'CANCELADO'].includes(String(p['estado'])) && !!p['fechaEntregaEstimada'] && String(p['fechaEntregaEstimada']).slice(0, 10) < hoy);
    agregar({ clave: 'atrasados', titulo: 'Pedidos atrasados', detalle: 'Pasó su fecha de entrega estimada', total: atrasados.length, urgente: true, icono: 'pi pi-calendar-times', ruta: '/dashboard/pedidos', query: {} });
  }
  const atenciones = filas('atenciones');
  if (atenciones) {
    const vencidas = atenciones.filter(a => a['estado'] === 'PROGRAMADA' && !!a['fechaFinProgramada'] && new Date(String(a['fechaFinProgramada'])) < ahora);
    agregar({ clave: 'vencidas', titulo: 'Atenciones vencidas', detalle: 'Su horario pasó y no se iniciaron', total: vencidas.length, urgente: true, icono: 'pi pi-clock', ruta: '/dashboard/atenciones', query: { estado: 'PROGRAMADA' } });
  }
  const alertas = filas('alertas');
  if (alertas) {
    const nuevas = alertas.filter(a => a['estado'] === 'PENDIENTE').length;
    const abiertas = alertas.filter(a => a['estado'] !== 'ATENDIDA').length;
    agregar({ clave: 'alertas', titulo: 'Alertas sin atender', detalle: nuevas ? plural(nuevas, 'sin revisar', 'sin revisar') : 'Todas revisadas', total: abiertas, urgente: nuevas > 0, icono: 'pi pi-bell', ruta: '/dashboard/alertas', query: {} });
  }
  const fallas = filas('fallas');
  if (fallas) {
    const sinIniciar = fallas.filter(f => f['estado'] === 'PENDIENTE').length;
    agregar({ clave: 'fallas', titulo: 'Fallas abiertas', detalle: sinIniciar ? plural(sinIniciar, 'sin iniciar reparación', 'sin iniciar reparación') : 'Todas en reparación',
      total: fallas.filter(f => f['estado'] !== 'RESUELTA').length, urgente: sinIniciar > 0, icono: 'pi pi-wrench', ruta: '/dashboard/fallas', query: {} });
  }
  const conductores = filas('conductores');
  if (conductores) {
    const limite = isoLocal(new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate() + 30));
    const fechas = conductores.map(c => String(c['fechaVencimientoLicencia'] ?? '').slice(0, 10)).filter(f => f && f <= limite);
    const vencidas = fechas.filter(f => f < hoy).length;
    agregar({ clave: 'licencias', titulo: 'Licencias por vencer', detalle: vencidas ? plural(vencidas, 'ya venció', 'ya vencieron') : 'En los próximos 30 días', total: fechas.length, urgente: vencidas > 0, icono: 'pi pi-id-card', ruta: '/dashboard/conductores', query: {} });
  }
  const peso = (p: Pendiente) => p.total === 0 ? 2 : p.urgente ? 0 : 1;
  return lista.sort((a, b) => peso(a) - peso(b));
}

/** Cuadrante «Requiere atención» del Resumen (mismos datos que las tarjetas, sin consultas nuevas). */
@Component({
  selector: 'app-requiere-atencion',
  imports: [RouterLink],
  host: { class: 'contents' },
  template: `
    @if (pendientes().length) {
      <section class="order-3 flex min-w-0 flex-col rounded-xl border border-slate-200 bg-white p-5 shadow-sm" aria-labelledby="requiere-atencion-title">
        <div class="flex items-center justify-between gap-3">
          <div>
            <h2 id="requiere-atencion-title" class="text-base font-bold text-[#002d54]">Requiere atención</h2>
            <p class="text-xs text-slate-500">Lo que conviene resolver primero.</p>
          </div>
          @if (!total()) { <span class="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-800"><i class="pi pi-check" aria-hidden="true"></i>Todo al día</span> }
        </div>
        <ul class="mt-4 grid flex-1 auto-rows-fr gap-2.5">
          @for (p of pendientes(); track p.clave) {
            <li>
              <a [routerLink]="p.ruta" [queryParams]="p.query" class="group flex h-full min-h-14 items-center gap-3 rounded-lg border border-slate-200 px-3 py-2 transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-[#0077cc]">
                <span [class]="'flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ' + (!p.total ? 'bg-emerald-50 text-emerald-700' : p.urgente ? 'bg-red-50 text-red-700' : 'bg-amber-50 text-amber-700')">
                  <i [class]="p.total ? p.icono : 'pi pi-check'" aria-hidden="true"></i>
                </span>
                <span class="min-w-0 flex-1">
                  <span class="block text-sm font-semibold text-slate-700">{{ p.titulo }}</span>
                  <span class="block text-xs text-slate-500">{{ p.total ? p.detalle : 'Sin pendientes' }}</span>
                </span>
                @if (p.total && p.urgente) { <span class="hidden rounded-full bg-red-50 px-2 py-0.5 text-[11px] font-bold text-red-700 sm:inline">Urgente</span> }
                <strong class="w-9 shrink-0 text-right text-lg tabular-nums text-[#002d54]">{{ p.total }}</strong>
                <i class="pi pi-arrow-right shrink-0 text-xs text-slate-400 transition-transform group-hover:translate-x-1" aria-hidden="true"></i>
              </a>
            </li>
          }
        </ul>
      </section>
    }`,
})
export class RequiereAtencion {
  readonly secciones = input.required<SeccionResumen[]>();
  readonly pendientes = computed(() => calcularPendientes(this.secciones()));
  readonly total = computed(() => this.pendientes().reduce((s, p) => s + p.total, 0));
}
