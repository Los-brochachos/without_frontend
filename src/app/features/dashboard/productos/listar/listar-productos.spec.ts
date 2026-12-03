import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { provideRouter } from '@angular/router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Alertas } from '../../../../core/ui/alerta-modal/alertas';
import { Auth } from '../../../../core/auth/auth';
import { imagenProducto } from '../../../../core/services/imagen/imagen-service';
import { CatalogoProductos } from './listar-productos';

const productos = [{ idProducto: 1, nombre: 'Oxígeno medicinal', tipoGas: 'O2', unidadMedida: 'm3', precioUnitario: 8.5, estado: 'ACTIVO', imagenUrl: null as string | null }];
const pagina = (contenido: unknown[]) => ({ contenido, pagina: 0, tamanio: 9, totalElementos: contenido.length, totalPaginas: 1, primera: true, ultima: true });

describe('Catálogo de productos (cliente y programador)', () => {
  async function setup(rol: string) {
    await TestBed.configureTestingModule({ imports: [CatalogoProductos], providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting(),
      { provide: Auth, useValue: { usuario: signal({ rol }), getAccessToken: () => 'token' } }] }).compileComponents();
    const fixture = TestBed.createComponent(CatalogoProductos);
    fixture.detectChanges();
    TestBed.inject(HttpTestingController).expectOne(r => r.url.includes('/productos/activos/paginado?pagina=0&tamanio=9')).flush(pagina(productos));
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }
  async function setupAdmin() {
    await TestBed.configureTestingModule({ imports: [CatalogoProductos], providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting(),
      { provide: Auth, useValue: { usuario: signal({ rol: 'ADMIN' }), getAccessToken: () => 'token' } }] }).compileComponents();
    const fixture = TestBed.createComponent(CatalogoProductos);
    fixture.detectChanges();
    const http = TestBed.inject(HttpTestingController);
    // ADMIN consulta el catálogo completo (con filtro de estado), no solo el de activos.
    http.expectOne(r => r.url.endsWith('/api/v1/productos/paginado?pagina=0&tamanio=9&estado=ACTIVO')).flush(pagina(productos));
    fixture.detectChanges();
    return { fixture, c: fixture.componentInstance, http, vista: fixture.nativeElement as HTMLElement };
  }

  it('ADMIN ve Crear producto, filtro por estado y Editar/Desactivar en cada tarjeta', async () => {
    const { c, vista, fixture, http } = await setupAdmin();
    expect(c.total()).toBe(1);
    expect(c.visibles().map(p => p.nombre)).toEqual(['Oxígeno medicinal']);   // arranca en Activos
    expect(vista.querySelector('a[href="/dashboard/productos/nuevo"]')).not.toBeNull();
    expect(vista.querySelector('a[href="/dashboard/productos/1/editar"]')).not.toBeNull();
    expect(vista.textContent).toContain('Desactivar');
    c.filtrar('INACTIVO');
    fixture.detectChanges();
    http.expectOne(r => r.url.endsWith('&estado=INACTIVO')).flush(pagina([{ ...productos[0], idProducto: 2, nombre: 'Argón', estado: 'INACTIVO' }]));
    expect(c.visibles().map(p => p.nombre)).toEqual(['Argón']);
  });

  it('ADMIN desactiva un producto (DELETE) y recarga el listado', async () => {
    const { c, http } = await setupAdmin();
    vi.spyOn(TestBed.inject(Alertas), 'mostrar').mockResolvedValue(true);
    await c.desactivar(c.visibles()[0]);
    http.expectOne(r => r.method === 'DELETE' && r.url.endsWith('/productos/1')).flush(null);
    http.expectOne(r => r.url.includes('/productos/paginado')).flush(pagina([]));
    expect(c.visibles()).toHaveLength(0);
    expect(c.mensaje()).toContain('se desactivó');
  });

  it('programador no ve acciones de administración', async () => {
    const vista = await setup('PROGRAMADOR');
    expect(vista.textContent).not.toContain('Desactivar');
    expect(vista.querySelector('a[href="/dashboard/productos/nuevo"]')).toBeNull();
    expect(vista.querySelector('a[href*="/editar"]')).toBeNull();
  });
  afterEach(() => { TestBed.inject(HttpTestingController).verify(); TestBed.resetTestingModule(); });

  it('el cliente ve el portal del cliente y el acceso a Crear pedido', async () => {
    const vista = await setup('CLIENTE');
    expect(vista.textContent).toContain('Portal del cliente');
    expect(vista.querySelector('a[href="/cliente/pedidos/nuevo"]')).not.toBeNull();
    expect(vista.textContent).toContain('Oxígeno medicinal');
  });

  it('el programador ve el mismo catálogo, sin el botón de Crear pedido', async () => {
    const vista = await setup('PROGRAMADOR');
    expect(vista.textContent).toContain('Catálogo · Operaciones');
    expect(vista.querySelector('a[href="/cliente/pedidos/nuevo"]')).toBeNull();
    expect(vista.textContent).toContain('Oxígeno medicinal');
  });
});

describe('Imagen del producto', () => {
  it('muestra la foto guardada y, si no hay, la imagen por defecto del gas', () => {
    expect(imagenProducto({ ...productos[0], imagenUrl: '/api/v1/imagenes/abc' })).toContain('/api/v1/imagenes/abc');
    expect(imagenProducto(productos[0])).toContain('oxigeno%20medicinal.webp');
    expect(imagenProducto({ nombre: 'CO2 alimentario', tipoGas: 'x', imagenUrl: null })).toContain('dioxido%20de%20carbono.webp');
    expect(imagenProducto({ nombre: 'Helio', tipoGas: 'Helio', imagenUrl: null })).toBeNull();
  });
});
