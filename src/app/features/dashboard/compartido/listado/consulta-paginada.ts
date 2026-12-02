import { Signal } from '@angular/core';
import { toObservable } from '@angular/core/rxjs-interop';
import { Observable, catchError, combineLatest, debounce, map, of, startWith, switchMap, timer } from 'rxjs';
import { PaginaResponse } from '../../../../core/models/PaginaModel';

/**
 * Consulta paginada en el servidor para los listados con lógica propia (Trabajadores, Productos).
 * - Vuelve a consultar cuando cambian los filtros o cuando `recarga` emite (botón «Actualizar»).
 * - Si cambió el texto buscado (q) espera 300 ms, para no consultar en cada tecla.
 * - switchMap cancela la consulta anterior si llega otra; un error se entrega como null.
 * Debe llamarse en un contexto de inyección (constructor), porque usa toObservable.
 */
export function consultaPaginada<F extends { q: string }, T>(
  filtros: Signal<F>,
  recarga: Observable<unknown>,
  pedir: (filtros: F) => Observable<PaginaResponse<T>>,
): Observable<PaginaResponse<T> | null> {
  let qAnterior: string | null = null;
  return combineLatest([toObservable(filtros), recarga.pipe(startWith(undefined))]).pipe(
    map(([f]) => f),
    debounce(f => {
      const escribiendo = qAnterior !== null && f.q !== qAnterior;
      qAnterior = f.q;
      return escribiendo ? timer(300) : of(0);
    }),
    switchMap(f => pedir(f).pipe(catchError(() => of(null)))),
  );
}
