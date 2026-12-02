import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { environment } from '../../../../environments/environment';

/** Espejo de ProductoPublicoResponse: producto activo sin precio. */
export interface ProductoPublico {
  idProducto: number;
  nombre: string;
  tipoGas: string;
  unidadMedida: string;
  imagenUrl: string | null;
}

/**
 * Catálogo para el sitio público (sin sesión). Usa HttpClient directo, SIN cabecera Authorization:
 * ApiService siempre envía "Bearer <token>" y un visitante no tiene token.
 */
@Injectable({ providedIn: 'root' })
export class CatalogoPublicoService {
  private readonly http = inject(HttpClient);

  listar() {
    return this.http.get<ProductoPublico[]>(`${environment.apiUrl}/api/v1/productos/publicos`);
  }
}
