/* Spanish Form Validation Messages */

/* 
  Add this to any input field that has the "required" attribute:
  
  <input required title="Este campo es obligatorio" />
  
  Or for specific fields:
*/

export const spanishValidationMessages = {
  // Generic
  required: 'Este campo es obligatorio',
  email: 'Por favor ingresa un correo electrónico válido',
  url: 'Por favor ingresa una URL válida',
  number: 'Por favor ingresa un número válido',
  
  // Specific fields
  title: 'El título es obligatorio',
  description: 'La descripción es obligatoria',
  price: 'El precio es obligatorio',
  category: 'Debes seleccionar una categoría',
  condition: 'Debes seleccionar el estado del producto',
  state: 'Debes seleccionar un estado',
  city: 'Debes seleccionar una ciudad',
  name: 'El nombre es obligatorio',
  password: 'La contraseña es obligatoria',
  email_field: 'El correo electrónico es obligatorio',
  
  // Password specific
  passwordMin: 'La contraseña debe tener al menos 6 caracteres',
  passwordMatch: 'Las contraseñas no coinciden',
  
  // Image
  images: 'Debes subir al menos una foto',
}

// Helper function to set validation message on input
export function setSpanishValidation(inputElement: HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement, message: string) {
  inputElement.setCustomValidity('')
  inputElement.addEventListener('invalid', () => {
    inputElement.setCustomValidity(message)
  })
  inputElement.addEventListener('input', () => {
    inputElement.setCustomValidity('')
  })
}
