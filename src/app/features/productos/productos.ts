
import { Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { CatalogoPublicoService, ProductoPublico } from '../../core/services/pedido/catalogo-publico-service';
import { imagenProducto } from '../../core/services/imagen/imagen-service';
import { TraducirPipe } from '../../core/i18n/idioma';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-producto',
  standalone: true,
  imports: [TraducirPipe, RouterLink],
  templateUrl: './productos.html'
})
export class Producto {
  private readonly destroyRef = inject(DestroyRef);

  private readonly catalogo = inject(CatalogoPublicoService);
  readonly imagenProducto = imagenProducto;
  /** Productos activos de la base de datos (GET /api/v1/productos/publicos, sin sesión y sin precio). */
  readonly productos = signal<ProductoPublico[]>([]);
  readonly cargando = signal(true);
  readonly error = signal(false);

  constructor() {
    this.cargar();
  }

  cargar() {
    this.cargando.set(true); this.error.set(false);
    this.catalogo.listar().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: lista => { this.productos.set(lista); this.cargando.set(false); },
      error: () => { this.error.set(true); this.cargando.set(false); },
    });
  }

  /** Ícono según el nombre o tipo de gas (los productos no tienen categoría en la base). */
  icono(p: ProductoPublico): string {
    const texto = (p.nombre + ' ' + p.tipoGas).normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
    if (texto.includes('medicin')) return 'pi pi-heart';
    if (texto.includes('hidrogeno') || texto.includes('energ')) return 'pi pi-bolt';
    if (texto.includes('mezcla') || texto.includes('calibr') || texto.includes('especial') || texto.includes('pureza')) return 'pi pi-sliders-h';
    if (texto.includes('dioxido') || texto.includes('co2')) return 'pi pi-cloud';
    return 'pi pi-box';
  }

  readonly suministros = [
    {
      numero: '01',
      titulo: 'Cilindros',
      descripcion: 'Una alternativa flexible y práctica para operaciones con necesidades de suministro de menor volumen.',
      icono: 'pi pi-box'
    },
    {
      numero: '02',
      titulo: 'Abastecimiento líquido',
      descripcion: 'Suministro de gases en estado líquido para operaciones que requieren mayores volúmenes y continuidad.',
      icono: 'pi pi-database'
    },
    {
      numero: '03',
      titulo: 'Suministro por tubería',
      descripcion: 'Soluciones de distribución de gases mediante infraestructura diseñada para procesos industriales.',
      icono: 'pi pi-sitemap'
    },
    {
      numero: '04',
      titulo: 'Producción en sitio',
      descripcion: 'Sistemas de generación y abastecimiento de gases integrados a las necesidades de determinadas instalaciones.',
      icono: 'pi pi-building'
    }
  ];

  readonly beneficios = [
    {
      titulo: 'Mayor productividad',
      descripcion: 'Soluciones orientadas a mejorar el desempeño de los procesos industriales.',
      icono: 'pi pi-chart-line'
    },
    {
      titulo: 'Seguridad operativa',
      descripcion: 'Tecnologías y prácticas que ayudan a mantener condiciones de trabajo seguras.',
      icono: 'pi pi-shield'
    },
    {
      titulo: 'Suministro adecuado',
      descripcion: 'Distintas modalidades de abastecimiento según los requerimientos de cada operación.',
      icono: 'pi pi-truck'
    },
    {
      titulo: 'Soporte especializado',
      descripcion: 'Conocimiento técnico para seleccionar gases, equipos y aplicaciones.',
      icono: 'pi pi-users'
    }
  ];

}
