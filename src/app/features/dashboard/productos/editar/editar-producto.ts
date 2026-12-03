import { Component, computed, inject, signal, viewChild } from '@angular/core';
import { Observable, catchError, of, switchMap, tap, throwError } from 'rxjs';
import { DecimalPipe } from '@angular/common';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { HttpErrorResponse } from '@angular/common/http';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { InputTextModule } from 'primeng/inputtext';
import { ProductoService } from '../../../../core/services/pedido/producto-service';
import { ProductoResponse } from '../../../../core/models/ProductoModel';
import { EdicionBase } from '../../compartido/edicion/edicion-base';
import { SelectorEdicion } from '../../compartido/edicion/selector-edicion';
import { VALIDACION_PRODUCTO } from '../formulario/formulario-producto';
import { ImagenService, imagenProducto, urlImagen } from '../../../../core/services/imagen/imagen-service';
import { SelectorImagen } from '../../compartido/imagen/selector-imagen';

/**
 * ADMIN · Productos · Editar producto. PUT /productos/{id}.
 * Rutas: /dashboard/productos/editar (selector) y /dashboard/productos/:id/editar.
 * Los pedidos ya registrados conservan el precio con que se guardaron.
 */
@Component({ selector: 'app-editar-producto', imports: [ReactiveFormsModule, RouterLink, InputTextModule, DecimalPipe, SelectorEdicion, SelectorImagen], templateUrl: './editar-producto.html' })
export class EditarProducto extends EdicionBase<ProductoResponse> {
  private readonly service = inject(ProductoService);
  protected readonly rutaBase = '/dashboard/productos';
  private readonly imagenes = inject(ImagenService);
  private readonly selectorFoto = viewChild(SelectorImagen);
  /** Cambio de foto sin guardar: un archivo nuevo o quitar la actual. Se aplica con «Guardar cambios». */
  readonly fotoPendiente = signal<File | 'quitar' | null>(null);
  readonly fotoActual = computed(() => this.fotoPendiente() === 'quitar' ? null : urlImagen(this.registro()?.imagenUrl));
  readonly form = inject(FormBuilder).nonNullable.group({
    nombre: ['', VALIDACION_PRODUCTO.nombre],
    tipoGas: ['', VALIDACION_PRODUCTO.tipoGas],
    unidadMedida: ['', VALIDACION_PRODUCTO.unidadMedida],
    precioUnitario: [null as number | null, VALIDACION_PRODUCTO.precioUnitario],
  });
  /** Vista previa en vivo de la tarjeta del catálogo. */
  readonly vista = toSignal(this.form.valueChanges, { initialValue: this.form.getRawValue() });
  /** Imagen por defecto del gas según lo escrito (se usa mientras no haya foto propia). */
  readonly imagenDefecto = computed(() => imagenProducto({ nombre: this.vista().nombre ?? '', tipoGas: this.vista().tipoGas ?? '', imagenUrl: null }));

  protected listar() { return this.service.todos(); }
  protected buscar(id: number) { return this.service.buscar(id); }
  protected idDe(p: ProductoResponse) { return p.idProducto; }
  protected etiqueta(p: ProductoResponse) { return `#${p.idProducto} · ${p.nombre}${p.estado === 'INACTIVO' ? ' (inactivo)' : ''}`; }
  protected cargarFormulario(p: ProductoResponse) {
    this.form.reset({ nombre: p.nombre, tipoGas: p.tipoGas, unidadMedida: p.unidadMedida, precioUnitario: p.precioUnitario });
    this.descartarFoto();
  }
  protected override limpiarFormulario() { this.form.reset(); this.descartarFoto(); }

  campoInvalido(campo: keyof typeof this.form.controls) { const c = this.form.controls[campo]; return c.touched && c.invalid; }

  elegirFoto(archivo: File) { this.fotoPendiente.set(archivo); }
  /** Con una foto recién elegida, «Quitar» solo la descarta; si no, deja pendiente quitar la guardada. */
  quitarFoto() { this.fotoPendiente.update(f => f instanceof File || !this.registro()?.imagenUrl ? null : 'quitar'); }
  private descartarFoto() { this.fotoPendiente.set(null); this.selectorFoto()?.reiniciar(); }

  guardar() {
    const p = this.registro();
    if (!p || this.guardando()) return;
    this.form.markAllAsTouched(); this.error.set(''); this.mensaje.set('');
    if (this.form.invalid) { this.error.set('Revisa los campos marcados.'); return; }
    const foto = this.fotoPendiente();
    const hayDatos = this.form.dirty;
    if (!hayDatos && !foto) { this.mensaje.set('No hay cambios por guardar.'); return; }
    const v = this.form.getRawValue();
    this.guardando.set(true);
    const datos$: Observable<unknown> = !hayDatos ? of(null)
      : this.service.actualizar(p.idProducto, { nombre: v.nombre.trim(), tipoGas: v.tipoGas.trim(), unidadMedida: v.unidadMedida.trim(), precioUnitario: Number(v.precioUnitario) })
        .pipe(tap(() => this.form.markAsPristine()));
    // Primero los datos y luego la foto (POST o DELETE /productos/{id}/imagen; el backend la convierte a WebP).
    datos$.pipe(
      switchMap(() => !foto ? of(null) : (foto === 'quitar' ? this.imagenes.quitarProducto(p.idProducto) : this.imagenes.subirProducto(p.idProducto, foto))
        .pipe(catchError((e: HttpErrorResponse) => throwError(() => ({ falloFoto: e }))))),
      takeUntilDestroyed(this.destroyRef),
    ).subscribe({
      next: () => { this.guardando.set(false); this.mensaje.set(`Producto #${p.idProducto} actualizado.`); this.recargar(); },
      error: (e: HttpErrorResponse | { falloFoto: HttpErrorResponse }) => {
        this.guardando.set(false);
        if (!('falloFoto' in e)) { this.error.set(this.mensajeError(e, 'No se pudo guardar el producto.')); return; }
        // La foto sigue pendiente: se puede reintentar con «Guardar cambios».
        this.error.set((hayDatos ? 'Los datos se guardaron, pero la foto no: ' : '')
          + (e.falloFoto.status === 413 ? 'La imagen supera los 5 MB permitidos.' : this.mensajeError(e.falloFoto, 'No se pudo guardar la foto.')));
      },
    });
  }
}
