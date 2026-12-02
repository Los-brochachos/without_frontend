import { definePreset } from '@primeuix/themes';
import Aura from '@primeuix/themes/aura';

/**
 * Tema de PrimeNG con los colores de WITHOUT (sobre Aura).
 * - Primario: el azul de la marca (#0077cc) en lugar del verde por defecto de Aura (días elegidos, focos, botones).
 * - Modo oscuro (.app-oscuro): superficies azul marino iguales a las del dashboard (--oscuro-* en styles.css),
 *   en lugar del gris carbón de Aura. Afecta a calendarios, diálogos, menús y demás paneles flotantes.
 */
export const TemaWithout = definePreset(Aura, {
  semantic: {
    primary: {
      50: '#eef7ff', 100: '#d9edff', 200: '#bce0fe', 300: '#8ecdfd', 400: '#59b0f9',
      500: '#2a93ea', 600: '#0077cc', 700: '#005fa6', 800: '#004c86', 900: '#003f6e', 950: '#002d54',
    },
    colorScheme: {
      light: {
        primary: { color: '{primary.600}', contrastColor: '#ffffff', hoverColor: '{primary.700}', activeColor: '{primary.800}' },
        highlight: { background: '{primary.50}', focusBackground: '{primary.100}', color: '{primary.700}', focusColor: '{primary.800}' },
      },
      dark: {
        surface: {
          0: '#ffffff', 50: '#e3edfb', 100: '#c8d6ea', 200: '#9fb0c8', 300: '#7d90ab', 400: '#5d7190',
          500: '#45597a', 600: '#334663', 700: '#26364f', 800: '#16223a', 900: '#111a2b', 950: '#0b1220',
        },
        primary: { color: '{primary.400}', contrastColor: '#0b1220', hoverColor: '{primary.300}', activeColor: '{primary.200}' },
        highlight: {
          background: 'rgba(89, 176, 249, 0.18)', focusBackground: 'rgba(89, 176, 249, 0.28)',
          color: 'rgba(255, 255, 255, 0.92)', focusColor: 'rgba(255, 255, 255, 0.92)',
        },
      },
    },
  },
});
