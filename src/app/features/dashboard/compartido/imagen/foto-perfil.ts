import { Component, DestroyRef, computed, inject, signal, viewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { HttpErrorResponse } from '@angular/common/http';
import { Observable } from 'rxjs';
import { Auth } from '../../../../core/auth/auth';
import { ImagenService, urlImagen } from '../../../../core/services/imagen/imagen-service';
import { UsuarioResponse } from '../../../../core/models/UsuarioModel';
import { Alertas } from '../../../../core/ui/alerta-modal/alertas';
import { RecortadorFoto } from './recortador-foto';
import { SelectorImagen } from './selector-imagen';
import { senalAviso } from '../../../../core/ui/avisos/avisos';

/** Tarjeta «Foto de perfil» (cualquier rol). PUT/DELETE /usuarios/me/foto; el header se actualiza al instante. */
@Component({
  selector: 'app-foto-perfil',
  imports: [SelectorImagen, RecortadorFoto],
  template: `
    <section class="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6" aria-labelledby="titulo-foto-perfil">
      <h2 id="titulo-foto-perfil" class="text-base font-bold text-[#002d54]">Foto de perfil</h2>
      <p class="mb-4 mt-1 text-xs text-slate-500">Se muestra en el encabezado del portal. Al elegirla podrás encuadrarla antes de guardar.</p>
      <app-selector-imagen inputId="foto-perfil" forma="circulo" etiqueta="Cambiar foto de perfil" alt="Tu foto de perfil"
        [actual]="actual()" [maxMb]="20" [subiendo]="subiendo()" (elegido)="elegir($event)" (quitado)="quitar()" />
      @if (error() && !archivo()) { <p role="alert" class="mt-3 text-xs font-medium text-red-700"><i class="pi pi-exclamation-triangle mr-1"></i>{{ error() }}</p> }
    </section>
    @if (archivo(); as foto) {
      <app-recortador-foto [archivo]="foto" [guardando]="subiendo()" [errorGuardado]="error()" (guardado)="subir($event)" (cancelado)="cancelar()" />
    }`,
})
export class FotoPerfil {
  private readonly auth = inject(Auth);
  private readonly imagenes = inject(ImagenService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly selector = viewChild(SelectorImagen);
  readonly actual = computed(() => urlImagen(this.auth.usuario()?.fotoUrl));
  private readonly alertas = inject(Alertas);
  /** Imagen elegida que se está encuadrando (ventana abierta). */
  readonly archivo = signal<File | null>(null);
  readonly subiendo = signal(false);
  readonly mensaje = senalAviso();
  readonly error = signal('');

  elegir(archivo: File) { this.selector()?.reiniciar(); this.error.set(''); this.archivo.set(archivo); }
  cancelar() { this.archivo.set(null); this.error.set(''); }
  subir(archivo: File) { this.enviar(this.imagenes.subirMiFoto(archivo), 'Foto de perfil actualizada.'); }
  async quitar() {
    const ok = await this.alertas.mostrar({ titulo: '¿Quitar tu foto?', mensaje: 'Se mostrará la inicial de tu correo en el encabezado.', tipo: 'advertencia',
      textoAceptar: 'Sí, quitar', textoCancelar: 'Cancelar' });
    if (ok) this.enviar(this.imagenes.quitarMiFoto(), 'Foto de perfil quitada.');
  }

  private enviar(peticion: Observable<UsuarioResponse>, exito: string) {
    if (this.subiendo()) return;
    this.subiendo.set(true); this.mensaje.set(''); this.error.set('');
    peticion.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: u => { this.auth.actualizarFoto(u.fotoUrl ?? null); this.subiendo.set(false); this.archivo.set(null); this.mensaje.set(exito); },
      error: (e: HttpErrorResponse) => {
        this.subiendo.set(false);
        this.error.set(e.status === 400 || e.status === 413 ? (e.error?.message || 'La imagen no es válida.') : 'No se pudo guardar la foto. Inténtalo de nuevo.');
      },
    });
  }
}
