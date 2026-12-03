import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { afterEach, describe, expect, it } from 'vitest';
import { EditarProducto } from './editar-producto';

describe('ADMIN · Editar producto', () => {
  afterEach(() => {
    TestBed.inject(HttpTestingController).verify();
    TestBed.resetTestingModule();
  });

  it('carga el producto de la ruta, envía el PUT y recarga los datos', () => {
    TestBed.configureTestingModule({
      imports: [EditarProducto],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: ActivatedRoute, useValue: { paramMap: of(convertToParamMap({ id: '4' })) } },
      ],
    });
    const fixture = TestBed.createComponent(EditarProducto);
    const componente = fixture.componentInstance;
    const http = TestBed.inject(HttpTestingController);
    const producto = {
      idProducto: 4,
      nombre: 'Oxígeno',
      tipoGas: 'O2',
      unidadMedida: 'm3',
      precioUnitario: 8.5,
      estado: 'ACTIVO',
    };
    const lista = (r: { method: string; url: string }) =>
      r.method === 'GET' && r.url.endsWith('/productos');
    const detalle = (r: { method: string; url: string }) =>
      r.method === 'GET' && r.url.endsWith('/productos/4');

    componente.ngOnInit();
    http.expectOne(lista).flush([producto]);
    http.expectOne(detalle).flush(producto);
    expect(componente.form.getRawValue().nombre).toBe('Oxígeno');

    const precio = componente.form.controls.precioUnitario;
    precio.setValue(9);
    precio.markAsDirty();
    componente.guardar();

    const solicitud = http.expectOne(r => r.method === 'PUT' && r.url.endsWith('/productos/4'));
    expect(solicitud.request.body).toEqual({
      nombre: 'Oxígeno', tipoGas: 'O2', unidadMedida: 'm3', precioUnitario: 9,
    });
    const actualizado = { ...producto, precioUnitario: 9 };
    solicitud.flush(actualizado);
    http.expectOne(lista).flush([actualizado]);
    http.expectOne(detalle).flush(actualizado);
    expect(componente.mensaje()).toBe('Producto #4 actualizado.');
    expect(precio.value).toBe(9);
  });

  it('la foto elegida no se sube hasta pulsar «Guardar cambios»; si falla, queda pendiente', () => {
    TestBed.configureTestingModule({ imports: [EditarProducto], providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting(),
      { provide: ActivatedRoute, useValue: { paramMap: of(convertToParamMap({ id: '4' })) } }] });
    const c = TestBed.createComponent(EditarProducto).componentInstance;
    const http = TestBed.inject(HttpTestingController);
    const producto = { idProducto: 4, nombre: 'Argón', tipoGas: 'Ar', unidadMedida: 'm3', precioUnitario: 5, estado: 'ACTIVO', imagenUrl: '/api/v1/imagenes/a' };
    const cargar = () => {
      http.expectOne(r => r.method === 'GET' && r.url.endsWith('/productos')).flush([producto]);
      http.expectOne(r => r.method === 'GET' && r.url.endsWith('/productos/4')).flush(producto);
    };
    c.ngOnInit(); cargar();
    const foto = new File(['x'], 'foto.png', { type: 'image/png' });
    c.elegirFoto(foto);
    http.expectNone(r => r.url.endsWith('/imagen'));
    c.guardar();
    http.expectNone(r => r.method === 'PUT');
    http.expectOne(r => r.method === 'POST' && r.url.endsWith('/productos/4/imagen')).flush({}, { status: 413, statusText: 'x' });
    expect(c.error()).toContain('5 MB');
    expect(c.fotoPendiente()).toBe(foto);
    // Quitar: primero descarta la elegida y luego deja pendiente quitar la guardada.
    c.quitarFoto(); expect(c.fotoPendiente()).toBeNull();
    c.quitarFoto(); expect(c.fotoPendiente()).toBe('quitar'); expect(c.fotoActual()).toBeNull();
    c.guardar();
    http.expectOne(r => r.method === 'DELETE' && r.url.endsWith('/productos/4/imagen')).flush(producto);
    cargar();
    expect(c.fotoPendiente()).toBeNull();
    expect(c.mensaje()).toBe('Producto #4 actualizado.');
  });
});
