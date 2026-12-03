import { Component, DestroyRef, ElementRef, afterNextRender, computed, inject, input, output, signal, viewChild } from '@angular/core';

/** Lado visible del recuadro (px) y lado final de la foto (igual al máximo que guarda el backend para el perfil). */
export const LADO_VISOR = 256;
export const LADO_FINAL = 512;
export const ZOOM_MAX = 4;

/** Limita el desplazamiento para que la imagen siempre cubra el recuadro. */
export function limitarDesplazamiento(valor: number, ladoImagen: number): number {
  const max = Math.max(0, (ladoImagen - LADO_VISOR) / 2);
  return Math.min(max, Math.max(-max, valor));
}

/**
 * Mini editor de la foto de perfil: ventana modal con fondo borroso para encuadrar (arrastrar, acercar, flechas) y guardar.
 * El recorte se hace en el navegador, así una imagen grande se envía ya como un cuadrado de 512 px.
 */
@Component({
  selector: 'app-recortador-foto',
  template: `
    <dialog #dialogo class="recortador-foto m-auto w-[calc(100vw-2rem)] max-w-md rounded-2xl border border-slate-200 bg-white p-0 text-slate-800 shadow-xl"
      aria-labelledby="titulo-recorte" (cancel)="$event.preventDefault(); cerrar()">
      <div class="flex items-center justify-between gap-3 border-b border-slate-100 px-5 py-4">
        <div>
          <h2 id="titulo-recorte" class="text-base font-bold text-[#002d54]">Ajusta tu foto</h2>
          <p class="mt-0.5 text-xs text-slate-500">Arrástrala y acércala hasta que quede bien.</p>
        </div>
        <button type="button" (click)="cerrar()" [disabled]="guardando()" aria-label="Cerrar" class="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 disabled:opacity-50">
          <i class="pi pi-times" aria-hidden="true"></i>
        </button>
      </div>

      <div class="flex flex-col items-center gap-5 px-5 py-6">
        <div tabindex="0" role="group" aria-label="Encuadre de la foto. Usa las flechas para moverla y más o menos para acercarla."
          class="relative shrink-0 cursor-grab touch-none select-none overflow-hidden rounded-xl bg-slate-100 outline-offset-4 focus-visible:outline-2 focus-visible:outline-[#0077cc] active:cursor-grabbing"
          [style.width.px]="lado" [style.height.px]="lado"
          (pointerdown)="agarrar($event)" (pointermove)="mover($event)" (pointerup)="soltar($event)" (pointercancel)="soltar($event)"
          (wheel)="rueda($event)" (keydown)="tecla($event)">
          @if (url(); as src) {
            <img #imagen [src]="src" alt="" draggable="false" (load)="cargada()" (error)="error.set('No se pudo abrir la imagen. Prueba con otra.')"
              class="pointer-events-none absolute left-1/2 top-1/2 max-w-none" [style.width.px]="anchoVisible()" [style.height.px]="altoVisible()"
              [style.transform]="'translate(-50%, -50%) translate(' + x() + 'px, ' + y() + 'px)'" />
          }
          <!-- Oscurece lo que quedará fuera del círculo -->
          <div class="pointer-events-none absolute inset-0 rounded-full" style="box-shadow: 0 0 0 200px rgba(2, 12, 27, 0.55); border: 2px solid #ffffff"></div>
        </div>

        <label class="flex w-full max-w-xs items-center gap-3 text-slate-500">
          <i class="pi pi-search-minus" aria-hidden="true"></i>
          <span class="sr-only">Acercar</span>
          <input type="range" min="1" [max]="zoomMax" step="0.01" [value]="zoom()" (input)="cambiarZoom(+$any($event.target).value)" [disabled]="!lista()" class="w-full accent-[#0077cc]" />
          <i class="pi pi-search-plus" aria-hidden="true"></i>
        </label>

        @if (error() || errorGuardado()) {
          <p role="alert" class="w-full rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">{{ error() || errorGuardado() }}</p>
        }
      </div>

      <div class="flex flex-col-reverse gap-3 border-t border-slate-100 px-5 py-4 sm:flex-row sm:justify-end">
        <button type="button" (click)="cerrar()" [disabled]="guardando()" class="min-h-11 rounded-xl border border-slate-200 bg-white px-5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50">Cancelar</button>
        <button type="button" (click)="guardar()" [disabled]="!lista() || guardando()" class="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[#0077cc] px-6 text-sm font-bold text-white hover:bg-[#005491] disabled:opacity-50">
          <i [class]="guardando() ? 'pi pi-spin pi-spinner' : 'pi pi-check'" aria-hidden="true"></i>{{ guardando() ? 'Guardando…' : 'Guardar' }}
        </button>
      </div>
    </dialog>`,
})
export class RecortadorFoto {
  readonly archivo = input.required<File>();
  readonly guardando = input(false);
  readonly errorGuardado = input('');
  readonly guardado = output<File>();
  readonly cancelado = output<void>();

