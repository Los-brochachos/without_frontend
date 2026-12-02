import { Injectable, inject } from '@angular/core';
import { ApiService } from '../api.service';
import { ProductoCreateRequest, ProductoResponse } from '../../models/ProductoModel';
import { PaginaResponse, paramsPagina } from '../../models/PaginaModel';

@Injectable({ providedIn: 'root' })
export class ProductoService {
  private readonly api = inject(ApiService);

  /** Catálogo disponible (CLIENTE, PROGRAMADOR, ANALISTA, ADMIN). */
  activos() { return this.api.get<ProductoResponse[]>('productos/activos'); }
  /** Catálogo paginado en el servidor (pagina empieza en 0). Solo ADMIN/ANALISTA pueden pedir los inactivos (todos=true). */
  paginado(todos: boolean, pagina: number, tamanio: number, filtros: { q?: string; estado?: string } = {}) {
    return this.api.get<PaginaResponse<ProductoResponse>>(`productos/${todos ? '' : 'activos/'}paginado?${paramsPagina(pagina, tamanio, filtros)}`);
  }

  // ----- Gestión (solo ADMIN; el backend lo exige) -----
  /** Incluye inactivos. */
  todos() { return this.api.get<ProductoResponse[]>('productos'); }
  buscar(id: number) { return this.api.get<ProductoResponse>(`productos/${id}`); }
  crear(request: ProductoCreateRequest) { return this.api.post<ProductoResponse>('productos', request); }
  actualizar(id: number, request: Partial<ProductoCreateRequest>) { return this.api.put<ProductoResponse>(`productos/${id}`, request); }
  /** Baja lógica: el producto pasa a INACTIVO y deja de aparecer en el catálogo. */
  desactivar(id: number) { return this.api.delete<void>(`productos/${id}`); }
}
