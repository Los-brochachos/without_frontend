import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { Subject } from 'rxjs';
import { DecimalPipe } from '@angular/common';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { HttpErrorResponse } from '@angular/common/http';
import { RouterLink } from '@angular/router';
import { InputTextModule } from 'primeng/inputtext';
import { ProductoService } from '../../../../core/services/pedido/producto-service';
import { Auth } from '../../../../core/auth/auth';
import { tieneRol } from '../../../../core/auth/access';
import { ProductoResponse } from '../../../../core/models/ProductoModel';
import { PaginaResponse } from '../../../../core/models/PaginaModel';
import { consultaPaginada } from '../../compartido/listado/consulta-paginada';
import { Paginacion } from '../../compartido/listado/paginacion';
import { imagenProducto } from '../../../../core/services/imagen/imagen-service';
import { Alertas } from '../../../../core/ui/alerta-modal/alertas';
import { senalAviso } from '../../../../core/ui/avisos/avisos';

const POR_PAGINA = 9;

type FiltroEstado = 'ACTIVO' | 'INACTIVO' | 'TODOS';

/**
 * Catálogo de productos compartido.
 * - CLIENTE: ve los activos y tiene acceso a «Crear pedido».
 * - PROGRAMADOR / ANALISTA: ven los activos (solo lectura).
 * - ADMIN: ve también los inactivos y puede crear, editar y desactivar.
 * Paginado en el servidor: GET /productos/paginado (ADMIN) o /productos/activos/paginado (resto), 9 por página (grilla de 3).
 */
@Component({ selector: 'app-catalogo-productos', imports: [RouterLink, DecimalPipe, InputTextModule, Paginacion], templateUrl: './listar-productos.html' })
export class CatalogoProductos {
  private readonly service = inject(ProductoService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly auth = inject(Auth);
  readonly esCliente = computed(() => this.auth.usuario()?.rol === 'CLIENTE');
  /** Solo ADMIN gestiona el catálogo (POST/PUT/DELETE /productos). */
  readonly puedeGestionar = computed(() => tieneRol(this.auth.usuario()?.rol, 'ADMIN'));
  /** Página actual devuelta por el backend (búsqueda y filtro de estado ya aplicados). */
  readonly resultado = signal<PaginaResponse<ProductoResponse> | null>(null);
  private readonly recarga = new Subject<void>();
  readonly imagenProducto = imagenProducto;
  readonly pagina = signal(1);
  readonly loading = signal(false);
  readonly error = signal('');
  readonly mensaje = senalAviso();
  readonly busqueda = signal('');
  readonly filtroEstado = signal<FiltroEstado>('ACTIVO');
  private readonly alertas = inject(Alertas);
  readonly procesando = signal<number | null>(null);
  readonly visibles = computed(() => this.resultado()?.contenido ?? []);
  readonly total = computed(() => this.resultado()?.totalElementos ?? 0);
  readonly paginas = computed(() => Math.max(1, this.resultado()?.totalPaginas ?? 1));
  readonly actual = computed(() => Math.min(this.pagina(), this.paginas()));
  /** true si hay búsqueda o filtro distinto del predeterminado (para el mensaje de «sin resultados»). */
  readonly hayFiltro = computed(() => !!this.busqueda().trim() || (this.puedeGestionar() && this.filtroEstado() !== 'ACTIVO'));
  private readonly filtros = computed(() => ({ q: this.busqueda().trim(), estado: this.filtroEstado(), pagina: this.pagina() }));

  constructor() {
    consultaPaginada(this.filtros, this.recarga, f => {
      this.loading.set(true); this.error.set('');
      const todos = this.puedeGestionar();
      return this.service.paginado(todos, f.pagina - 1, POR_PAGINA, { q: f.q, estado: todos && f.estado !== 'TODOS' ? f.estado : '' });
    }).pipe(takeUntilDestroyed()).subscribe(r => {
      this.loading.set(false);
      if (!r) { this.error.set('No se pudo cargar el catálogo. Intenta nuevamente.'); return; }
      this.resultado.set(r);
      if (r.totalPaginas > 0 && this.pagina() > r.totalPaginas) this.pagina.set(r.totalPaginas);
    });
  }

  cargar() { if (!this.loading()) this.recarga.next(); }
  buscar(texto: string) { this.busqueda.set(texto); this.pagina.set(1); }
  filtrar(f: FiltroEstado) { this.filtroEstado.set(f); this.pagina.set(1); }

  async desactivar(p: ProductoResponse) {
    if (!this.puedeGestionar() || this.procesando()) return;
    const ok = await this.alertas.mostrar({ titulo: '¿Desactivar el producto?', tipo: 'advertencia', textoAceptar: 'Sí, desactivar', textoCancelar: 'Cancelar',
      mensaje: `«${p.nombre}» dejará de ofrecerse en el catálogo y en nuevos pedidos.` });
    if (!ok) return;
    this.procesando.set(p.idProducto); this.mensaje.set('');
    this.service.desactivar(p.idProducto).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => {
        this.procesando.set(null);
        this.recarga.next();
        this.mensaje.set(`«${p.nombre}» se desactivó: ya no aparece en el catálogo de clientes ni en nuevos pedidos.`);
      },
      error: (e: HttpErrorResponse) => {
        this.procesando.set(null);
        void this.alertas.mostrar({ titulo: 'No se pudo desactivar', tipo: 'error', mensaje: e.status === 403 ? 'Solo el administrador puede desactivar productos.'
          : e.error?.message || 'No se pudo desactivar el producto. Actualiza el catálogo e inténtalo de nuevo.' });
      },
    });
  }
}
