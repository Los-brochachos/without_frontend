import { Component, inject } from '@angular/core';
import { Avisos } from './avisos';

/** Pila de avisos: arriba a la derecha (en celular, a todo el ancho). No bloquea la pantalla ni roba el foco. */
@Component({
  selector: 'app-avisos',
  template: `
    <div aria-live="polite" class="pointer-events-none fixed inset-x-4 top-20 flex flex-col gap-3 sm:left-auto sm:right-6 sm:w-96" style="z-index: 2000">
      @for (a of avisos.lista(); track a.id) {
        <div animate.enter="aviso-entra" animate.leave="aviso-sale" (mouseenter)="avisos.pausar(a.id)" (mouseleave)="avisos.reanudar(a.id)"
          class="pointer-events-auto flex items-start gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-lg">
          <span [class]="'flex h-8 w-8 shrink-0 items-center justify-center rounded-full ' + (a.tipo === 'exito' ? 'bg-emerald-50 text-emerald-700' : 'bg-sky-50 text-sky-700')">
            <i [class]="a.tipo === 'exito' ? 'pi pi-check' : 'pi pi-info'" aria-hidden="true"></i>
          </span>
          <p role="status" class="min-w-0 flex-1 wrap-break-word pt-1.5 text-sm font-semibold text-slate-800">{{ a.texto }}</p>
          <button type="button" (click)="avisos.cerrar(a.id)" aria-label="Cerrar aviso"
            class="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700">
            <i class="pi pi-times text-xs" aria-hidden="true"></i>
          </button>
        </div>
      }
    </div>`,
})
export class AvisosFlotantes {
  readonly avisos = inject(Avisos);
}
