import { Component, computed, inject, input, signal } from '@angular/core';
import { PortalPreferencias } from '../../../core/services/portal-preferencias';
import { CLARO, DIAS, OSCURO, Paleta, numero } from './comun';

/** Mapa de calor día de la semana × hora (accesible por teclado y táctil). */
@Component({ selector: 'app-mapa-calor', templateUrl: './mapa-calor.html' })
export class MapaCalor {
  private readonly preferencias = inject(PortalPreferencias);
  readonly mapa = input.required<number[][]>();
  readonly titulo = input.required<string>();
  readonly descripcion = input('');
  /** Singular: pedido, atención, falla. */
  readonly unidad = input('registro');
  readonly celda = signal<{ dia: number; hora: number } | null>(null);
  readonly p = computed<Paleta>(() => this.preferencias.oscuroActivo() ? OSCURO : CLARO);
  readonly tactil = typeof matchMedia !== 'undefined' && matchMedia('(hover: none)').matches;

  /** Solo las horas con actividad (mínimo 08:00–18:00) para que las celdas sean legibles. */
  readonly horasMapa = computed(() => {
    const m = this.mapa();
    let min = 8, max = 18;
    m.forEach(fila => fila.forEach((v, h) => { if (v > 0) { min = Math.min(min, h); max = Math.max(max, h); } }));
    return Array.from({ length: max - min + 1 }, (_, i) => min + i);
  });
  readonly maxMapa = computed(() => Math.max(1, ...(this.mapa()).flat()));
  readonly dias = DIAS;
  colorCelda(v: number): string {
    if (!v) return this.p().vacio;
    const escala = this.p().calor;
    return escala[Math.min(escala.length - 1, Math.floor((v / this.maxMapa()) * escala.length - 1e-9))];
  }
  /** Texto oscuro sobre los tonos claros de la escala y claro sobre los oscuros. */
  textoCelda(v: number): string {
    const i = Math.floor((v / this.maxMapa()) * 7 - 1e-9);
    return this.preferencias.oscuroActivo() ? (i >= 4 ? '#0b0b0b' : '#ffffff') : (i >= 3 ? '#ffffff' : '#0b0b0b');
  }
  readonly textoCeldaActiva = computed(() => {
    const c = this.celda(); const m = this.mapa();
    if (!c || !m) return this.tactil ? 'Toca una celda para ver el detalle.' : 'Pasa el puntero o el foco por una celda para ver el detalle.';
    const total = m.flat().reduce((s, v) => s + v, 0) || 1;
    const v = m[c.dia][c.hora];
    return `${DIAS[c.dia]} de ${String(c.hora).padStart(2, '0')}:00 a ${String(c.hora + 1).padStart(2, '0')}:00 · ${v} ${this.nombreUnidad(v)} (${numero(100 * v / total, 1)} % del periodo)`;
  });

  nombreUnidad(v: number) { return v === 1 ? this.unidad() : (this.unidad() === 'atención' ? 'atenciones' : this.unidad() + 's'); }
}
