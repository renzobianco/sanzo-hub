/** El usuario de Instagram de cada marca. Aparte de rubro.js porque también lo usa el servidor (api/meta.js). */
export const instagramDe = (id) => ({ madre: 'sanzo_arg', pets: 'sanzo_pets', grabados: 'sanzo_grabados' })[id] || 'sanzo_pets'
