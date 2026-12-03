import { Component, computed, inject, linkedSignal } from '@angular/core';
import { Auth } from '../auth/auth';
import { urlImagen } from '../services/imagen/imagen-service';

/**
 * Foto del usuario autenticado; si no tiene (o no carga) muestra el contenido que se le pase (inicial o ícono).
 * Sale de Auth, así todos los lugares cambian a la vez al guardarla o quitarla. El contenedor define tamaño y forma (overflow-hidden).
 */
@Component({
  selector: 'app-foto-usuario',
  host: { class: 'contents' },
  template: `@if (url(); as src) {<img [src]="src" alt="" class="h-full w-full object-cover" (error)="fallo.set(true)" />} @else {<ng-content />}`,
})
export class FotoUsuario {
  private readonly usuario = inject(Auth).usuario;
  private readonly ruta = computed(() => this.usuario()?.fotoUrl ?? null);
  /** Se reinicia al cambiar de foto. */
  readonly fallo = linkedSignal({ source: this.ruta, computation: () => false });
  readonly url = computed(() => this.fallo() ? null : urlImagen(this.ruta()));
}
