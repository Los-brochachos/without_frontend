import { Component, DestroyRef, ElementRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Router } from '@angular/router';
import { EMPTY, catchError, exhaustMap, filter, fromEvent, merge, timer } from 'rxjs';
import { Auth } from '../../../core/auth/auth';
import { ApiService } from '../../../core/services/api.service';
import { Avisos } from '../../../core/ui/avisos/avisos';

export interface Notificacion { idNotificacion: number; tipo: 'PEDIDO' | 'ATENCION' | 'ALERTA' | 'FALLA'; titulo: string; mensaje: string; ruta: string; leida: boolean; fecha: string }

/** Cada cuánto se consulta con la pestaña visible. */
export const INTERVALO_NOTIFICACIONES_MS = 30_000;

/** «hace 5 min», «hace 2 h», «ayer» o la fecha. */
export function haceCuanto(fecha: string, ahora = new Date()): string {
  const f = new Date(fecha);
  const min = Math.floor((ahora.getTime() - f.getTime()) / 60_000);
  if (min < 1) return 'ahora';
  if (min < 60) return `hace ${min} min`;
  if (min < 24 * 60) return `hace ${Math.floor(min / 60)} h`;
  if (min < 48 * 60) return 'ayer';
  return f.toLocaleDateString('es-PE', { day: 'numeric', month: 'short' });
}

/** Campana del encabezado: cantidad sin leer, lista y acceso directo a la pantalla de cada evento. */
@Component({
  selector: 'app-notificaciones',
  host: { class: 'relative', '(document:click)': 'clicFuera($event)', '(document:keydown.escape)': 'abierto.set(false)' },
  template: `
    <button type="button" (click)="alternar()" [attr.aria-expanded]="abierto()" aria-haspopup="true" title="Notificaciones"
      [attr.aria-label]="pendientes() ? 'Notificaciones, ' + pendientes() + ' sin leer' : 'Notificaciones'"
      class="relative flex h-10 w-10 items-center justify-center rounded-lg text-blue-100 transition-colors hover:bg-white/10 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-300 active:scale-95">
      <i class="pi pi-bell text-lg" aria-hidden="true"></i>
      @if (pendientes()) {
        <span class="absolute -right-0.5 -top-0.5 flex h-5 min-w-5 items-center justify-center rounded-full px-1 text-[11px] font-bold text-white" style="background: #dc2626" aria-hidden="true">{{ pendientes() > 9 ? '9+' : pendientes() }}</span>
      }
    </button>

    @if (abierto()) {
      <section aria-label="Notificaciones" class="fixed inset-x-3 top-18 flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white text-slate-800 shadow-xl sm:absolute sm:inset-x-auto sm:right-0 sm:top-12 sm:w-96" style="z-index: 50; max-height: min(70vh, 32rem)">
        <header class="flex items-center justify-between gap-3 border-b border-slate-100 px-4 py-3">
          <h2 class="text-sm font-bold text-[#002d54]">Notificaciones</h2>
          @if (pendientes()) {
            <button type="button" (click)="marcarTodas()" class="text-xs font-semibold text-[#0077cc] hover:underline">Marcar todas como leídas</button>
          } @else if (lista().length) {
            <button type="button" (click)="limpiar()" class="text-xs font-semibold text-slate-500 hover:underline">Borrar leídas</button>
          }
        </header>
        <ul class="min-h-0 flex-1 overflow-y-auto">
          @for (n of lista(); track n.idNotificacion) {
            <li>
              <button type="button" (click)="abrir(n)" [class]="'flex w-full items-start gap-3 border-b border-slate-100 px-4 py-3 text-left transition-colors hover:bg-slate-50 ' + (n.leida ? '' : 'bg-sky-50')">
                <span class="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-slate-100 text-[#0077cc]"><i [class]="icono(n.tipo)" aria-hidden="true"></i></span>
                <span class="min-w-0 flex-1">
                  <span [class]="'block text-sm text-[#002d54] ' + (n.leida ? 'font-medium' : 'font-bold')">{{ n.titulo }}</span>
                  <span class="mt-0.5 block wrap-break-word text-xs leading-relaxed text-slate-600">{{ n.mensaje }}</span>
                  <span class="mt-1 block text-[11px] text-slate-500">{{ hace(n.fecha) }}</span>
                </span>
                @if (!n.leida) { <span class="mt-1.5 h-2 w-2 shrink-0 rounded-full" style="background: #0077cc"><span class="sr-only">Sin leer</span></span> }
              </button>
            </li>
          } @empty {
            <li class="flex flex-col items-center gap-2 px-6 py-10 text-center text-sm text-slate-500">
              <i class="pi pi-bell-slash text-2xl text-slate-400" aria-hidden="true"></i>{{ error() || 'No tienes notificaciones.' }}
            </li>
          }
        </ul>
      </section>
    }`,
})
export class Notificaciones {
  private readonly api = inject(ApiService);
  private readonly auth = inject(Auth);
  private readonly avisos = inject(Avisos);
  private readonly router = inject(Router);
  private readonly elemento: ElementRef<HTMLElement> = inject(ElementRef);
  private readonly destroyRef = inject(DestroyRef);

