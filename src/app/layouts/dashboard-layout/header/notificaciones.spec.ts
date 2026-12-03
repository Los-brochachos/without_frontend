import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Auth } from '../../../core/auth/auth';
import { Avisos } from '../../../core/ui/avisos/avisos';
import { INTERVALO_NOTIFICACIONES_MS, Notificaciones, haceCuanto } from './notificaciones';

describe('Notificaciones', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => { TestBed.resetTestingModule(); vi.useRealTimers(); });
  const n = (id: number, leida = false) => ({ idNotificacion: id, tipo: 'PEDIDO', titulo: 'T' + id, mensaje: 'M', ruta: '/dashboard/pedidos', leida, fecha: '2026-12-02T10:00:00' });

  it('cuenta las no leídas, avisa solo de las nuevas y al abrir una la marca y navega', () => {
    TestBed.configureTestingModule({ providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting(), { provide: Auth, useValue: { getAccessToken: () => 't' } }] });
    const c = TestBed.createComponent(Notificaciones).componentInstance;
    const http = TestBed.inject(HttpTestingController);
    const aviso = vi.spyOn(TestBed.inject(Avisos), 'info');
    const ir = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    vi.advanceTimersByTime(1);
    http.expectOne(r => r.url.endsWith('/notificaciones')).flush([n(2), n(1, true)]);
    expect(c.pendientes()).toBe(1);
    expect(aviso).not.toHaveBeenCalled();
    vi.advanceTimersByTime(INTERVALO_NOTIFICACIONES_MS);
    http.expectOne(r => r.url.endsWith('/notificaciones')).flush([n(3), n(2), n(1, true)]);
    expect(aviso).toHaveBeenCalledExactlyOnceWith('T3: M');
    c.abrir(c.lista()[0]);
    http.expectOne(r => r.method === 'PATCH' && r.url.endsWith('/notificaciones/3/leida')).flush(null);
    expect(c.pendientes()).toBe(1);
    expect(ir).toHaveBeenCalledWith('/dashboard/pedidos');
    c.marcarTodas();
    http.expectOne(r => r.url.endsWith('/notificaciones/leidas')).flush(null);
    expect(c.pendientes()).toBe(0);
  });

  it('expresa el tiempo transcurrido', () => {
    const ahora = new Date('2026-12-02T12:00:00');
    expect(['2026-12-02T11:59:40', '2026-12-02T11:55:00', '2026-12-02T09:00:00', '2026-12-01T11:00:00'].map(f => haceCuanto(f, ahora))).toEqual(['ahora', 'hace 5 min', 'hace 3 h', 'ayer']);
  });
});
