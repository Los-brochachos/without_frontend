/** Espejo de AnaliticaPedidosResponse (dto/analitica) — GET /api/v1/analitica/pedidos. */
export interface Indicador { actual: number | null; anterior: number | null }

export interface AnaliticaPedidos {
  periodo: { desde: string; hasta: string; granularidad: 'HORA' | 'DIA' | 'SEMANA' | 'MES'; desdeAnterior: string; hastaAnterior: string };
  indicadores: {
    pedidos: Indicador;
    ingresos: Indicador;
    ticketPromedio: Indicador;
    tasaCancelacion: Indicador;
    entregaATiempo: Indicador;
    cicloDias: Indicador;
  };
  tendencia: { etiqueta: string; inicio: string; pedidos: number; ingresos: number; cancelados: number }[];
  pronostico: { etiqueta: string; inicio: string; pedidos: number; minimo: number; maximo: number }[];
  embudo: { estado: string; pedidos: number }[];
  cancelados: number;
  porPrioridad: { clave: string; total: number }[];
  topProductos: { nombre: string; unidadMedida: string; cantidad: number; ingresos: number }[];
  topClientes: { razonSocial: string; pedidos: number; ingresos: number }[];
  /** [día 0 = lunes … 6 = domingo][hora 0 … 23]. */
  mapaCalor: number[][];
  tiemposEtapa: { desde: string; hasta: string; horasPromedio: number; horasMediana: number; muestras: number }[];
  hallazgos: { tipo: 'positivo' | 'alerta' | 'info'; titulo: string; detalle: string }[];
}

/** Espejo de TableroResponse — GET /api/v1/analitica/atenciones y /fallas. */
export type FormatoTablero = 'NUMERO' | 'PORCENTAJE' | 'HORAS' | 'MINUTOS' | 'DIAS' | 'SOLES';
export interface SerieTablero { titulo: string; descripcion: string; tipo: 'linea' | 'barras'; formato: FormatoTablero; puntos: { etiqueta: string; valor: number }[] }
export interface Tablero {
  periodo: AnaliticaPedidos['periodo'];
  indicadores: { titulo: string; icono: string; formato: FormatoTablero; actual: number | null; anterior: number | null; mejora: 'SUBE' | 'BAJA' | 'NEUTRO'; ayuda: string }[];
  series: SerieTablero[];
  porEstado: { clave: string; total: number }[];
  rankings: { titulo: string; descripcion: string; formato: FormatoTablero; filas: { nombre: string; valor: number; detalle: string }[] }[];
  mapaCalor: number[][];
  hallazgos: AnaliticaPedidos['hallazgos'];
}
