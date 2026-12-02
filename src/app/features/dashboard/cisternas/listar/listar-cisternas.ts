import { Component, computed, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { DecimalPipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { InputTextModule } from 'primeng/inputtext';
import { CisternaResponse } from '../../../../core/models/CisternaModel';
import { FuenteListado, ListadoBase } from '../../compartido/listado/listado-base';
import { tieneRol } from '../../../../core/auth/access';
import { Paginacion } from '../../compartido/listado/paginacion';

/**
 * Cisternas de la flota.
 * - ADMIN: todas (GET /cisternas), incluidas las dadas de baja, con acciones Crear y Editar.
 * - Resto de roles: solo las activas (GET /cisternas/activas).
 */
@Component({ selector: 'app-listar-cisternas', imports: [RouterLink, InputTextModule, DecimalPipe, Paginacion], templateUrl: './listar-cisternas.html' })
export class ListarCisternas extends ListadoBase<CisternaResponse> {
  readonly esAdmin = tieneRol(this.rolActual, 'ADMIN');
  /** Capacidad total de las cisternas activas. */
  /** Flota activa completa para las tarjetas de resumen (el listado trae solo una página). */
  readonly flotaActiva = signal<CisternaResponse[]>([]);
  readonly capacidadTotal = computed(() => this.flotaActiva().reduce((suma, c) => suma + Number(c.capacidad || 0), 0));
  protected override alCargar(): void {
    this.api.get<CisternaResponse[]>('cisternas/activas').pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({ next: c => this.flotaActiva.set(c), error: () => this.flotaActiva.set([]) });
  }
  protected fuente(): FuenteListado { return { path: this.esAdmin ? 'cisternas/paginado' : 'cisternas/activas/paginado', paginado: true }; }
  protected coincide(c: CisternaResponse, texto: string): boolean {
    return [String(c.idCisterna), c.placa, c.nombre].some(v => (v ?? '').toLocaleLowerCase().includes(texto));
  }
}
