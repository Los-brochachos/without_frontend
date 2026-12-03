import { CommonModule, Location } from '@angular/common';
import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { Subject } from 'rxjs';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { InputTextModule } from 'primeng/inputtext';
import { ButtonModule } from 'primeng/button';
import { Auth } from '../../../../core/auth/auth';
import { TrabajadorService } from '../../../../core/services/trabajador/trabajador-service';
import { RolTrabajador, TrabajadorResponse } from '../../../../core/models/TrabajadorModel';
import { PaginaResponse } from '../../../../core/models/PaginaModel';
import { consultaPaginada } from '../../compartido/listado/consulta-paginada';
import { Alertas } from '../../../../core/ui/alerta-modal/alertas';
import { senalAviso } from '../../../../core/ui/avisos/avisos';

const POR_PAGINA = 10;
@Component({ selector: 'app-listado-trabajadores', imports: [CommonModule, RouterLink, InputTextModule, ButtonModule], templateUrl: './listar-trabajadores.html' })
export class ListadoTrabajadores {
  private readonly service = inject(TrabajadorService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly route = inject(ActivatedRoute);
  readonly usuario = inject(Auth).usuario;
  /** Página actual devuelta por GET /trabajadores/paginado (búsqueda, filtros y orden los aplica el backend). */
  readonly resultado = signal<PaginaResponse<TrabajadorResponse> | null>(null);
  private readonly recarga = new Subject<void>();
  readonly cargando = signal(false);
  readonly guardando = signal(false);
  readonly error = signal('');
  readonly mensaje = senalAviso();
  readonly consulta = signal('');
  readonly estado = signal('ACTIVO');
  readonly filtroRol = signal('TODOS');
  readonly pagina = signal(1);
  private readonly alertas = inject(Alertas);
  readonly roles: RolTrabajador[] = ['ADMIN', 'ANALISTA', 'PROGRAMADOR', 'CONDUCTOR', 'TECNICO'];
  readonly total = computed(() => this.resultado()?.totalElementos ?? 0);
  readonly paginas = computed(() => Math.max(1, this.resultado()?.totalPaginas ?? 1));
  readonly actual = computed(() => Math.min(this.pagina(), this.paginas()));
  readonly visibles = computed(() => this.resultado()?.contenido ?? []);
  private readonly filtrosConsulta = computed(() => ({ q: this.consulta().trim(), estado: this.estado(), rol: this.filtroRol(), pagina: this.pagina() }));

  constructor() {
    const p = this.route.snapshot.queryParamMap;
    this.consulta.set(p.get('q') || '');
    this.estado.set(['ACTIVO', 'INACTIVO', 'TODOS'].includes(p.get('estado') || '') ? p.get('estado')! : 'ACTIVO');
    this.filtroRol.set(this.roles.includes(p.get('rol') as RolTrabajador) ? p.get('rol')! : 'TODOS');
    const pagina = Number(p.get('pagina')); this.pagina.set(Number.isSafeInteger(pagina) && pagina > 0 ? pagina : 1);
    if ((inject(Location).getState() as { trabajadorGuardado?: boolean } | null)?.trabajadorGuardado) this.mensaje.set('Trabajador guardado correctamente.');
    consultaPaginada(this.filtrosConsulta, this.recarga, f => {
      this.cargando.set(true); this.error.set('');
      return this.service.paginado(f.pagina - 1, POR_PAGINA, { q: f.q, estado: f.estado === 'TODOS' ? '' : f.estado, rol: f.rol === 'TODOS' ? '' : f.rol });
    }).pipe(takeUntilDestroyed()).subscribe(r => {
      this.cargando.set(false);
      if (!r) { this.error.set('No se pudo consultar el personal. Intenta nuevamente.'); return; }
      this.resultado.set(r);
      // Si la página pedida ya no existe (p. ej. tras filtrar), se salta a la última.
      if (r.totalPaginas > 0 && this.pagina() > r.totalPaginas) this.pagina.set(r.totalPaginas);
    });
  }
  filtros() { return { q: this.consulta() || null, estado: this.estado(), rol: this.filtroRol(), pagina: this.actual() }; }
  cargar() { if (!this.cargando()) this.recarga.next(); }

  /** Pide confirmación en un modal (visible aunque el listado esté desplazado) y cambia el estado. */
  async solicitarEstado(t: TrabajadorResponse) {
    if (this.guardando()) return;
    const activar = t.estado === 'INACTIVO';
    const nombre = `${t.nombres} ${t.apellidos}`;
    const ok = await this.alertas.mostrar(activar
      ? { titulo: '¿Reactivar al trabajador?', tipo: 'info', textoAceptar: 'Sí, reactivar', textoCancelar: 'Cancelar', mensaje: `${nombre} (${t.rol}) podrá volver a iniciar sesión.` }
      : { titulo: '¿Desactivar al trabajador?', tipo: 'advertencia', textoAceptar: 'Sí, desactivar', textoCancelar: 'Cancelar',
          mensaje: `${nombre} (${t.rol}) no podrá iniciar sesión. Su historial se conserva y puedes reactivarlo después.` });
    if (!ok) return;
    this.guardando.set(true); this.error.set(''); this.mensaje.set('');
    (activar ? this.service.activar(t.idTrabajador) : this.service.desactivar(t.idTrabajador)).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => {
        this.guardando.set(false);
        this.mensaje.set(activar ? `${nombre} fue reactivado.` : `${nombre} fue desactivado. Se conserva su historial.`);
        // Se vuelve a consultar: con el filtro «Activos» el trabajador desactivado sale del listado.
        this.recarga.next();
      },
      error: e => {
        this.guardando.set(false);
        void this.alertas.mostrar({ titulo: 'No se pudo cambiar el estado', tipo: 'error', mensaje: this.errorTexto(e) });
      },
    });
  }

  private errorTexto(e: { status: number; error?: { message?: string } }) {
    return e.status === 400 || e.status === 409 ? e.error?.message || 'Revisa los datos; podrían estar registrados.'
      : e.status === 403 ? 'Solo ADMIN puede gestionar trabajadores.' : e.status === 401 ? 'Tu sesión ha vencido.' : 'No se pudo confirmar la operación. Actualiza el listado antes de volver a intentarlo.';
  }
}
