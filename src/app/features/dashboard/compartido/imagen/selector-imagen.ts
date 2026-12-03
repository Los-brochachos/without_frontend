import { Component, DestroyRef, computed, inject, input, output, signal } from '@angular/core';
import { validarImagen } from '../../../../core/services/imagen/imagen-service';

/**
 * Selector de foto con vista previa, arrastrar y soltar y validación (formato y 5 MB).
 * No sube nada por sí mismo: emite el archivo elegido y el formulario decide cuándo enviarlo.
 * El backend convierte la imagen a WebP; aquí solo se informa al usuario.
 */
@Component({
  selector: 'app-selector-imagen',
  template: `
    <div class="flex flex-col gap-5 sm:flex-row sm:items-stretch">
      <!-- Vista previa -->
      <div [class]="'relative shrink-0 items-center justify-center overflow-hidden border border-slate-200 bg-slate-50 text-slate-400 '
          + (forma() === 'circulo' ? 'mx-auto flex h-28 w-28 rounded-full sm:mx-0'
            : 'h-44 w-full rounded-xl sm:flex sm:h-auto sm:min-h-40 sm:w-52 ' + (mostrada() || subiendo() ? 'flex' : 'hidden'))">
        @if (mostrada(); as src) {
          <img [src]="src" [alt]="alt()" class="absolute inset-0 h-full w-full object-cover" />
          @if (!vista()) { <span class="absolute bottom-2 left-2 rounded-full bg-white px-2 py-0.5 text-[11px] font-semibold text-slate-600 shadow-sm">Imagen por defecto</span> }
        } @else {
          <div class="flex flex-col items-center gap-2">
            <i [class]="forma() === 'circulo' ? 'pi pi-user' : 'pi pi-image'" style="font-size: 1.75rem" aria-hidden="true"></i>
            @if (forma() !== 'circulo') { <span class="text-[11px] font-medium">Sin foto</span> }
          </div>
        }
        @if (subiendo()) {
          <div class="absolute inset-0 flex items-center justify-center bg-white/70" role="status">
            <i class="pi pi-spin pi-spinner text-xl text-[#0077cc]" aria-hidden="true"></i>
            <span class="sr-only">Subiendo imagen</span>
          </div>
        }
      </div>

      <!-- Zona para elegir o arrastrar -->
      <div class="flex min-w-0 flex-1 flex-col gap-3">
        <label [for]="inputId()"
          (dragover)="$event.preventDefault(); arrastrando.set(true)" (dragleave)="arrastrando.set(false)" (drop)="soltar($event)"
          [class]="'flex flex-1 cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed px-5 py-6 text-center transition-colors '
            + (arrastrando() ? 'border-[#0077cc] bg-sky-50' : 'border-slate-300 bg-white hover:border-[#0077cc] hover:bg-sky-50')">
          <span class="flex h-10 w-10 items-center justify-center rounded-full bg-sky-50 text-[#0077cc]"><i class="pi pi-upload" aria-hidden="true"></i></span>
          <span class="text-sm font-semibold text-[#002d54]">{{ etiqueta() }}</span>
          <span class="text-xs text-slate-500">Arrastra una imagen aquí o haz clic para buscarla</span>
          <span class="text-[11px] text-slate-400">JPG, PNG, GIF, BMP o WebP · máximo {{ maxMb() }} MB</span>
        </label>
        <input [id]="inputId()" type="file" class="sr-only" accept="image/jpeg,image/png,image/gif,image/bmp,image/webp"
          [disabled]="subiendo()" (change)="elegir($any($event.target))" />

        <div class="flex flex-wrap items-start justify-between gap-2">
          <p class="flex min-w-0 flex-1 items-start gap-1.5 text-[11px] leading-relaxed text-slate-500">
            <i class="pi pi-bolt mt-0.5 text-[10px] text-[#0077cc]" aria-hidden="true"></i>
            <span>Se optimiza y guarda en formato WebP: más liviana y sin datos de ubicación.</span>
          </p>
          @if (vista() && permitirQuitar()) {
            <button type="button" (click)="quitar()" [disabled]="subiendo()"
              class="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-red-200 px-2.5 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50">
              <i class="pi pi-trash text-[11px]" aria-hidden="true"></i>Quitar foto
            </button>
          }
        </div>
        @if (error()) {
          <p role="alert" class="text-xs font-medium text-red-700"><i class="pi pi-exclamation-circle mr-1" aria-hidden="true"></i>{{ error() }}</p>
        }
      </div>
    </div>`,
})
export class SelectorImagen {
  /** URL de la foto guardada (ya resuelta con urlImagen). */
  readonly actual = input<string | null>(null);
  readonly maxMb = input(5);
  readonly porDefecto = input<string | null>(null);
  readonly forma = input<'rect' | 'circulo'>('rect');
  readonly etiqueta = input('Elegir imagen');
  readonly alt = input('Vista previa de la imagen');
  readonly inputId = input('selector-imagen');
  readonly subiendo = input(false);
  readonly permitirQuitar = input(true);
  readonly elegido = output<File>();
  readonly quitado = output<void>();

  readonly arrastrando = signal(false);
  readonly error = signal('');
  private readonly previa = signal<string | null>(null);
  /** Foto propia: la recién elegida o la guardada. */
  readonly vista = computed(() => this.previa() ?? this.actual());
  /** Lo que se muestra: la foto propia o, si no hay, la imagen por defecto (que no se puede quitar). */
  readonly mostrada = computed(() => this.vista() ?? this.porDefecto());

  constructor() {
    inject(DestroyRef).onDestroy(() => this.liberar());
  }

  elegir(input: HTMLInputElement) {
    const archivo = input.files?.[0];
    input.value = ''; // permite volver a elegir el mismo archivo
    if (archivo) this.procesar(archivo);
  }

  soltar(evento: DragEvent) {
    evento.preventDefault();
    this.arrastrando.set(false);
    const archivo = evento.dataTransfer?.files?.[0];
    if (archivo && !this.subiendo()) this.procesar(archivo);
  }

  quitar() {
    this.liberar();
    this.error.set('');
    this.quitado.emit();
  }

  /** Limpia la vista previa local (p. ej. después de guardar, cuando ya se muestra la foto del servidor). */
  reiniciar() { this.liberar(); }

  private procesar(archivo: File) {
    const problema = validarImagen(archivo, this.maxMb());
    this.error.set(problema ?? '');
    if (problema) return;
    this.liberar();
    this.previa.set(URL.createObjectURL(archivo));
    this.elegido.emit(archivo);
  }

  private liberar() {
    const url = this.previa();
    if (url) URL.revokeObjectURL(url);
    this.previa.set(null);
  }
}
