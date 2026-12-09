const PATTERNS = {
  order: /^#?\d+$/,
  tracking: /^[A-Za-z0-9-]{3,40}$/,
};

const MESSAGES = {
  order: 'Ingresa solo el número de pedido (con o sin #)',
  tracking: 'Ingresa solo el número de guía',
  document: 'Ingresa tu documento sin espacios ni puntos (entre 5 y 15 caracteres)',
};

/**
 * Quita puntos, espacios y guiones de un documento de identidad
 * @param {string} value
 * @returns {string}
 */
export const normalizeDocument = (value) => value.replace(/[\s.-]/g, '').toUpperCase();

/**
 * Valida el valor ingresado según el tipo seleccionado
 * @param {'tracking' | 'order' | 'document'} type
 * @param {string} value
 * @returns {Object} { isValid: boolean, message: string }
 */
export const validateSearchInput = (type, value) => {
  const trimmedValue = value.trim();

  if (!trimmedValue) {
    return { isValid: false, message: 'Por favor ingresa un valor' };
  }

  const isValid =
    type === 'document'
      ? /^[A-Z0-9]{5,15}$/.test(normalizeDocument(trimmedValue))
      : PATTERNS[type].test(trimmedValue);

  return isValid
    ? { isValid: true, message: '' }
    : { isValid: false, message: MESSAGES[type] };
};
