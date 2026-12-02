import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Type, signal } from '@angular/core';
import { ActivatedRoute, Router, convertToParamMap, provideRouter } from '@angular/router';
import { BehaviorSubject } from 'rxjs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Auth } from '../../../../core/auth/auth';
import { ListarPedidos } from '../../pedidos/listar/listar-pedidos';
import { MisPedidos } from '../../pedidos/listar/mis-pedidos';
import { ListarUsuarios } from '../../usuarios/listar/listar-usuarios';
import { ListarConductores } from '../../conductores/listar/listar-conductores';
import { ListarFallas } from '../../fallas/listar/listar-fallas';

describe('Listados propios por módulo (paginación, filtros en la URL y errores)', () => {
  async function setup<C>(componente: Type<C>, rol = 'ADMIN') {
    const params = new BehaviorSubject(convertToParamMap({}));
    await TestBed.configureTestingModule({ imports: [componente], providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting(),
      { provide: ActivatedRoute, useValue: { queryParamMap: params } },
      { provide: Auth, useValue: { usuario: signal({ rol }), getAccessToken: () => 'token' } },
    ] }).compileComponents();
    const fixture = TestBed.createComponent(componente);
    fixture.detectChanges();
    return { fixture, c: fixture.componentInstance, http: TestBed.inject(HttpTestingController), params };
  }
  afterEach(() => { TestBed.inject(HttpTestingController).verify(); TestBed.resetTestingModule(); });
  const pagina = (contenido: unknown[], extra: Record<string, unknown> = {}) =>
    ({ contenido, pagina: 0, tamanio: 10, totalElementos: contenido.length, totalPaginas: contenido.length ? 1 : 0, primera: true, ultima: true, ...extra });

  it('Usuarios: se paginan en el servidor y la búsqueda espera 300 ms', async () => {
    vi.useFakeTimers();
    const { c, http, params } = await setup(ListarUsuarios);
    http.expectOne(r => r.url.endsWith('/usuarios/paginado?pagina=0&tamanio=10')).flush(pagina([{ idUsuario: 1, correo: 'a@x.com' }], { totalElementos: 12, totalPaginas: 2 }));
    expect(c.paginas()).toBe(2);
    params.next(convertToParamMap({ q: 'qa1' }));
    params.next(convertToParamMap({ q: 'qa11' }));
    http.expectNone(r => r.url.includes('q='));
    vi.advanceTimersByTime(300);
    // Solo se consulta el último texto escrito, y lo filtra el backend.
    http.expectOne(r => r.url.endsWith('/usuarios/paginado?pagina=0&tamanio=10&q=qa11')).flush(pagina([{ idUsuario: 11, correo: 'qa11@x.com' }]));
    expect(c.visibles()).toHaveLength(1);
    expect(c.sinRegistros()).toBe(false);
    vi.useRealTimers();
  });

  it('Usuarios: el rol y el estado se envían al backend', async () => {
    const { c, http, params } = await setup(ListarUsuarios);
    http.expectOne(r => r.url.includes('/usuarios/paginado')).flush(pagina([]));
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    c.filtrarRol('CLIENTE');
    expect(navigate).toHaveBeenCalledWith([], expect.objectContaining({ queryParams: { rol: 'CLIENTE', pagina: null } }));
    params.next(convertToParamMap({ rol: 'CLIENTE', estado: 'INACTIVO' }));
    expect(c.rol()).toBe('CLIENTE');
    http.expectOne(r => r.url.endsWith('&estado=INACTIVO&rol=CLIENTE')).flush(pagina([{ idUsuario: 3 }]));
    expect(c.visibles().map(u => u.idUsuario)).toEqual([3]);
  });

  it('Mis pedidos (cliente) usa el endpoint paginado propio', async () => {
    const { http } = await setup(MisPedidos, 'CLIENTE');
    http.expectOne(r => r.url.includes('/pedidos/mis-pedidos/paginado?pagina=0&tamanio=10')).flush(pagina([]));
  });

  it('Mis pedidos: Editar solo está habilitado para pedidos RECIBIDO', async () => {
    const { fixture, http } = await setup(MisPedidos, 'CLIENTE');
    http.expectOne(r => r.url.includes('/pedidos/mis-pedidos/paginado'))
      .flush(pagina([{ idPedido: 7, estado: 'RECIBIDO' }, { idPedido: 8, estado: 'EN_PREPARACION' }]));
    fixture.detectChanges();
    const enlaces = Array.from(fixture.nativeElement.querySelectorAll('a')) as HTMLAnchorElement[];
    expect(enlaces.filter(a => a.textContent?.includes('Editar')).map(a => a.getAttribute('href')))
      .toEqual(['/cliente/pedidos/7/editar', '/cliente/pedidos/7/editar']);
    const bloqueados = Array.from(fixture.nativeElement.querySelectorAll('span[title*="EN_PREPARACION"]')) as HTMLElement[];
    expect(bloqueados.map(accion => accion.textContent?.trim())).toEqual(['Editar', 'Editar']);
  });

  it('Pedidos (ADMIN) se paginan en el servidor con los totales del backend', async () => {
    const { c, http, params } = await setup(ListarPedidos);
    http.expectOne(r => r.url.endsWith('/pedidos/paginado?pagina=0&tamanio=10'))
      .flush(pagina(Array.from({ length: 10 }, (_, id) => ({ idPedido: id, estado: 'RECIBIDO' })), { totalElementos: 23, totalPaginas: 3, ultima: false }));
    expect(c.paginadoServidor).toBe(true);
    expect(c.total()).toBe(23);
    expect(c.paginas()).toBe(3);
    // La página 2 de la UI es la página 1 del backend: se vuelve a consultar.
    params.next(convertToParamMap({ pagina: '2' }));
    http.expectOne(r => r.url.endsWith('/pedidos/paginado?pagina=1&tamanio=10'))
      .flush(pagina([{ idPedido: 99 }], { pagina: 1, totalElementos: 23, totalPaginas: 3 }));
    expect(c.pagina()).toBe(2);
    expect(c.visibles()).toHaveLength(1);
  });

  it('Pedidos: el filtro de estado y la búsqueda se envían al backend', async () => {
    const { c, http, params } = await setup(ListarPedidos);
    http.expectOne(r => r.url.includes('/pedidos/paginado')).flush(pagina([{ idPedido: 1, razonSocial: 'Norte' }, { idPedido: 2, razonSocial: 'Sur' }]));
    vi.useFakeTimers();
    params.next(convertToParamMap({ q: 'norte' }));
    vi.advanceTimersByTime(300);
    http.expectOne(r => r.url.endsWith('/pedidos/paginado?pagina=0&tamanio=10&q=norte')).flush(pagina([{ idPedido: 1, razonSocial: 'Norte' }]));
    expect(c.visibles()).toHaveLength(1);
    params.next(convertToParamMap({}));
    vi.advanceTimersByTime(300);
    http.expectOne(r => r.url.endsWith('/pedidos/paginado?pagina=0&tamanio=10')).flush(pagina([]));
    vi.useRealTimers();
    params.next(convertToParamMap({ estado: 'ENTREGADO' }));
    http.expectOne(r => r.url.endsWith('/pedidos/paginado?pagina=0&tamanio=10&estado=ENTREGADO')).flush(pagina([]));
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    c.filtrarEstado('CANCELADO');
    expect(navigate).toHaveBeenCalledWith([], expect.objectContaining({ queryParams: { estado: 'CANCELADO', pagina: null } }));
  });

  it('muestra el error y permite reintentar sin recargar la aplicación', async () => {
    const { fixture, c, http } = await setup(ListarUsuarios);
    http.expectOne(r => r.url.includes('/usuarios/paginado')).flush({}, { status: 403, statusText: 'Forbidden' });
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[role="alert"]').textContent).toContain('No tienes permiso');
    c.actualizar();
    http.expectOne(r => r.url.includes('/usuarios/paginado')).flush(pagina([{ idUsuario: 9, correo: 'nuevo@example.com', rol: 'ADMIN', estado: 'ACTIVO' }]));
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('nuevo@example.com');
  });

  it('la búsqueda escribe q en la URL y reinicia la página', async () => {
    const { c, http } = await setup(ListarFallas);
    http.expectOne(r => r.url.includes('/fallas/paginado')).flush(pagina([]));
    http.expectOne(r => r.url.endsWith('/fallas/resumen')).flush({ PENDIENTE: 4 });
    expect(c.resumen()[0].total).toBe(4);
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    c.buscar('motor');
    expect(navigate).toHaveBeenCalledWith([], expect.objectContaining({ queryParams: { q: 'motor', pagina: null }, replaceUrl: true }));
  });

  it('Conductores: avisa licencias vencidas o por vencer', async () => {
    const { c, http } = await setup(ListarConductores);
    http.expectOne(r => r.url.includes('/conductores/activos/paginado')).flush(pagina([]));
    const enDias = (d: number) => { const f = new Date(); f.setDate(f.getDate() + d); return `${f.getFullYear()}-${String(f.getMonth() + 1).padStart(2, '0')}-${String(f.getDate()).padStart(2, '0')}`; };
    const conductor = (fecha: string) => ({ fechaVencimientoLicencia: fecha }) as never;
    expect(c.licencia(conductor(enDias(-1))).texto).toBe('Vencida');
    expect(c.licencia(conductor(enDias(10))).texto).toBe('Vence en 10 días');
    expect(c.licencia(conductor(enDias(90))).texto).toBe('Vigente');
  });
});
