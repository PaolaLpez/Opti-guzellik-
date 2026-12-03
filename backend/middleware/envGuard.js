/**
 * @fileoverview Validador de variables de entorno críticas al arranque del backend
 * de Óptica Güzellik. Implementa fail-fast para evitar iniciar sin conexión a MongoDB
 * o con un secreto JWT ausente o débil en producción.
 */

/**
 * Verifica que `MONGODB_URI` y `JWT_SECRET` estén definidos y no vacíos, y exige
 * una longitud mínima de 24 caracteres para `JWT_SECRET` cuando `NODE_ENV === 'production'`.
 *
 * @throws {Error} Si falta alguna variable requerida o si el secreto JWT es débil en producción.
 */
function assertRequiredEnv() {
  const missing = [];
  if (!process.env.MONGODB_URI || String(process.env.MONGODB_URI).trim() === '') {
    missing.push('MONGODB_URI');
  }
  if (!process.env.JWT_SECRET || String(process.env.JWT_SECRET).trim() === '') {
    missing.push('JWT_SECRET');
  }
  if (process.env.JWT_SECRET && process.env.NODE_ENV === 'production' && process.env.JWT_SECRET.length < 24) {
    throw new Error('JWT_SECRET debe tener al menos 24 caracteres en producción.');
  }
  if (missing.length) {
    throw new Error(`Variables de entorno faltantes: ${missing.join(', ')}`);
  }
}

module.exports = { assertRequiredEnv };
