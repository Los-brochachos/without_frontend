import { ApplicationConfig, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideHttpClient } from '@angular/common/http';
import { provideRouter, withNavigationErrorHandler } from '@angular/router';
import { recargarSiVersionVieja } from './core/version/version-vieja';
import { routes } from './app.routes';

import { providePrimeNG } from 'primeng/config';
import { TemaWithout } from './core/ui/tema-without';

export const appConfig: ApplicationConfig = {
  providers: [
    providePrimeNG({
      theme:{
        preset: TemaWithout,
        // PrimeNG pasa a oscuro solo cuando el usuario lo elige en Preferencias (clase .app-oscuro en <html>),
        // no por el modo oscuro del sistema operativo.
        options: { darkModeSelector: '.app-oscuro' }
      },
      // Calendarios (DatePicker) en español, con la semana empezando el lunes.
      translation: {
        firstDayOfWeek: 1,
        dayNames: ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'],
        dayNamesShort: ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'],
        dayNamesMin: ['D', 'L', 'M', 'X', 'J', 'V', 'S'],
        monthNames: ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'],
        monthNamesShort: ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'],
        today: 'Hoy',
        clear: 'Limpiar',
        weekHeader: 'Sem',
        dateFormat: 'dd/mm/yy',
        chooseDate: 'Elegir fecha',
        chooseMonth: 'Elegir mes',
        chooseYear: 'Elegir año',
        prevMonth: 'Mes anterior',
        nextMonth: 'Mes siguiente',
        prevYear: 'Año anterior',
        nextYear: 'Año siguiente',
      },
      license: 'eyJpZCI6ImQ0NTJhZWFlLWVjODItNGVlYy1hYzhhLTMxNmFmYmU5NTAxZSIsInByb2R1Y3QiOiJwcmltZXVpIiwidGllciI6ImNvbW11bml0eSIsInR5cGUiOiJkZXYiLCJpYXQiOjE3OTExMzk4NTYsImV4cCI6MTgyMjY3NTg1Nn0.FlEGw_pZ1uEFbZq7TSflZTXQPnr__775rQgCdAecQk8GDacYTYbN6S0-qcvsbwZZ6F3_KPEENi0kiQG6m6_6AQ'
    }),
    provideBrowserGlobalErrorListeners(),
    provideRouter(routes, withNavigationErrorHandler(e => { recargarSiVersionVieja(e.error, e.url); })),
    provideHttpClient()
  ]
}; 
