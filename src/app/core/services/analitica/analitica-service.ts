import { Injectable, inject } from '@angular/core';
import { ApiService } from '../api.service';
import { AnaliticaPedidos, Tablero } from '../../models/AnaliticaModel';

/** Analítica (ADMIN y ANALISTA; el SUPERADMIN por jerarquía de roles). Solo lectura. */
@Injectable({ providedIn: 'root' })
export class AnaliticaService {
  private readonly api = inject(ApiService);

  tablero(modulo: 'atenciones' | 'fallas', desde: string, hasta: string) {
    return this.api.get<Tablero>(`analitica/${modulo}?${new URLSearchParams({ desde, hasta })}`);
  }

  /** Fechas en formato yyyy-MM-dd; si se omiten, el backend usa los últimos 90 días. */
  pedidos(desde?: string, hasta?: string) {
    const params = new URLSearchParams();
    if (desde) params.set('desde', desde);
    if (hasta) params.set('hasta', hasta);
    const query = params.toString();
    return this.api.get<AnaliticaPedidos>(`analitica/pedidos${query ? '?' + query : ''}`);
  }
}
