// Categories for listings
export const CATEGORIES = [
  'electronica',
  'ropa',
  'muebles',
  'vehiculos',
  'hogar',
  'deportes',
  'juguetes',
  'mascotas',
  'bebes',
  'herramientas',
  'inmuebles',
  'servicios',
  'comida',
  'arte',
  'otros'
];

// States in the region
export const STATES = [
  'baja_california',
  'baja_california_sur'
];

// State to Cities mapping (two-level system)
export const STATE_CITIES: Record<string, string[]> = {
  baja_california: [
    'tijuana',
    'mexicali',
    'ensenada',
    'tecate',
    'rosarito',
    'san_quintin',
    'vicente_guerrero',
    'guadalupe_victoria',
  ],
  baja_california_sur: [
    'la_paz',
    'cabo_san_lucas',
    'san_jose_del_cabo',
    'todos_santos',
    'loreto',
    'mulege',
    'ciudad_constitucion',
  ],
};

// Legacy flat cities list (all cities from both states combined)
export const CITIES = [
  'tijuana',
  'mexicali',
  'ensenada',
  'tecate',
  'rosarito',
  'san_quintin',
  'vicente_guerrero',
  'guadalupe_victoria',
  'la_paz',
  'cabo_san_lucas',
  'san_jose_del_cabo',
  'todos_santos',
  'loreto',
  'mulege',
  'ciudad_constitucion',
];

// Listing conditions
export const CONDITIONS = ['nuevo', 'usado', 'como_nuevo'];
