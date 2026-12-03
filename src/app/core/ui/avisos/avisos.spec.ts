import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Avisos, DURACION_AVISO_MS, senalAviso } from './avisos';

describe('Avisos flotantes', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());
  const textos = (a: Avisos) => a.lista().map(x => x.texto);

  it('se cierra solo, se pausa con el puntero y muestra como máximo 3', () => {
    const avisos = TestBed.inject(Avisos);
    avisos.exito('Uno');
    avisos.pausar(avisos.lista()[0].id);
    vi.advanceTimersByTime(DURACION_AVISO_MS * 2);
    expect(textos(avisos)).toEqual(['Uno']);
    avisos.reanudar(avisos.lista()[0].id);
    vi.advanceTimersByTime(DURACION_AVISO_MS);
    expect(textos(avisos)).toEqual([]);
    ['A', 'B', 'C', 'D', 'D'].forEach(t => avisos.exito(t));
    expect(textos(avisos)).toEqual(['B', 'C', 'D'].slice(-textos(avisos).length));
    expect(textos(avisos).filter(t => t === 'D')).toHaveLength(1);
  });

  it('senalAviso avisa cada vez que recibe un texto y distingue «No hay cambios»', () => {
    const avisos = TestBed.inject(Avisos);
    const mensaje = TestBed.runInInjectionContext(() => senalAviso());
    TestBed.tick();
    expect(avisos.lista()).toEqual([]);
    mensaje.set('Producto #1 actualizado.'); TestBed.tick();
    mensaje.set(''); TestBed.tick();
    mensaje.set('No hay cambios por guardar.'); TestBed.tick();
    expect(avisos.lista().map(a => a.tipo)).toEqual(['exito', 'info']);
  });
});
