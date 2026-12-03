import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { provideRouter } from '@angular/router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Auth } from '../../../../core/auth/auth';
import { Alertas } from '../../../../core/ui/alerta-modal/alertas';
import { ListadoTrabajadores } from './listar-trabajadores';

describe('Trabajadores · desactivar', () => {
  afterEach(() => { TestBed.inject(HttpTestingController).verify(); TestBed.resetTestingModule(); });
  const t = { idTrabajador: 5, nombres: 'Ana', apellidos: 'Paz', dni: '1', telefono: '', direccion: '', fechaIngreso: '', estado: 'ACTIVO', correo: 'a@x.com', rol: 'CONDUCTOR' } as never;
  const pagina = (contenido: unknown[]) => ({ contenido, pagina: 0, tamanio: 10, totalElementos: contenido.length, totalPaginas: 1, primera: true, ultima: true });

  it.each(['ADMIN', 'SUPERADMIN'])('%s: pide confirmación en modal, desactiva y vuelve a consultar', async rol => {
    TestBed.configureTestingModule({ imports: [ListadoTrabajadores], providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting(),
      { provide: Auth, useValue: { usuario: signal({ rol, correo: 'yo@x.com' }), getAccessToken: () => 't' } }] });
    const fixture = TestBed.createComponent(ListadoTrabajadores);
    fixture.detectChanges();
    const http = TestBed.inject(HttpTestingController);
    const listado = () => http.expectOne(r => r.url.includes('/trabajadores/paginado') && r.url.includes('estado=ACTIVO'));
    listado().flush(pagina([t]));
    const c = fixture.componentInstance;
    const modal = vi.spyOn(TestBed.inject(Alertas), 'mostrar').mockResolvedValueOnce(false).mockResolvedValue(true);
    await c.solicitarEstado(t);
    http.expectNone(r => r.method === 'DELETE');
    await c.solicitarEstado(t);
    expect(modal).toHaveBeenCalledTimes(2);
    http.expectOne(r => r.method === 'DELETE' && r.url.endsWith('/trabajadores/5')).flush({});
    listado().flush(pagina([]));
    expect(c.visibles()).toHaveLength(0);
    expect(c.mensaje()).toContain('desactivado');
  });
});
