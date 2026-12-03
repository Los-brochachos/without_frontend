import { Injectable, WritableSignal, effect, inject, signal, untracked } from '@angular/core';

export type TipoAviso = 'exito' | 'info';
export interface Aviso { id: number; tipo: TipoAviso; texto: string }

/** Duración en pantalla (se pausa con el puntero encima). */
export const DURACION_AVISO_MS = 5000;

/**
 * Avisos flotantes de toda la aplicación (un solo <app-avisos /> en app.html): confirman que una acción se realizó.
 * Para decisiones o errores que el usuario debe leer sí o sí se usa el modal (servicio Alertas).
 */
@Injectable({ providedIn: 'root' })
export class Avisos {
  readonly lista = signal<Aviso[]>([]);
  private siguiente = 0;
  private readonly temporizadores = new Map<number, ReturnType<typeof setTimeout>>();

  exito(texto: string) { this.mostrar(texto, 'exito'); }
  info(texto: string) { this.mostrar(texto, 'info'); }

  cerrar(id: number) {
    this.pausar(id);
    this.lista.update(l => l.filter(a => a.id !== id));
  }
  pausar(id: number) {
    clearTimeout(this.temporizadores.get(id));
    this.temporizadores.delete(id);
  }
  reanudar(id: number) {
    this.pausar(id);
    this.temporizadores.set(id, setTimeout(() => this.cerrar(id), DURACION_AVISO_MS));
  }

  private mostrar(texto: string, tipo: TipoAviso) {
    const id = ++this.siguiente;
    // Como máximo 3 a la vez: el más antiguo sale primero. Un texto idéntico reemplaza al anterior.
    const quedan = this.lista().filter(a => a.texto !== texto).slice(-2);
    this.lista().filter(a => !quedan.includes(a)).forEach(a => this.pausar(a.id));
    this.lista.set([...quedan, { id, tipo, texto }]);
    this.reanudar(id);
  }
}

/**
 * Señal de mensaje de éxito que, al recibir un texto, lo muestra como aviso flotante.
 * Reemplaza a `signal('')` en las pantallas: el código sigue usando mensaje.set('…').
 */
export function senalAviso(inicial = ''): WritableSignal<string> {
  const avisos = inject(Avisos);
  const mensaje = signal(inicial);
  effect(() => {
    const texto = mensaje();
    if (!texto) return;
    untracked(() => texto.startsWith('No hay cambios') ? avisos.info(texto) : avisos.exito(texto));
  });
  return mensaje;
}