  readonly lado = LADO_VISOR;
  readonly zoomMax = ZOOM_MAX;
  readonly url = signal('');
  readonly lista = signal(false);
  readonly error = signal('');
  readonly zoom = signal(1);
  readonly x = signal(0);
  readonly y = signal(0);
  private readonly natural = signal({ ancho: 1, alto: 1 });
  private readonly dialogo = viewChild.required<ElementRef<HTMLDialogElement>>('dialogo');
  private readonly imagen = viewChild<ElementRef<HTMLImageElement>>('imagen');
  private arrastre: { id: number; x: number; y: number } | null = null;

  /** Con zoom 1 el lado menor cubre justo el recuadro. */
  private readonly escala = computed(() => LADO_VISOR / Math.min(this.natural().ancho, this.natural().alto) * this.zoom());
  readonly anchoVisible = computed(() => this.natural().ancho * this.escala());
  readonly altoVisible = computed(() => this.natural().alto * this.escala());

  constructor() {
    afterNextRender(() => {
      this.url.set(URL.createObjectURL(this.archivo()));
      this.dialogo().nativeElement.showModal();
    });
    inject(DestroyRef).onDestroy(() => URL.revokeObjectURL(this.url()));
  }

  cargada() {
    const img = this.imagen()!.nativeElement;
    this.natural.set({ ancho: img.naturalWidth, alto: img.naturalHeight });
    this.lista.set(true);
  }

  cambiarZoom(valor: number) {
    const nuevo = Math.min(ZOOM_MAX, Math.max(1, valor));
    const factor = nuevo / this.zoom();
    this.zoom.set(nuevo);
    this.desplazar(this.x() * factor, this.y() * factor);
  }
  rueda(e: WheelEvent) {
    e.preventDefault();
    this.cambiarZoom(this.zoom() * (e.deltaY < 0 ? 1.08 : 1 / 1.08));
  }
  tecla(e: KeyboardEvent) {
    const paso: Record<string, [number, number]> = { ArrowLeft: [-8, 0], ArrowRight: [8, 0], ArrowUp: [0, -8], ArrowDown: [0, 8] };
    if (paso[e.key]) { e.preventDefault(); this.desplazar(this.x() + paso[e.key][0], this.y() + paso[e.key][1]); }
    else if (e.key === '+' || e.key === '-') { e.preventDefault(); this.cambiarZoom(this.zoom() + (e.key === '+' ? 0.1 : -0.1)); }
  }

  agarrar(e: PointerEvent) {
    if (!this.lista() || this.guardando()) return;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    this.arrastre = { id: e.pointerId, x: e.clientX - this.x(), y: e.clientY - this.y() };
  }
  mover(e: PointerEvent) {
    if (this.arrastre?.id === e.pointerId) this.desplazar(e.clientX - this.arrastre.x, e.clientY - this.arrastre.y);
  }
  soltar(e: PointerEvent) { if (this.arrastre?.id === e.pointerId) this.arrastre = null; }

  private desplazar(x: number, y: number) {
    this.x.set(limitarDesplazamiento(x, this.anchoVisible()));
    this.y.set(limitarDesplazamiento(y, this.altoVisible()));
  }

  cerrar() { if (!this.guardando()) this.cancelado.emit(); }

  guardar() {
    const img = this.imagen()?.nativeElement;
    if (!img || !this.lista() || this.guardando()) return;
    this.error.set('');
    const lienzo = document.createElement('canvas');
    lienzo.width = lienzo.height = LADO_FINAL;
    const ctx = lienzo.getContext('2d')!;
    ctx.imageSmoothingQuality = 'high';
    const porPixel = 1 / this.escala();
    const lado = LADO_VISOR * porPixel;
    const sx = this.natural().ancho / 2 - this.x() * porPixel - lado / 2;
    const sy = this.natural().alto / 2 - this.y() * porPixel - lado / 2;
    ctx.drawImage(img, sx, sy, lado, lado, 0, 0, LADO_FINAL, LADO_FINAL);
    // Si el navegador no codifica WebP (Safari antiguo) entrega PNG; el backend lo convierte igual.
    lienzo.toBlob(blob => {
      if (!blob) { this.error.set('No se pudo preparar la foto. Prueba con otra imagen.'); return; }
      this.guardado.emit(new File([blob], blob.type === 'image/webp' ? 'perfil.webp' : 'perfil.png', { type: blob.type }));
    }, 'image/webp', 0.95);
  }
}
