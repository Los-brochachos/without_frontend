import { Injectable, inject } from '@angular/core';
import { ApiService } from '../api.service';
import { ProductoResponse } from '../../models/ProductoModel';
import { UsuarioResponse } from '../../models/UsuarioModel';
import { environment } from '../../../../environments/environment';

/** Debe coincidir con ImagenService.MAX_BYTES y spring.servlet.multipart.max-file-size del backend. */
export const MAX_BYTES_IMAGEN = 5 * 1024 * 1024;
export const TIPOS_IMAGEN = ['image/jpeg', 'image/png', 'image/gif', 'image/bmp', 'image/webp'];

/** URL completa para <img src> (en producción apiUrl es '' y el proxy de Render reenvía /api al backend). */
export function urlImagen(ruta: string | null | undefined): string | null {
  return ruta ? `${environment.apiUrl}${ruta}` : null;
}

/**
 * Imágenes por defecto de public/images/content/productos (solo mientras el producto no tenga foto propia).
 * El orden importa: "medicinal" va antes que "oxigeno".
 */
const IMAGENES_POR_DEFECTO: { claves: string[]; archivo: string }[] = [
  { claves: ['dioxido', 'co2', 'carbonico'], archivo: 'dioxido de carbono' },
  { claves: ['nitrogeno'], archivo: 'nitrogeno' },
  { claves: ['argon'], archivo: 'argon' },
  { claves: ['oxigeno medicinal'], archivo: 'oxigeno medicinal' },
  { claves: ['oxigeno'], archivo: 'oxigeno industrial' },
];

/** Foto guardada del producto; si no tiene, la imagen por defecto de su gas; si tampoco hay, null (se muestra el ícono). */
export function imagenProducto(p: { nombre: string; tipoGas: string; imagenUrl: string | null }): string | null {
  const guardada = urlImagen(p.imagenUrl);
  if (guardada) return guardada;
  // Primero el nombre (más específico) y luego el tipo de gas; sin tildes ni mayúsculas.
  for (const valor of [p.nombre, p.tipoGas]) {
    const texto = valor.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
    const hallada = IMAGENES_POR_DEFECTO.find(i => i.claves.some(c => texto.includes(c)));
    if (hallada) return `/images/content/productos/${encodeURIComponent(hallada.archivo)}.webp`;
  }
  return null;
}

/** Validación previa en el navegador (el backend vuelve a validar y es quien convierte a WebP). */
export function validarImagen(archivo: File, maxMb = MAX_BYTES_IMAGEN / 1024 / 1024): string | null {
  if (!TIPOS_IMAGEN.includes(archivo.type)) return 'Formato no permitido. Usa JPG, PNG, GIF, BMP o WebP.';
  if (archivo.size > maxMb * 1024 * 1024) return `La imagen supera los ${maxMb} MB permitidos.`;
  return null;
}

/** Subida de fotos: multipart/form-data con el campo «archivo». El backend la guarda convertida a WebP. */
@Injectable({ providedIn: 'root' })
export class ImagenService {
  private readonly api = inject(ApiService);

  private formulario(archivo: File): FormData {
    const datos = new FormData();
    datos.append('archivo', archivo, archivo.name);
    return datos;
  }

  subirProducto(idProducto: number, archivo: File) {
    return this.api.post<ProductoResponse>(`productos/${idProducto}/imagen`, this.formulario(archivo));
  }
  quitarProducto(idProducto: number) { return this.api.delete<ProductoResponse>(`productos/${idProducto}/imagen`); }

  subirMiFoto(archivo: File) { return this.api.put<UsuarioResponse>('usuarios/me/foto', this.formulario(archivo)); }
  quitarMiFoto() { return this.api.delete<UsuarioResponse>('usuarios/me/foto'); }
}
