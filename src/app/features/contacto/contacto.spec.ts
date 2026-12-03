import { describe, expect, it } from 'vitest';
import { CORREO_COTIZACIONES, enlaceGmail } from './contacto';

describe('Contacto · correo en Gmail', () => {
  it('arma el destinatario, el asunto y el cuerpo sin perder tildes, saltos ni «&»', () => {
    const url = new URL(enlaceGmail(CORREO_COTIZACIONES, 'Cotización - A&B', 'Hola\r\nÓxido'));
    expect(url.origin).toBe('https://mail.google.com');
    expect(url.searchParams.get('to')).toBe('cotizaciones@without.com');
    expect(url.searchParams.get('su')).toBe('Cotización - A&B');
    expect(url.searchParams.get('body')).toBe('Hola\r\nÓxido');
  });
});