  readonly lista = signal<Notificacion[]>([]);
  readonly abierto = signal(false);
  readonly error = signal('');
  readonly pendientes = computed(() => this.lista().filter(n => !n.leida).length);
  readonly hace = haceCuanto;
  /** Id más alto conocido; null hasta la primera consulta (así no se avisa de lo viejo al entrar). */
  private ultimo: number | null = null;

  constructor() {
    // Consulta al entrar, cada 30 s y al volver a la pestaña; en segundo plano o sin sesión no consulta.
    merge(timer(0, INTERVALO_NOTIFICACIONES_MS), fromEvent(document, 'visibilitychange')).pipe(
      filter(() => !document.hidden && !!this.auth.getAccessToken()),
      exhaustMap(() => this.api.get<Notificacion[]>('notificaciones').pipe(catchError(() => { this.error.set('No se pudieron cargar.'); return EMPTY; }))),
      takeUntilDestroyed(),
    ).subscribe(l => this.recibir(l));
  }

  private recibir(l: Notificacion[]) {
    this.error.set('');
    this.lista.set(l);
    const maximo = Math.max(0, ...l.map(n => n.idNotificacion));
    if (this.ultimo !== null && !this.abierto()) {
      const nuevas = l.filter(n => !n.leida && n.idNotificacion > this.ultimo!);
      if (nuevas.length === 1) this.avisos.info(`${nuevas[0].titulo}: ${nuevas[0].mensaje}`);
      else if (nuevas.length) this.avisos.info(`Tienes ${nuevas.length} notificaciones nuevas.`);
    }
    this.ultimo = Math.max(this.ultimo ?? 0, maximo);
  }

  icono(tipo: string) {
    return { PEDIDO: 'pi pi-shopping-cart', ATENCION: 'pi pi-calendar', ALERTA: 'pi pi-bell', FALLA: 'pi pi-exclamation-triangle' }[tipo] ?? 'pi pi-info-circle';
  }
  alternar() {
    this.abierto.update(a => !a);
    // El aviso flotante taparía el panel que dice lo mismo.
    if (this.abierto()) this.avisos.lista().filter(a => a.tipo === 'info').forEach(a => this.avisos.cerrar(a.id));
  }
  clicFuera(e: Event) { if (this.abierto() && !this.elemento.nativeElement.contains(e.target as Node)) this.abierto.set(false); }

  abrir(n: Notificacion) {
    this.abierto.set(false);
    if (!n.leida) {
      this.lista.update(l => l.map(x => x.idNotificacion === n.idNotificacion ? { ...x, leida: true } : x));
      this.enviar(this.api.patch<void>(`notificaciones/${n.idNotificacion}/leida`, {}));
    }
    void this.router.navigateByUrl(n.ruta);
  }
  marcarTodas() {
    this.lista.update(l => l.map(x => ({ ...x, leida: true })));
    this.enviar(this.api.patch<void>('notificaciones/leidas', {}));
  }
  limpiar() {
    this.lista.update(l => l.filter(x => !x.leida));
    this.enviar(this.api.delete<void>('notificaciones/leidas'));
  }
  /** Si falla, la siguiente consulta restablece el estado real. */
  private enviar(peticion: ReturnType<ApiService['patch']>) {
    peticion.pipe(catchError(() => EMPTY), takeUntilDestroyed(this.destroyRef)).subscribe();
  }
}
