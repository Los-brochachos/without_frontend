export interface ProductoCreateRequest {
  nombre: string;
  tipoGas: string;
  unidadMedida: string;
  precioUnitario: number;
}

export interface ProductoResponse {
  idProducto: number;
  nombre: string;
  tipoGas: string;
  unidadMedida: string;
  precioUnitario: number;
  estado: string;
  /** Ruta de la foto en WebP (/api/v1/imagenes/{id}) o null. Usar urlImagen() para mostrarla. */
  imagenUrl: string | null;
}
