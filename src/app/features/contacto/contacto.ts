import { Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { map } from 'rxjs';
import { TraducirPipe } from '../../core/i18n/idioma';

export const CORREO_CONTACTO = 'contacto@without.com';
export const CORREO_COTIZACIONES = 'cotizaciones@without.com';

/** Abre Gmail (en otra pestaña) con el correo ya redactado; el usuario lo revisa y lo envía. */
export function enlaceGmail(para: string, asunto: string, cuerpo = ''): string {
  const parametros = { view: 'cm', fs: '1', to: para, su: asunto, body: cuerpo };
  return 'https://mail.google.com/mail/?' + Object.entries(parametros).filter(([, v]) => v).map(([k, v]) => `${k}=${encodeURIComponent(v)}`).join('&');
}

/** Contacto. Con ?producto=… (botón «Solicitar cotización» de un producto) el correo ya lo menciona. */
@Component({
  selector: 'app-contacto',
  imports: [TraducirPipe, RouterLink],
  templateUrl: './contacto.html',
})
export class Contacto {
  readonly correoContacto = CORREO_CONTACTO;
  readonly correoCotizaciones = CORREO_COTIZACIONES;
  private readonly producto = toSignal(inject(ActivatedRoute).queryParamMap.pipe(map(p => (p.get('producto') ?? '').trim().slice(0, 100))), { initialValue: '' });
  readonly gmailContacto = enlaceGmail(CORREO_CONTACTO, 'Consulta');
  readonly gmailCotizacion = computed(() => {
    const producto = this.producto();
    return enlaceGmail(CORREO_COTIZACIONES, 'Solicitud de cotización' + (producto ? ` - ${producto}` : ''), [
      'Buenos días:', '', 'Deseo solicitar una cotización con los siguientes datos:', '',
      'Empresa:', 'RUC:', `Producto: ${producto}`.trim(), 'Cantidad aproximada:', 'Lugar de entrega:', 'Teléfono de contacto:', '', 'Gracias.',
    ].join('\r\n'));
  });
}
