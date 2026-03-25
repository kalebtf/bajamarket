// Simple translations without next-intl for MVP
// Spanish is the default language

const translations = {
  common: {
    appName: 'BajaMarket',
    loading: 'Cargando...',
    save: 'Guardar',
    cancel: 'Cancelar',
    delete: 'Eliminar',
    edit: 'Editar',
    search: 'Buscar',
    filter: 'Filtrar',
    price: 'Precio',
    category: 'Categoría',
    city: 'Ciudad',
    condition: 'Condición',
    description: 'Descripción',
    contact: 'Contactar',
    share: 'Compartir',
    report: 'Reportar',
    close: 'Cerrar',
  },
  nav: {
    home: 'Inicio',
    search: 'Buscar',
    create: 'Publicar',
    messages: 'Mensajes',
    profile: 'Perfil',
  },
  auth: {
    login: 'Iniciar Sesión',
    signup: 'Registrarse',
    logout: 'Cerrar Sesión',
    email: 'Correo electrónico',
    password: 'Contraseña',
    name: 'Nombre',
    signInWithGoogle: 'Continuar con Google',
    alreadyHaveAccount: '¿Ya tienes cuenta?',
    dontHaveAccount: '¿No tienes cuenta?',
  },
  listing: {
    title: 'Título',
    createListing: 'Crear Publicación',
    editListing: 'Editar Publicación',
    myListings: 'Mis Publicaciones',
    favorites: 'Favoritos',
    status: {
      disponible: 'Disponible',
      apartado: 'Apartado',
      vendido: 'Vendido',
    },
    condition: {
      nuevo: 'Nuevo',
      usado: 'Usado',
      como_nuevo: 'Como Nuevo',
    },
    categories: {
      electronica: 'Electrónica',
      ropa: 'Ropa',
      muebles: 'Muebles',
      vehiculos: 'Vehículos',
      hogar: 'Hogar',
      deportes: 'Deportes',
      juguetes: 'Juguetes',
      otros: 'Otros',
    },
    cities: {
      tijuana: 'Tijuana',
      ensenada: 'Ensenada',
      rosarito: 'Rosarito',
      mexicali: 'Mexicali',
      tecate: 'Tecate',
    },
    contactSeller: 'Contactar Vendedor',
    sellerInfo: 'Información del Vendedor',
    otherListings: 'Otras Publicaciones',
    uploadPhotos: 'Subir Fotos (máx. 5)',
  },
  profile: {
    editProfile: 'Editar Perfil',
    phone: 'Teléfono',
    bio: 'Biografía',
    settings: 'Configuración',
    language: 'Idioma',
  },
  admin: {
    panel: 'Panel de Administración',
    reports: 'Reportes',
    users: 'Usuarios',
    listings: 'Publicaciones',
  },
};

export function useTranslations() {
  return (key: string) => {
    const keys = key.split('.');
    let value: any = translations;
    
    for (const k of keys) {
      value = value?.[k];
    }
    
    return value || key;
  };
}

export const t = (key: string) => {
  const keys = key.split('.');
  let value: any = translations;
  
  for (const k of keys) {
    value = value?.[k];
  }
  
  return value || key;
};
