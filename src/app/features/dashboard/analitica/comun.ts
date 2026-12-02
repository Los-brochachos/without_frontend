import { Indicador } from '../../../core/models/AnaliticaModel';

/** Colores por rol (paleta validada con el script de la guía de visualización, claro y oscuro). */
export interface Paleta {
  superficie: string; tinta: string; tinta2: string; rejilla: string; eje: string;
  serie1: string; serie2: string; serie3: string; alerta: string; mejora: string; empeora: string;
  embudo: string[]; calor: string[]; vacio: string;
}
export const CLARO: Paleta = {
  superficie: '#ffffff', tinta: '#191919', tinta2: '#64748b', rejilla: '#e7e7e7', eje: '#c2c2c2',
  serie1: '#257de0', serie2: '#f47230', serie3: '#00b894', alerta: '#fbb315', mejora: '#006c10', empeora: '#dc3c3d',
  embudo: ['#84b9f3', '#519ced', '#2370cd', '#0f4a96'],
  calor: ['#cce3fd', '#9dc8f7', '#6aabf1', '#338ced', '#2370cd', '#1757ac', '#0e3d7e'], vacio: '#f1f5f9',
};
export const OSCURO: Paleta = {
  superficie: '#111a2b', tinta: '#efefef', tinta2: '#9fb0c8', rejilla: '#26364f', eje: '#3a4b66',
  serie1: '#338ced', serie2: '#e76624', serie3: '#00a888', alerta: '#fbb315', mejora: '#53c556', empeora: '#eb6263',
  embudo: ['#1757ac', '#2370cd', '#519ced', '#9dc8f7'],
  calor: ['#0e3d7e', '#1757ac', '#2370cd', '#338ced', '#6aabf1', '#9dc8f7', '#cce3fd'], vacio: '#16223a',
};

export const DIAS = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];

/** Fecha local yyyy-MM-dd (sin pasar por UTC, que en Lima adelantaría un día por la noche). */
export function iso(fecha: Date): string {
  return `${fecha.getFullYear()}-${String(fecha.getMonth() + 1).padStart(2, '0')}-${String(fecha.getDate()).padStart(2, '0')}`;
}

export const soles = (v: number | null | undefined, decimales = 0) => v == null ? '—'
  : new Intl.NumberFormat('es-PE', { style: 'currency', currency: 'PEN', maximumFractionDigits: decimales, minimumFractionDigits: decimales }).format(v);
export const numero = (v: number | null | undefined, decimales = 0) => v == null ? '—'
  : new Intl.NumberFormat('es-PE', { maximumFractionDigits: decimales, minimumFractionDigits: decimales }).format(v);
export const fecha = (isoTexto: string) => new Date(isoTexto + 'T00:00:00').toLocaleDateString('es-PE', { day: 'numeric', month: 'short', year: 'numeric' });

/**
 * Variación frente al periodo anterior. En tasas se expresa en puntos porcentuales (pp).
 * `menorEsMejor`: en cancelación y ciclo, bajar es una mejora.
 */
export function variacion(ind: Indicador, opciones: { puntos?: boolean; menorEsMejor?: boolean } = {}) {
  if (ind.actual == null || ind.anterior == null) return null;
  const diferencia = opciones.puntos ? ind.actual - ind.anterior
    : ind.anterior === 0 ? null : 100 * (ind.actual - ind.anterior) / ind.anterior;
  if (diferencia == null) return null;
  const plano = Math.abs(diferencia) < 0.5;
  const sube = diferencia > 0;
  const mejora = plano ? null : (sube !== !!opciones.menorEsMejor);
  return {
    texto: `${sube ? '+' : ''}${numero(diferencia, 1)} ${opciones.puntos ? 'pp' : '%'}`,
    icono: plano ? 'pi pi-minus' : sube ? 'pi pi-arrow-up-right' : 'pi pi-arrow-down-right',
    mejora,
    lectura: plano ? 'sin cambios' : mejora ? 'mejora' : 'empeora',
  };
}

/** Opciones comunes de Chart.js (ejes, rejilla y tooltip) según la paleta y el tamaño de pantalla. */
export function baseGrafico(p: Paleta, movil: boolean) {
  return {
    responsive: true, maintainAspectRatio: false, animation: { duration: 350 },
    interaction: { mode: 'index' as const, intersect: false },
    plugins: {
      legend: { display: false },
      tooltip: {
        backgroundColor: p.superficie, titleColor: p.tinta, bodyColor: p.tinta, borderColor: p.rejilla, borderWidth: 1,
        padding: 10, cornerRadius: 8, boxPadding: 4, usePointStyle: true,
      },
    },
    scales: {
      x: { grid: { display: false }, border: { color: p.eje }, ticks: { color: p.tinta2, maxRotation: 0, autoSkipPadding: 12, maxTicksLimit: movil ? 4 : 12, font: { size: 11 } } },
      y: { beginAtZero: true, grid: { color: p.rejilla }, border: { display: false }, ticks: { color: p.tinta2, font: { size: 11 }, precision: 0, maxTicksLimit: movil ? 5 : 8 } },
    },
  };
}

export function solesCorto(v: number): string {
  return v >= 1e6 ? `S/ ${numero(v / 1e6, 1)} M` : v >= 1e3 ? `S/ ${numero(v / 1e3, v < 1e4 && v % 1e3 ? 1 : 0)} mil` : `S/ ${numero(v)}`;
}

/** Descarga un CSV separado por «;» con BOM (Excel en español lo abre con tildes y columnas correctas). */
export function descargarCsv(nombre: string, filas: (string | number)[][]): void {
  const celda = (v: string | number) => `"${String(v).replaceAll('"', '""')}"`;
  const csv = '\uFEFF' + filas.map(f => f.map(celda).join(';')).join('\r\n');
  const enlace = document.createElement('a');
  enlace.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  enlace.download = nombre;
  enlace.click();
  setTimeout(() => URL.revokeObjectURL(enlace.href), 1000);
}
