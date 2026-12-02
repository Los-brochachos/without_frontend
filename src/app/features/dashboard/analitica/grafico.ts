import { Component, DestroyRef, ElementRef, afterRenderEffect, inject, input, untracked, viewChild } from '@angular/core';
import {
  BarController, BarElement, CategoryScale, Chart, ChartConfiguration, Filler, Legend,
  LineController, LineElement, LinearScale, PointElement, Tooltip,
} from 'chart.js';

// Solo los módulos que se usan (Chart.js es "tree-shakeable"): líneas, barras, relleno de banda y tooltip.
Chart.register(LineController, BarController, LineElement, PointElement, BarElement, LinearScale, CategoryScale, Filler, Tooltip, Legend);

/**
 * Envoltorio mínimo de Chart.js: dibuja la configuración recibida y la vuelve a dibujar cuando cambia
 * (nuevos datos o cambio de tema claro/oscuro). El lienzo tiene role="img" y una descripción para lectores de pantalla;
 * cada gráfico ofrece además su «Ver tabla».
 */
@Component({
  selector: 'app-grafico',
  template: `
    <div class="relative w-full" [style.height.px]="alto()">
      <canvas #lienzo role="img" [attr.aria-label]="descripcion()"></canvas>
    </div>`,
})
export class Grafico {
  readonly config = input.required<ChartConfiguration>();
  readonly alto = input(260);
  readonly descripcion = input('Gráfico');
  private readonly lienzo = viewChild.required<ElementRef<HTMLCanvasElement>>('lienzo');
  private grafico?: Chart;

  constructor() {
    afterRenderEffect(() => {
      const config = this.config();
      const canvas = this.lienzo().nativeElement;
      untracked(() => {
        this.grafico?.destroy();
        this.grafico = new Chart(canvas, config);
      });
    });
    inject(DestroyRef).onDestroy(() => this.grafico?.destroy());
  }
}
