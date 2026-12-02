import { Component, DestroyRef, computed, inject, signal, viewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { HttpErrorResponse } from '@angular/common/http';
import { Observable } from 'rxjs';
import { Auth } from '../../../../core/auth/auth';
import { ImagenService, urlImagen } from '../../../../core/services/imagen/imagen-service';
import { UsuarioResponse } from '../../../../core/models/UsuarioModel';
import { SelectorImagen } from './selector-imagen';

/** Tarjeta «Foto de perfil» (cualquier rol). PUT/DELETE /usuarios/me/foto; el header se actualiza al instante. */
@Component({
  selector: 'app-foto-perfil',
  imports: [SelectorImagen],
  template: `
    <section class="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6" aria-labelledby="titulo-foto-perfil">
      <h2 id="titulo-foto-perfil" class="text-base font-bold text-[#002d54]">Foto de perfil</h2>
      <p class="mb-4 mt-1 text-xs text-slate-500">Se muestra en el encabezado del portal. Se guarda al elegirla.</p>
      <app-selector-imagen inputId="foto-perfil" forma="circulo" etiqueta="Cambiar foto de perfil" alt="Tu foto de perfil"
        [actual]="actual()" [subiendo]="subiendo()" (elegido)="subir($event)" (quitado)="quitar()" />
      @if (mensaje()) { <p role="status" class="mt-3 text-xs font-medium text-emerald-700"><i class="pi pi-check-circle mr-1"></i>{{ mensaje() }}</p> }
      @if (error()) { <p role="alert" class="mt-3 text-xs font-medium text-red-700"><i class="pi pi-exclamation-triangle mr-1"></i>{{ error() }}</p> }
    </section>`,
})
export class FotoPerfil {
  private readonly auth = inject(Auth);
  private readonly imagenes = inject(ImagenService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly selector = viewChild(SelectorImagen);
  readonly actual = computed(() => urlImagen(this.auth.usuario()?.fotoUrl));
  readonly subiendo = signal(false);
  readonly mensaje = signal('');
  readonly error = signal('');

  subir(archivo: File) { this.enviar(this.imagenes.subirMiFoto(archivo), 'Foto actualizada (guardada en WebP).'); }
  quitar() { this.enviar(this.imagenes.quitarMiFoto(), 'Foto quitada.'); }

  private enviar(peticion: Observable<UsuarioResponse>, exito: string) {
    if (this.subiendo()) return;
    this.subiendo.set(true); this.mensaje.set(''); this.error.set('');
    peticion.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: u => { this.auth.actualizarFoto(u.fotoUrl ?? null); this.subiendo.set(false); this.selector()?.reiniciar(); this.mensaje.set(exito); },
      error: (e: HttpErrorResponse) => {
        this.subiendo.set(false); this.selector()?.reiniciar();
        this.error.set(e.status === 400 || e.status === 413 ? (e.error?.message || 'La imagen no es válida.') : 'No se pudo guardar la foto. Inténtalo de nuevo.');
      },
    });
  }
}
